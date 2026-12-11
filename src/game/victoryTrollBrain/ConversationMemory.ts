import { offlineMemoryStore } from '../offlineAI/OfflineMemoryStore';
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
 * Persists recent Victory Troll messages via the sealed on-device OfflineMemoryStore
 * across levels and restarts, and evolves humor styles and length variation over time.
 */
export class ConversationMemory {
  private lastStyleIndex = 0;

  record(entry: Omit<VictoryMemoryEntry, 'timestamp'>): void {
    offlineMemoryStore.recordVictoryTroll(entry);
  }

  getRecentMessages(limit = 10): string[] {
    return offlineMemoryStore.getRecentVictoryMessages(limit);
  }

  getRecentEntries(limit = 10): VictoryMemoryEntry[] {
    return offlineMemoryStore.getRecentVictoryEntries(limit);
  }

  pickNextHumorStyle(pace: string): {
    humorStyle: VictoryHumorStyle;
    lengthStyle: VictoryMessageLength;
  } {
    const entries = this.getRecentEntries(12);
    const recentStyles = new Set(entries.slice(-3).map((e) => e.humorStyle));

    let pool = HUMOR_STYLES.filter((s) => !recentStyles.has(s));
    if (pool.length === 0) pool = HUMOR_STYLES;

    if (pace === 'flawless_speedrun' && pool.includes('shocked_ai')) {
      this.lastStyleIndex = (this.lastStyleIndex + 1) % pool.length;
    } else {
      this.lastStyleIndex = (this.lastStyleIndex + 1) % pool.length;
    }
    const humorStyle = pool[this.lastStyleIndex] ?? 'playful_tease';

    const count = entries.length;
    const lengthCycle: VictoryMessageLength[] = ['short', 'medium', 'expressive', 'short', 'medium'];
    const lengthStyle = lengthCycle[count % lengthCycle.length];

    return { humorStyle, lengthStyle };
  }

  clear(): void {
    offlineMemoryStore.resetCharacterMemoryOnly();
  }
}
