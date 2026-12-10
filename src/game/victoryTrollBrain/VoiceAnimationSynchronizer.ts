import type { BengaliSpeechGenerator } from './BengaliSpeechGenerator';

/**
 * VoiceAnimationSynchronizer:
 * Drives smooth 0..1 mouth lip-sync directly from BengaliSpeechGenerator's live
 * Web Audio AnalyserNode waveform RMS amplitude or verified native TTS cadence.
 */
export class VoiceAnimationSynchronizer {
  private mouthOpen = 0;

  reset(): void {
    this.mouthOpen = 0;
  }

  tick(dt: number, speech: BengaliSpeechGenerator): number {
    const safeDt = Math.max(0.001, Math.min(0.05, dt));
    if (!speech.isPlaying()) {
      this.mouthOpen = Math.max(0, this.mouthOpen - safeDt * 11);
      return this.mouthOpen;
    }

    const signal = speech.getLiveAmplitude();
    let targetOpen = 0.14;

    if (signal.hasSignal) {
      targetOpen = Math.max(0.04, Math.min(1.0, signal.rms * 3.15));
    } else if (signal.isNative) {
      const wave =
        0.44 +
        Math.sin(signal.elapsedSec * 17.5) * 0.28 +
        Math.cos(signal.elapsedSec * 10.3) * 0.16;
      targetOpen = Math.max(0.1, Math.min(0.95, wave));
    }

    this.mouthOpen += (targetOpen - this.mouthOpen) * Math.min(1, safeDt * 26);
    return this.mouthOpen;
  }
}
