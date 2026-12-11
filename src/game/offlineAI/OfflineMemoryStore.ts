import type { EyeMood } from '../character';
import type { HomeBehaviourId } from '../homeCharacterBrain';
import type { VictoryCharacterReaction } from '../types';

const SEALED_MEMORY_KEY = 'matha_gorom_offline_char_memory_x5_v1';
const LEGACY_HOME_KEY = 'matha_gorom_home_mascot_memory';
const LEGACY_VICTORY_KEY = 'matha_gorom_victory_ai_memory_v1';
const DB_NAME = 'matha_gorom_offline_ai_db';
const DB_STORE = 'character_memory';
const DB_RECORD_ID = 'singleton_memory_v1';
const SEAL_MAGIC = 'MGX5:';
const DEVICE_SALT = 'matha-gorom-ondevice-seal-2026';

export interface LearnedPlayerPreferences {
  preferredLang: 'bn' | 'en';
  teaseIntensity: number; // 0.3 .. 1.0 learned across wins/interactions
  favoriteTopic: 'traps' | 'speed' | 'banter' | 'neutral';
  likesFunnyRoasts: boolean;
  lastSessionLevel: number;
  sessionInteractionCount: number;
}

export interface OfflineConversationTurn {
  role: 'player' | 'mascot';
  text: string;
  lang: 'bn' | 'en';
  timestamp: number;
}

export interface OfflineVictoryTrollRecord {
  message: string;
  levelId: number;
  humorStyle: string;
  emotion: VictoryCharacterReaction;
  timestamp: number;
}

export interface OfflineCharacterMemoryPayload {
  version: 5;
  updatedAt: number;
  preferences: LearnedPlayerPreferences;
  conversations: OfflineConversationTurn[];
  recentHomeSpokenTexts: string[];
  recentReplyIds: string[];
  recentVictoryTrolls: OfflineVictoryTrollRecord[];
  lastHomeEmotion: EyeMood;
  lastHomePose: HomeBehaviourId;
}

const DEFAULT_MEMORY_PAYLOAD: OfflineCharacterMemoryPayload = {
  version: 5,
  updatedAt: 0,
  preferences: {
    preferredLang: 'bn',
    teaseIntensity: 0.72,
    favoriteTopic: 'banter',
    likesFunnyRoasts: true,
    lastSessionLevel: 1,
    sessionInteractionCount: 0,
  },
  conversations: [],
  recentHomeSpokenTexts: [],
  recentReplyIds: [],
  recentVictoryTrolls: [],
  lastHomeEmotion: 'calm',
  lastHomePose: 'look_at_player',
};

function cloneDefaults(): OfflineCharacterMemoryPayload {
  return {
    ...DEFAULT_MEMORY_PAYLOAD,
    updatedAt: Date.now(),
    preferences: { ...DEFAULT_MEMORY_PAYLOAD.preferences },
    conversations: [],
    recentHomeSpokenTexts: [],
    recentReplyIds: [],
    recentVictoryTrolls: [],
  };
}

function fnv1aChecksum(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function encodeBytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  if (typeof btoa === 'function') {
    return btoa(binary);
  }
  return Buffer.from(bytes).toString('base64');
}

function decodeBase64ToBytes(b64: string): Uint8Array {
  if (typeof atob === 'function') {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      out[i] = bin.charCodeAt(i);
    }
    return out;
  }
  return new Uint8Array(Buffer.from(b64, 'base64'));
}

function sealJson(json: string): string {
  const utf8 = new TextEncoder().encode(json);
  const saltBytes = new TextEncoder().encode(DEVICE_SALT);
  const xored = new Uint8Array(utf8.length);
  for (let i = 0; i < utf8.length; i++) {
    xored[i] = utf8[i] ^ saltBytes[i % saltBytes.length] ^ ((i * 13) & 0xff);
  }
  const b64 = encodeBytesToBase64(xored);
  const sig = fnv1aChecksum(json);
  return `${SEAL_MAGIC}${sig}:${b64}`;
}

function unsealJson(sealed: string): string | null {
  if (!sealed.startsWith(SEAL_MAGIC)) return null;
  const rest = sealed.slice(SEAL_MAGIC.length);
  const colonIdx = rest.indexOf(':');
  if (colonIdx <= 0) return null;
  const expectedSig = rest.slice(0, colonIdx);
  const b64 = rest.slice(colonIdx + 1);
  try {
    const xored = decodeBase64ToBytes(b64);
    const saltBytes = new TextEncoder().encode(DEVICE_SALT);
    const utf8 = new Uint8Array(xored.length);
    for (let i = 0; i < xored.length; i++) {
      utf8[i] = xored[i] ^ saltBytes[i % saltBytes.length] ^ ((i * 13) & 0xff);
    }
    const decoded = new TextDecoder().decode(utf8);
    if (fnv1aChecksum(decoded) !== expectedSig) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

/**
 * OfflineMemoryStore:
 * On-device sealed persistent memory for Character Conversations, Learned Preferences,
 * and Victory Troll Repetition History. Backed synchronously by localStorage with
 * integrity verification and asynchronously mirrored to IndexedDB—completely offline.
 * Resetting character memory NEVER deletes game progression or player records.
 */
class OfflineMemoryStore {
  private memory: OfflineCharacterMemoryPayload;

  constructor() {
    this.memory = this.loadSync();
    void this.hydrateFromIndexedDBIfNewer();
  }

  private loadSync(): OfflineCharacterMemoryPayload {
    try {
      if (typeof localStorage === 'undefined') {
        return cloneDefaults();
      }
      const sealed = localStorage.getItem(SEALED_MEMORY_KEY);
      if (!sealed) {
        return cloneDefaults();
      }
      const json = sealed.startsWith(SEAL_MAGIC) ? unsealJson(sealed) : sealed;
      if (!json) {
        return cloneDefaults();
      }
      const parsed = JSON.parse(json) as Partial<OfflineCharacterMemoryPayload>;
      return this.sanitize(parsed);
    } catch {
      return cloneDefaults();
    }
  }

  private sanitize(parsed: Partial<OfflineCharacterMemoryPayload>): OfflineCharacterMemoryPayload {
    const base = cloneDefaults();
    return {
      version: 5,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
      preferences: {
        ...base.preferences,
        ...(parsed.preferences || {}),
      },
      conversations: Array.isArray(parsed.conversations)
        ? parsed.conversations.slice(-24)
        : [],
      recentHomeSpokenTexts: Array.isArray(parsed.recentHomeSpokenTexts)
        ? parsed.recentHomeSpokenTexts.slice(-18)
        : [],
      recentReplyIds: Array.isArray(parsed.recentReplyIds)
        ? parsed.recentReplyIds.slice(-12)
        : [],
      recentVictoryTrolls: Array.isArray(parsed.recentVictoryTrolls)
        ? parsed.recentVictoryTrolls.slice(-24)
        : [],
      lastHomeEmotion: parsed.lastHomeEmotion ?? 'calm',
      lastHomePose: parsed.lastHomePose ?? 'look_at_player',
    };
  }

  private async hydrateFromIndexedDBIfNewer(): Promise<void> {
    if (typeof indexedDB === 'undefined') return;
    try {
      const db = await this.openDb();
      if (!db) return;
      const tx = db.transaction(DB_STORE, 'readonly');
      const req = tx.objectStore(DB_STORE).get(DB_RECORD_ID);
      req.onsuccess = () => {
        const res = req.result as { sealed?: string; updatedAt?: number } | undefined;
        if (res?.sealed && typeof res.updatedAt === 'number' && res.updatedAt > this.memory.updatedAt) {
          const json = unsealJson(res.sealed);
          if (json) {
            try {
              this.memory = this.sanitize(JSON.parse(json));
              if (typeof localStorage !== 'undefined') {
                localStorage.setItem(SEALED_MEMORY_KEY, res.sealed);
              }
            } catch {
              // ignore corrupt snapshot
            }
          }
        }
        db.close();
      };
    } catch {
      // IndexedDB unavailable in restricted webview/test env
    }
  }

  private openDb(): Promise<IDBDatabase | null> {
    if (typeof indexedDB === 'undefined') return Promise.resolve(null);
    return new Promise((resolve) => {
      try {
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(DB_STORE)) {
            db.createObjectStore(DB_STORE, { keyPath: 'id' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  private persist(): void {
    this.memory.updatedAt = Date.now();
    const serialized = JSON.stringify(this.memory);
    const sealed = sealJson(serialized);
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(SEALED_MEMORY_KEY, sealed);
      }
    } catch {
      // ignore storage quota errors
    }

    if (typeof indexedDB !== 'undefined') {
      void this.openDb().then((db) => {
        if (!db) return;
        try {
          const tx = db.transaction(DB_STORE, 'readwrite');
          tx.objectStore(DB_STORE).put({
            id: DB_RECORD_ID,
            sealed,
            updatedAt: this.memory.updatedAt,
          });
          tx.oncomplete = () => db.close();
          tx.onerror = () => db.close();
        } catch {
          db.close();
        }
      });
    }
  }

  getSnapshot(): OfflineCharacterMemoryPayload {
    return {
      ...this.memory,
      preferences: { ...this.memory.preferences },
      conversations: [...this.memory.conversations],
      recentHomeSpokenTexts: [...this.memory.recentHomeSpokenTexts],
      recentReplyIds: [...this.memory.recentReplyIds],
      recentVictoryTrolls: [...this.memory.recentVictoryTrolls],
    };
  }

  recordConversationTurn(turn: Omit<OfflineConversationTurn, 'timestamp'>): void {
    const clean = turn.text.trim();
    if (!clean) return;
    this.memory.conversations.push({
      ...turn,
      text: clean,
      timestamp: Date.now(),
    });
    if (this.memory.conversations.length > 24) {
      this.memory.conversations = this.memory.conversations.slice(-24);
    }

    if (turn.role === 'player') {
      this.learnFromPlayerText(clean, turn.lang);
    } else {
      this.memory.recentHomeSpokenTexts = [
        ...this.memory.recentHomeSpokenTexts,
        clean,
      ].slice(-18);
    }

    this.persist();
  }

  private learnFromPlayerText(text: string, lang: 'bn' | 'en'): void {
    this.memory.preferences.preferredLang = lang;
    this.memory.preferences.sessionInteractionCount += 1;
    const lower = text.toLowerCase();
    if (/(ফাঁদ|trap|trick|secret|টিপস|hint|fad)/i.test(lower)) {
      this.memory.preferences.favoriteTopic = 'traps';
    } else if (/(দ্রুত|time|speed|fast|রেকর্ড|record)/i.test(lower)) {
      this.memory.preferences.favoriteTopic = 'speed';
    } else if (/(হাহা|haha|lol|joke|মজা|moja)/i.test(lower)) {
      this.memory.preferences.favoriteTopic = 'banter';
      this.memory.preferences.likesFunnyRoasts = true;
      this.memory.preferences.teaseIntensity = Math.min(
        1,
        this.memory.preferences.teaseIntensity + 0.04
      );
    } else if (/(কঠিন|ভয়|hard|scared|parbo na)/i.test(lower)) {
      this.memory.preferences.teaseIntensity = Math.max(
        0.35,
        this.memory.preferences.teaseIntensity - 0.05
      );
    }
  }

  updateGamePreferenceContext(levelId: number, deathsThisLevel: number): void {
    this.memory.preferences.lastSessionLevel = levelId;
    if (deathsThisLevel >= 5) {
      // Slightly warmer teasing when player struggled
      this.memory.preferences.teaseIntensity = Math.max(
        0.4,
        this.memory.preferences.teaseIntensity - 0.03
      );
    } else if (deathsThisLevel === 0) {
      this.memory.preferences.teaseIntensity = Math.min(
        0.98,
        this.memory.preferences.teaseIntensity + 0.03
      );
    }
    this.persist();
  }

  recordVictoryTroll(entry: Omit<OfflineVictoryTrollRecord, 'timestamp'>): void {
    const clean = entry.message.trim();
    if (!clean) return;
    this.memory.recentVictoryTrolls.push({
      ...entry,
      message: clean,
      timestamp: Date.now(),
    });
    if (this.memory.recentVictoryTrolls.length > 24) {
      this.memory.recentVictoryTrolls = this.memory.recentVictoryTrolls.slice(-24);
    }
    this.persist();
  }

  getRecentVictoryMessages(limit = 12): string[] {
    return this.memory.recentVictoryTrolls.slice(-limit).map((e) => e.message);
  }

  getRecentVictoryEntries(limit = 12): OfflineVictoryTrollRecord[] {
    return this.memory.recentVictoryTrolls.slice(-limit);
  }

  recordReplyId(id: string): void {
    if (!id) return;
    this.memory.recentReplyIds = [...this.memory.recentReplyIds, id].slice(-12);
    this.persist();
  }

  /**
   * Resets ONLY character conversation memory, preferences, and troll repetition logs.
   * Preserves ALL game progress, unlocked levels, player name, and settings!
   */
  resetCharacterMemoryOnly(): void {
    this.memory = cloneDefaults();
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(SEALED_MEMORY_KEY);
        localStorage.removeItem(LEGACY_HOME_KEY);
        localStorage.removeItem(LEGACY_VICTORY_KEY);
      }
    } catch {
      // ignore
    }
    this.persist();
  }

  getStats(): {
    conversationCount: number;
    victoryTrollCount: number;
    preferredLang: 'bn' | 'en';
    favoriteTopic: string;
  } {
    return {
      conversationCount: this.memory.conversations.length,
      victoryTrollCount: this.memory.recentVictoryTrolls.length,
      preferredLang: this.memory.preferences.preferredLang,
      favoriteTopic: this.memory.preferences.favoriteTopic,
    };
  }
}

export const offlineMemoryStore = new OfflineMemoryStore();
