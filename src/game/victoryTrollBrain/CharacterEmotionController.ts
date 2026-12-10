import type { CharacterAnimState, EyeMood } from '../character';
import type { VictoryAnimationStyle, VictoryCharacterReaction } from '../types';

export interface CharacterEmotionFrame {
  animState: CharacterAnimState;
  eyeMood: EyeMood;
  headTilt: number;
  lookX: number;
  lookY: number;
  energyPulse: number;
  isSurprised: boolean;
  reactTimer: number;
}

/**
 * CharacterEmotionController:
 * Coordinates the character's celebration, AI-thinking curiosity, surprise reaction,
 * playful laughing, confident posing, and expressive speaking poses during Victory.
 */
export class CharacterEmotionController {
  private targetMood: VictoryCharacterReaction = 'victory';
  private victoryStyle: VictoryAnimationStyle = 'golden_celebration';
  private reactionStartTime: number | null = null;
  private tapBoostUntil = 0;
  private tapMoodOverride: VictoryCharacterReaction | null = null;
  private tapCycleIndex = 0;

  reset(style: VictoryAnimationStyle): void {
    this.victoryStyle = style;
    this.targetMood = 'victory';
    this.reactionStartTime = null;
    this.tapBoostUntil = 0;
    this.tapMoodOverride = null;
  }

  setTargetEmotion(mood: VictoryCharacterReaction, elapsedSec: number): void {
    this.targetMood = mood;
    this.reactionStartTime = elapsedSec;
  }

  triggerInteractiveTap(elapsedSec: number): VictoryCharacterReaction {
    const cycle: VictoryCharacterReaction[] = ['excited', 'mischievous', 'surprised', 'victory'];
    const nextMood = cycle[this.tapCycleIndex % cycle.length];
    this.tapCycleIndex += 1;
    this.tapMoodOverride = nextMood;
    this.tapBoostUntil = elapsedSec + 0.95;
    return nextMood;
  }

  computeFrame(opts: {
    elapsedSec: number;
    isThinking: boolean;
    isSpeaking: boolean;
  }): CharacterEmotionFrame {
    const { elapsedSec, isThinking, isSpeaking } = opts;

    const isRareStyle =
      this.victoryStyle === 'legendary_victory' ||
      this.victoryStyle === 'royal_crimson' ||
      this.victoryStyle === 'perfect_celebration';

    const tapRemaining = Math.max(0, this.tapBoostUntil - elapsedSec);
    if (tapRemaining > 0 && this.tapMoodOverride) {
      const tapTimer = 0.95 - tapRemaining;
      return {
        animState: this.tapMoodOverride === 'victory' ? 'victory' : 'troll_react',
        eyeMood: this.tapMoodOverride,
        headTilt: Math.sin(tapTimer * 16) * 0.14 * (tapRemaining / 0.95),
        lookX: Math.sin(tapTimer * 8) * 0.4,
        lookY: -0.25,
        energyPulse: Math.min(1, 0.72 + (tapRemaining / 0.95) * 0.28),
        isSurprised: this.tapMoodOverride === 'surprised' && tapTimer < 0.6,
        reactTimer: tapTimer,
      };
    }

    if (isThinking) {
      return {
        animState: 'victory',
        eyeMood: 'curious',
        headTilt: Math.sin(elapsedSec * 2.8) * 0.09,
        lookX: Math.sin(elapsedSec * 2.4) * 0.9,
        lookY: -0.25 + Math.cos(elapsedSec * 1.9) * 0.25,
        energyPulse: isRareStyle ? 0.58 : 0.45,
        isSurprised: false,
        reactTimer: 0,
      };
    }

    if (isSpeaking) {
      const reactTimer =
        this.reactionStartTime !== null ? Math.max(0, elapsedSec - this.reactionStartTime) : elapsedSec;
      const eyeMood: EyeMood =
        this.targetMood === 'surprised'
          ? reactTimer < 0.9
            ? 'surprised'
            : 'mischievous'
          : this.targetMood;

      const animState: CharacterAnimState =
        this.victoryStyle === 'character_dance' && this.targetMood !== 'surprised'
          ? 'victory'
          : this.targetMood === 'victory'
            ? 'victory'
            : 'troll_react';

      return {
        animState,
        eyeMood,
        headTilt:
          this.targetMood === 'mischievous'
            ? Math.sin(elapsedSec * 7.2) * 0.09
            : Math.sin(elapsedSec * 4.8) * 0.06,
        lookX: Math.sin(elapsedSec * 1.8) * 0.55,
        lookY: Math.cos(elapsedSec * 2.3) * 0.25,
        energyPulse: isRareStyle ? 0.78 : 0.58,
        isSurprised: this.targetMood === 'surprised' && reactTimer < 0.9,
        reactTimer,
      };
    }

    const eyeMood: EyeMood =
      this.reactionStartTime !== null
        ? this.targetMood === 'surprised'
          ? 'mischievous'
          : this.targetMood
        : 'victory';

    return {
      animState: 'victory',
      eyeMood,
      headTilt: Math.sin(elapsedSec * 1.6) * 0.04,
      lookX: Math.sin(elapsedSec * 1.3) * 0.65,
      lookY: Math.sin(elapsedSec * 0.9) * 0.2,
      energyPulse: isRareStyle ? 0.68 : 0.4,
      isSurprised: false,
      reactTimer: 0,
    };
  }
}
