import type { ResolvedVoiceLang } from '../homeVoiceDialogues';

const DB_NAME = 'matha_gorom_sweet_voice_db';
const DB_VERSION = 1;
const STORE_NAME = 'sweet_voice_clips';
const MAX_STORED_CLIPS = 160;

export interface CachedSweetVoiceEntry {
  key: string;
  text: string;
  lang: ResolvedVoiceLang;
  mimeType: string;
  audioBuffer: ArrayBuffer;
  voiceId: 'Puck';
  savedAt: number;
}

function normalizeTextKey(text: string): string {
  return text
    .replace(/[\u{1F300}-\u{1FAFF}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function buildSweetVoiceCacheKey(lang: ResolvedVoiceLang, text: string): string {
  return `${lang}:${normalizeTextKey(text)}`;
}

/**
 * VoicePersistentCache:
 * Persistently exports & stores generated Original Sweet Voice ("Puck") audio buffers
 * on-device in IndexedDB (+ in-memory mirror) so lines work 100% offline in Airplane Mode
 * with identical tone, pitch, softness, rhythm, and emotional expression.
 */
class VoicePersistentCache {
  private memoryMirror = new Map<string, CachedSweetVoiceEntry>();
  private dbPromise: Promise<IDBDatabase | null> | null = null;
  private knownCount = 0;

  constructor() {
    void this.warmIndexCount();
  }

  private openDb(): Promise<IDBDatabase | null> {
    if (typeof indexedDB === 'undefined') return Promise.resolve(null);
    if (this.dbPromise) return this.dbPromise;

    this.dbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: 'key' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    return this.dbPromise;
  }

  private async warmIndexCount(): Promise<void> {
    const db = await this.openDb();
    if (!db) return;
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const countReq = tx.objectStore(STORE_NAME).count();
      countReq.onsuccess = () => {
        this.knownCount = Math.max(this.memoryMirror.size, countReq.result || 0);
      };
    } catch {
      // ignore
    }
  }

  getCachedCount(): number {
    return Math.max(this.knownCount, this.memoryMirror.size);
  }

  async getClip(lang: ResolvedVoiceLang, text: string): Promise<CachedSweetVoiceEntry | null> {
    const key = buildSweetVoiceCacheKey(lang, text);
    const inMem = this.memoryMirror.get(key);
    if (inMem) {
      return {
        ...inMem,
        audioBuffer: inMem.audioBuffer.slice(0),
      };
    }

    const db = await this.openDb();
    if (!db) return null;

    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(key);
        req.onsuccess = () => {
          const entry = req.result as CachedSweetVoiceEntry | undefined;
          if (entry && entry.audioBuffer && entry.audioBuffer.byteLength > 128) {
            this.memoryMirror.set(key, entry);
            resolve({
              ...entry,
              audioBuffer: entry.audioBuffer.slice(0),
            });
          } else {
            resolve(null);
          }
        };
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  async putClip(opts: {
    lang: ResolvedVoiceLang;
    text: string;
    mimeType: string;
    audioBuffer: ArrayBuffer;
  }): Promise<void> {
    if (!opts.text.trim() || opts.audioBuffer.byteLength < 128) return;
    const key = buildSweetVoiceCacheKey(opts.lang, opts.text);
    const entry: CachedSweetVoiceEntry = {
      key,
      text: opts.text.trim(),
      lang: opts.lang,
      mimeType: opts.mimeType || 'audio/wav',
      audioBuffer: opts.audioBuffer.slice(0),
      voiceId: 'Puck',
      savedAt: Date.now(),
    };

    if (this.memoryMirror.size >= 40 && !this.memoryMirror.has(key)) {
      const oldest = this.memoryMirror.keys().next().value;
      if (oldest) this.memoryMirror.delete(oldest);
    }
    this.memoryMirror.set(key, entry);
    this.knownCount = Math.max(this.knownCount + 1, this.memoryMirror.size);

    const db = await this.openDb();
    if (!db) return;

    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(entry);

      const countReq = store.count();
      countReq.onsuccess = () => {
        const total = countReq.result || 0;
        this.knownCount = total;
        if (total > MAX_STORED_CLIPS) {
          const cursorReq = store.openCursor();
          let deleted = 0;
          const toDelete = total - MAX_STORED_CLIPS;
          cursorReq.onsuccess = () => {
            const cursor = cursorReq.result;
            if (cursor && deleted < toDelete) {
              if (cursor.key !== key) {
                cursor.delete();
                deleted += 1;
              }
              cursor.continue();
            }
          };
        }
      };
    } catch {
      // Ignore quota / private browsing errors
    }
  }
}

export const voicePersistentCache = new VoicePersistentCache();
