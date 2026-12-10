import type { VictoryCharacterReaction } from '../types';

export type VictoryHumorStyle =
  | 'sarcastic'
  | 'playful_tease'
  | 'shocked_ai'
  | 'friendly_roast'
  | 'dramatic_surprise'
  | 'proud_frenemy';

export type VictoryMessageLength = 'short' | 'medium' | 'expressive';

export interface VictoryMemoryEntry {
  message: string;
  levelId: number;
  humorStyle: string;
  emotion: VictoryCharacterReaction;
  timestamp: number;
}

const MEMORY_STORAGE_KEY = 'matha_gorom_victory_ai_memory_v1';
const MAX_ENTRIES = 24;

const HUMOR_STYLES: VictoryHumorStyle[] = [
  'sarcastic',
  'playful_tease',
  'shocked_ai',
  'friendly_roast',
  'dramatic_surprise',
  'proud_frenemy',
];

/**
 * ConversationMemory:
 * Persists recent AI-generated victory messages across levels/sessions and evolves
 * humor styles and length variation over time.
 */
export class ConversationMemory {
  private entries: VictoryMemoryEntry[] = [];
  private lastStyleIndex = 0;

  constructor() {
    this.entries = this.load();
  }

  private load(): VictoryMemoryEntry[] {
    try {
      if (typeof localStorage === 'undefined') return [];
      const raw = localStorage.getItem(MEMORY_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter((e) => e && typeof e.message === 'string' && e.message.trim().length > 0)
        .slice(-MAX_ENTRIES);
    } catch {
      return [];
    }
  }

  private save(): void {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(MEMORY_STORAGE_KEY, JSON.stringify(this.entries));
    } catch {
      // Ignore storage quota errors
    }
  }

  record(entry: Omit<VictoryMemoryEntry, 'timestamp'>): void {
    const cleaned = entry.message.trim();
    if (!cleaned) return;
    this.entries.push({
      ...entry,
      message: cleaned,
      timestamp: Date.now(),
    });
    if (this.entries.length > MAX_ENTRIES) {
      this.entries = this.entries.slice(-MAX_ENTRIES);
    }
    this.save();
  }

  getRecentMessages(limit = 10): string[] {
    return this.entries.slice(-limit).map((e) => e.message);
  }

  getRecentEntries(limit = 10): VictoryMemoryEntry[] {
    return this.entries.slice(-limit);
  }

  pickNextHumorStyle(pace: string): {
    humorStyle: VictoryHumorStyle;
    lengthStyle: VictoryMessageLength;
  } {
    const recentStyles = new Set(this.entries.slice(-3).map((e) => e.humorStyle));

    // Context-aware bias while cycling styles so humor keeps evolving
    let pool = HUMOR_STYLES.filter((s) => !recentStyles.has(s));
    if (pool.length === 0) pool = HUMOR_STYLES;

    if (pace === 'flawless_speedrun' && pool.includes('shocked_ai')) {
      this.lastStyleIndex = (this.lastStyleIndex + 1) % pool.length;
    } else {
      this.lastStyleIndex = (this.lastStyleIndex + 1) % pool.length;
    }
    const humorStyle = pool[this.lastStyleIndex] ?? 'playful_tease';

    const count = this.entries.length;
    const lengthCycle: VictoryMessageLength[] = ['short', 'medium', 'expressive', 'short', 'medium'];
    const lengthStyle = lengthCycle[count % lengthCycle.length];

    return { humorStyle, lengthStyle };
  }

  clear(): void {
    this.entries = [];
    this.save();
  }
}
