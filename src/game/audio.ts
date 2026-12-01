class SoundEngine {
  private ctx: AudioContext | null = null;
  private sfxEnabled = true;
  private musicEnabled = true;
  private voiceEnabled = true;
  private musicInterval: number | null = null;
  private musicStep = 0;
  private musicBaseHz = 110;

  private ensureCtx(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  unlock(): void {
    this.ensureCtx();
  }

  setThemeBaseHz(hz: number): void {
    this.musicBaseHz = Math.max(70, Math.min(180, hz));
  }

  setPreferences(sfx: boolean, music: boolean, voice: boolean): void {
    this.sfxEnabled = sfx;
    this.musicEnabled = music;
    this.voiceEnabled = voice;
    if (!music) {
      this.stopMusic();
    }
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume = 0.14,
    delay = 0
  ): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playJump(): void {
    this.playTone(210, 480, 0.11, 'square', 0.08);
  }

  playLand(): void {
    this.playTone(120, 65, 0.06, 'triangle', 0.07);
  }

  playTrapActivate(): void {
    // Dramatic sting + rising alarm
    this.playTone(160, 75, 0.22, 'sawtooth', 0.15);
    this.playTone(580, 880, 0.14, 'square', 0.09, 0.04);
  }

  playHiddenSpikeErupt(): void {
    // Sharp metallic spring-slice + deep punch
    this.playTone(145, 58, 0.16, 'sawtooth', 0.16, 0);
    this.playTone(760, 1460, 0.11, 'triangle', 0.12, 0.015);
  }

  playFloorBreak(): void {
    // Stone fracture crunch + drop
    this.playTone(135, 45, 0.24, 'square', 0.14, 0);
    this.playTone(260, 85, 0.18, 'sawtooth', 0.12, 0.04);
  }

  playWallSlam(): void {
    // Sudden solid block materialization thump
    this.playTone(180, 52, 0.18, 'triangle', 0.17, 0);
    this.playTone(680, 290, 0.09, 'square', 0.1, 0.01);
  }

  playGlitchTransition(): void {
    // Surprise reality-shift stutter
    this.playTone(640, 180, 0.18, 'sawtooth', 0.15, 0);
    this.playTone(940, 260, 0.2, 'square', 0.11, 0.07);
    this.playTone(130, 62, 0.28, 'sawtooth', 0.14, 0.15);
  }

  playTeleport(): void {
    this.playTone(340, 960, 0.14, 'sine', 0.11, 0);
    this.playTone(920, 420, 0.12, 'triangle', 0.08, 0.05);
  }

  playEnvShift(): void {
    this.playTone(140, 320, 0.28, 'sine', 0.12, 0);
    this.playTone(260, 110, 0.25, 'triangle', 0.1, 0.08);
  }

  playSecretFound(): void {
    this.playTone(587.33, 880, 0.12, 'triangle', 0.11, 0);
    this.playTone(880, 1174.66, 0.16, 'sine', 0.11, 0.08);
  }

  playFakeDoor(): void {
    // Comical buzzer + zap
    this.playTone(220, 90, 0.25, 'sawtooth', 0.16);
    this.playTone(150, 70, 0.3, 'square', 0.12, 0.1);
  }

  playControlReverse(): void {
    this.playTone(620, 260, 0.18, 'triangle', 0.12);
    this.playTone(300, 720, 0.18, 'sine', 0.1, 0.1);
  }

  playCheckpoint(isTroll: boolean): void {
    if (isTroll) {
      this.playTone(520, 640, 0.09, 'triangle', 0.12);
      this.playTone(440, 140, 0.26, 'sawtooth', 0.14, 0.11);
    } else {
      this.playTone(440, 660, 0.12, 'sine', 0.11);
      this.playTone(660, 880, 0.16, 'sine', 0.1, 0.09);
    }
  }

  playDeath(): void {
    // Funny "wah-wah-wah" trombone descending slide
    this.playTone(340, 300, 0.13, 'sawtooth', 0.13, 0);
    this.playTone(300, 260, 0.13, 'sawtooth', 0.13, 0.14);
    this.playTone(260, 145, 0.32, 'sawtooth', 0.15, 0.28);
  }

  playLevelClear(): void {
    // Playful cheeky victory chime
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.02, 0.13, 'triangle', 0.12, idx * 0.08);
    });
  }

  playFakeVictoryGlitch(): void {
    this.playTone(523.25, 659.25, 0.14, 'triangle', 0.12, 0);
    this.playTone(659.25, 210, 0.35, 'sawtooth', 0.16, 0.2);
    this.playTone(110, 55, 0.45, 'sawtooth', 0.18, 0.45);
  }

  playFinalVictory(): void {
    const fanfare = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5, 1318.5];
    fanfare.forEach((n, idx) => {
      this.playTone(n, n, idx === fanfare.length - 1 ? 0.38 : 0.14, 'triangle', 0.14, idx * 0.1);
    });
  }

  startMusic(): void {
    if (!this.musicEnabled || this.musicInterval !== null) return;
    this.ensureCtx();

    // Dark tense indie bassline ratios relative to theme musicBaseHz
    const bassRatios = [1, 1, 1.189, 1, 1.335, 1.189, 1.122, 0.891];
    const leadRatios = [0, 0, 4, 0, 0, 3.56, 0, 4.49];

    this.musicInterval = window.setInterval(() => {
      if (!this.musicEnabled || !this.ctx || this.ctx.state !== 'running') return;
      const idx = this.musicStep % bassRatios.length;
      const now = this.ctx.currentTime;
      const base = this.musicBaseHz;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(base * bassRatios[idx], now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.045, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.19);

      if (leadRatios[idx] > 0 && this.musicStep % 16 >= 8) {
        const lOsc = this.ctx.createOscillator();
        const lGain = this.ctx.createGain();
        lOsc.type = 'sine';
        lOsc.frequency.setValueAtTime(base * leadRatios[idx], now);
        lGain.gain.setValueAtTime(0.0001, now);
        lGain.gain.linearRampToValueAtTime(0.024, now + 0.01);
        lGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
        lOsc.connect(lGain);
        lGain.connect(this.ctx.destination);
        lOsc.start(now);
        lOsc.stop(now + 0.16);
      }

      this.musicStep++;
    }, 220);
  }

  stopMusic(): void {
    if (this.musicInterval !== null) {
      window.clearInterval(this.musicInterval);
      this.musicInterval = null;
    }
  }

  speakTroll(text: string): void {
    if (!this.voiceEnabled || !this.sfxEnabled) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const cleaned = text.replace(/[\u{1F300}-\u{1FAFF}]/gu, '');
      const utterance = new SpeechSynthesisUtterance(cleaned);
      const voices = window.speechSynthesis.getVoices();
      const bnVoice =
        voices.find((v) => v.lang.toLowerCase().startsWith('bn')) ||
        voices.find((v) => v.lang.toLowerCase().includes('in'));
      if (bnVoice) {
        utterance.voice = bnVoice;
        utterance.lang = bnVoice.lang;
      } else {
        utterance.lang = 'bn-BD';
      }
      utterance.rate = 1.06;
      utterance.pitch = 1.08;
      utterance.volume = 0.72;
      window.speechSynthesis.speak(utterance);
    } catch {
      // Ignore speech synthesis errors on unsupported browsers
    }
  }

  stopVoice(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }
}

export const soundEngine = new SoundEngine();
