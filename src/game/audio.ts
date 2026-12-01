export type MusicTrackMode = 'menu' | 'gameplay';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private sfxEnabled = true;
  private musicEnabled = true;
  private voiceEnabled = true;

  private musicMasterGain: GainNode | null = null;
  private musicInterval: number | null = null;
  private musicStopTimeout: number | null = null;
  private musicStep = 0;
  private musicBaseHz = 110;
  private activeTrack: MusicTrackMode | null = null;
  private desiredTrack: MusicTrackMode | null = null;
  private musicDucking = false;

  getSharedAudioContext(): AudioContext | null {
    return this.ensureCtx();
  }

  setVoiceDucking(ducking: boolean): void {
    if (this.musicDucking === ducking) return;
    this.musicDucking = ducking;
    if (!this.ctx || !this.musicMasterGain || !this.musicEnabled || this.musicInterval === null) {
      return;
    }
    const now = this.ctx.currentTime;
    const targetGain = ducking ? 0.36 : 0.85;
    this.musicMasterGain.gain.cancelScheduledValues(now);
    this.musicMasterGain.gain.setValueAtTime(
      Math.max(0.0001, this.musicMasterGain.gain.value),
      now
    );
    this.musicMasterGain.gain.linearRampToValueAtTime(targetGain, now + (ducking ? 0.16 : 0.45));
  }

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
      if (!this.musicMasterGain && this.ctx) {
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
        gain.connect(this.ctx.destination);
        this.musicMasterGain = gain;
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  unlock(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx
        .resume()
        .then(() => {
          if (this.musicEnabled && this.desiredTrack && this.activeTrack !== this.desiredTrack) {
            this.startMusic(this.desiredTrack);
          }
        })
        .catch(() => {});
    } else if (this.musicEnabled && this.desiredTrack && this.activeTrack !== this.desiredTrack) {
      this.startMusic(this.desiredTrack);
    }
  }

  setThemeBaseHz(hz: number): void {
    this.musicBaseHz = Math.max(70, Math.min(180, hz));
  }

  setPreferences(sfx: boolean, music: boolean, voice: boolean): void {
    this.sfxEnabled = sfx;
    this.musicEnabled = music;
    this.voiceEnabled = voice;
    if (!music) {
      this.stopMusic(0.45);
    } else if (this.desiredTrack && this.activeTrack !== this.desiredTrack) {
      this.startMusic(this.desiredTrack);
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

  playUiClick(): void {
    this.playTone(540, 760, 0.055, 'sine', 0.055, 0);
  }

  playMascotTap(): void {
    this.playTone(340, 620, 0.09, 'triangle', 0.09, 0);
    this.playTone(680, 920, 0.08, 'sine', 0.06, 0.05);
  }

  playLogoGlitch(): void {
    this.playTone(420, 860, 0.08, 'sine', 0.065, 0);
    this.playTone(190, 95, 0.11, 'sawtooth', 0.045, 0.03);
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

  playHunterEmerge(): void {
    // Deep subterranean rumble + soil/stone fracture crack
    this.playTone(92, 42, 0.28, 'sawtooth', 0.17, 0);
    this.playTone(185, 68, 0.2, 'triangle', 0.13, 0.02);
    this.playTone(620, 1280, 0.12, 'square', 0.09, 0.04);
  }

  playHunterScrape(): void {
    // Subtle crisp ground-crawler friction tick while tracking
    this.playTone(155, 95, 0.05, 'triangle', 0.032, 0);
    this.playTone(320, 210, 0.04, 'sawtooth', 0.018, 0.01);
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

  private scheduleMusicNote(
    freq: number,
    duration: number,
    type: OscillatorType,
    peakGain: number,
    attack = 0.02,
    filterHz?: number
  ): void {
    if (!this.ctx || !this.musicMasterGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(peakGain, now + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    if (filterHz) {
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(filterHz, now);
      filter.Q.setValueAtTime(1.2, now);
      osc.connect(filter);
      filter.connect(env);
    } else {
      osc.connect(env);
    }

    env.connect(this.musicMasterGain);
    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  private clearMusicLoop(): void {
    if (this.musicInterval !== null) {
      window.clearInterval(this.musicInterval);
      this.musicInterval = null;
    }
    this.activeTrack = null;
  }

  playMenuMusic(): void {
    this.startMusic('menu');
  }

  playGameplayMusic(): void {
    this.startMusic('gameplay');
  }

  startMusic(mode: MusicTrackMode = 'gameplay'): void {
    this.desiredTrack = mode;
    if (!this.musicEnabled) return;

    const ctx = this.ensureCtx();
    if (!ctx || !this.musicMasterGain) return;

    if (this.musicStopTimeout !== null) {
      window.clearTimeout(this.musicStopTimeout);
      this.musicStopTimeout = null;
    }

    // If switching tracks smoothly, fade out brief interval then start target track
    if (this.activeTrack && this.activeTrack !== mode) {
      const now = ctx.currentTime;
      this.musicMasterGain.gain.cancelScheduledValues(now);
      this.musicMasterGain.gain.setValueAtTime(
        Math.max(0.0001, this.musicMasterGain.gain.value),
        now
      );
      this.musicMasterGain.gain.linearRampToValueAtTime(0.0001, now + 0.3);
      this.clearMusicLoop();
      this.musicStopTimeout = window.setTimeout(() => {
        this.musicStopTimeout = null;
        if (this.musicEnabled && this.desiredTrack === mode) {
          this.startMusic(mode);
        }
      }, 310);
      return;
    }

    if (this.musicInterval !== null && this.activeTrack === mode) {
      // Ensure master gain is smoothly faded in
      const now = ctx.currentTime;
      this.musicMasterGain.gain.cancelScheduledValues(now);
      this.musicMasterGain.gain.setValueAtTime(
        Math.max(0.0001, this.musicMasterGain.gain.value),
        now
      );
      const targetGain = this.musicDucking ? 0.36 : 0.85;
      this.musicMasterGain.gain.linearRampToValueAtTime(targetGain, now + 0.9);
      return;
    }

    this.activeTrack = mode;
    this.musicStep = 0;

    // Smooth cinematic fade-in on music master bus
    const now = ctx.currentTime;
    const targetGain = this.musicDucking ? 0.36 : 0.85;
    this.musicMasterGain.gain.cancelScheduledValues(now);
    this.musicMasterGain.gain.setValueAtTime(0.0001, now);
    this.musicMasterGain.gain.linearRampToValueAtTime(targetGain, now + (mode === 'menu' ? 1.4 : 0.9));

    if (mode === 'menu') {
      // Dark mysterious indie ambient soundscape (D minor 9 -> Bb maj7 -> G minor 7 -> A7sus4)
      const menuChords = [
        [73.42, 146.83, 174.61, 220.0, 261.63], // Dm9
        [58.27, 116.54, 174.61, 220.0, 293.66], // Bbmaj7
        [49.0, 146.83, 196.0, 233.08, 293.66], // Gm7
        [55.0, 110.0, 164.81, 220.0, 261.63], // Am/A7sus
      ];
      const shimmerArp = [587.33, 0, 523.25, 440.0, 0, 349.23, 440.0, 0, 659.25, 0, 587.33, 523.25, 0, 440.0, 392.0, 0];

      const tickMenu = () => {
        if (!this.musicEnabled || !this.ctx || this.ctx.state !== 'running') return;
        const step = this.musicStep;

        // Every 8 steps (3.6s), swell a warm low-passed atmospheric synth pad chord + sub drone
        if (step % 8 === 0) {
          const chord = menuChords[Math.floor(step / 8) % menuChords.length];
          this.scheduleMusicNote(chord[0], 3.8, 'triangle', 0.065, 0.75, 220);
          this.scheduleMusicNote(chord[1], 3.7, 'sawtooth', 0.022, 0.9, 440);
          this.scheduleMusicNote(chord[2], 3.6, 'sine', 0.026, 1.0, 650);
          this.scheduleMusicNote(chord[3], 3.5, 'triangle', 0.018, 1.1, 780);
          this.scheduleMusicNote(chord[4], 3.4, 'sine', 0.014, 1.2, 900);
        }

        // Soft atmospheric electronic pulse on beat 0 & 4
        if (step % 4 === 0) {
          const chord = menuChords[Math.floor(step / 8) % menuChords.length];
          this.scheduleMusicNote(chord[0] * 2, 0.42, 'sine', 0.032, 0.03, 380);
        }

        // Crystalline mysterious arpeggio shimmer
        const arpNote = shimmerArp[step % shimmerArp.length];
        if (arpNote > 0) {
          this.scheduleMusicNote(arpNote, 0.72, 'sine', 0.018, 0.03, 1400);
        }

        this.musicStep++;
      };

      tickMenu();
      this.musicInterval = window.setInterval(tickMenu, 450);
      return;
    }

    // Gameplay Soundtrack: Tense rhythmic indie bassline + atmospheric counter-lead
    const bassRatios = [1, 1, 1.189, 1, 1.335, 1.189, 1.122, 0.891];
    const leadRatios = [0, 0, 4, 0, 0, 3.56, 0, 4.49];

    this.musicInterval = window.setInterval(() => {
      if (!this.musicEnabled || !this.ctx || this.ctx.state !== 'running') return;
      const idx = this.musicStep % bassRatios.length;
      const base = this.musicBaseHz;

      this.scheduleMusicNote(base * bassRatios[idx], 0.19, 'triangle', 0.048, 0.015, 760);

      if (this.musicStep % 8 === 0) {
        this.scheduleMusicNote(base * 1.5, 1.4, 'sine', 0.018, 0.25, 520);
      }

      if (leadRatios[idx] > 0 && this.musicStep % 16 >= 8) {
        this.scheduleMusicNote(base * leadRatios[idx], 0.16, 'sine', 0.025, 0.01);
      }

      this.musicStep++;
    }, 220);
  }

  stopMusic(fadeOutSec = 0.5): void {
    this.desiredTrack = null;
    if (this.musicStopTimeout !== null) {
      window.clearTimeout(this.musicStopTimeout);
      this.musicStopTimeout = null;
    }
    if (!this.ctx || !this.musicMasterGain || this.musicInterval === null) {
      this.clearMusicLoop();
      return;
    }
    const now = this.ctx.currentTime;
    this.musicMasterGain.gain.cancelScheduledValues(now);
    this.musicMasterGain.gain.setValueAtTime(
      Math.max(0.0001, this.musicMasterGain.gain.value),
      now
    );
    this.musicMasterGain.gain.linearRampToValueAtTime(0.0001, now + fadeOutSec);
    this.musicStopTimeout = window.setTimeout(() => {
      this.musicStopTimeout = null;
      this.clearMusicLoop();
    }, Math.round(fadeOutSec * 1000) + 30);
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
