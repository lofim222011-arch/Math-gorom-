import type {
  VictoryAnimationStyle,
  VictoryCharacterReaction,
  VoiceLanguageMode,
} from './types';

export type MusicTrackMode = 'intro' | 'menu' | 'gameplay' | 'victory';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private sfxEnabled = true;
  private sfxVolume = 0.85;
  private musicEnabled = true;
  private musicVolume = 0.85;
  private voiceEnabled = true;

  private musicMasterGain: GainNode | null = null;
  private musicInterval: number | null = null;
  private musicStopTimeout: number | null = null;
  private musicStep = 0;
  private musicBaseHz = 110;
  private activeTrack: MusicTrackMode | null = null;
  private desiredTrack: MusicTrackMode | null = null;
  private musicDucking = false;
  private lifecycleAttached = false;

  private attachLifecycleListeners(): void {
    if (this.lifecycleAttached || typeof window === 'undefined') return;
    this.lifecycleAttached = true;

    const tryResumeAudio = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        return;
      }
      if (!this.ctx) return;
      if (this.ctx.state === 'suspended') {
        void this.ctx
          .resume()
          .then(() => {
            if (this.musicEnabled && this.desiredTrack && this.activeTrack !== this.desiredTrack) {
              this.startMusic(this.desiredTrack);
            }
          })
          .catch(() => {});
      } else if (
        this.ctx.state === 'running' &&
        this.musicEnabled &&
        this.desiredTrack &&
        this.activeTrack !== this.desiredTrack
      ) {
        this.startMusic(this.desiredTrack);
      }
    };

    window.addEventListener('focus', tryResumeAudio);
    window.addEventListener('pageshow', tryResumeAudio);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', tryResumeAudio);
    }
  }

  getSharedAudioContext(): AudioContext | null {
    return this.ensureCtx();
  }

  private getTargetMusicGain(): number {
    const base = this.musicDucking ? 0.34 : 0.85;
    return Math.max(0.0001, base * this.musicVolume);
  }

  setVoiceDucking(ducking: boolean): void {
    if (this.musicDucking === ducking) return;
    this.musicDucking = ducking;
    if (!this.ctx || !this.musicMasterGain || !this.musicEnabled || this.musicInterval === null) {
      return;
    }
    const now = this.ctx.currentTime;
    const targetGain = this.getTargetMusicGain();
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
      this.attachLifecycleListeners();
      if (!this.ctx || this.ctx.state === 'closed') {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
        this.musicMasterGain = null;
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
    if (!Number.isFinite(hz)) return;
    this.musicBaseHz = Math.max(70, Math.min(180, hz));
  }

  setPreferences(
    sfx: boolean,
    music: boolean,
    voice: boolean,
    sfxVolume = this.sfxVolume,
    musicVolume = this.musicVolume
  ): void {
    this.sfxEnabled = sfx;
    this.musicEnabled = music;
    this.voiceEnabled = voice;
    this.sfxVolume = Math.max(0, Math.min(1, sfxVolume));
    this.musicVolume = Math.max(0, Math.min(1, musicVolume));

    if (!music || this.musicVolume <= 0.01) {
      this.stopMusic(0.35);
    } else if (this.desiredTrack && this.activeTrack !== this.desiredTrack) {
      this.startMusic(this.desiredTrack);
    } else if (this.ctx && this.musicMasterGain && this.musicInterval !== null) {
      const now = this.ctx.currentTime;
      this.musicMasterGain.gain.cancelScheduledValues(now);
      this.musicMasterGain.gain.setValueAtTime(
        Math.max(0.0001, this.musicMasterGain.gain.value),
        now
      );
      this.musicMasterGain.gain.linearRampToValueAtTime(this.getTargetMusicGain(), now + 0.12);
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
    if (!this.sfxEnabled || this.sfxVolume <= 0.01) return;
    if (!Number.isFinite(freq) || !Number.isFinite(endFreq) || !Number.isFinite(duration) || duration <= 0) {
      return;
    }
    const ctx = this.ensureCtx();
    if (!ctx) return;

    try {
      const now = ctx.currentTime + Math.max(0, delay);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, freq), now);
      if (endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }
      const safeVol = Math.max(0.0002, Math.min(0.6, volume * this.sfxVolume));
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(safeVol, now + Math.min(0.012, duration * 0.4));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // Ignore transient WebAudio scheduling errors
    }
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

  playFootstepThud(intensity = 1): void {
    const vol = Math.max(0.03, Math.min(0.16, 0.075 * intensity));
    this.playTone(96, 40, 0.085, 'triangle', vol, 0);
    this.playTone(215, 108, 0.036, 'sine', vol * 0.48, 0.008);
  }

  playSlideSkid(): void {
    // Deep armored boot slide friction + punchy low-end stop weight
    this.playTone(320, 72, 0.32, 'sawtooth', 0.09, 0);
    this.playTone(98, 36, 0.28, 'triangle', 0.15, 0.035);
    this.playTone(580, 210, 0.16, 'sine', 0.042, 0.015);
  }

  playLogoSweepWhoosh(): void {
    // Sleek crimson energy ribbon sweep across screen
    this.playTone(120, 480, 0.34, 'sine', 0.075, 0);
    this.playTone(240, 880, 0.26, 'triangle', 0.045, 0.04);
  }

  playLogoRevealImpact(): void {
    // Deep AAA cinematic bass impact + brushed metallic titanium chime
    this.playTone(62, 30, 0.72, 'triangle', 0.21, 0);
    this.playTone(110, 52, 0.54, 'sawtooth', 0.072, 0);
    this.playTone(293.66, 293.66, 0.56, 'sine', 0.068, 0.015);
    this.playTone(587.33, 880, 0.48, 'triangle', 0.055, 0.05);
    this.playTone(1174.66, 1318.51, 0.58, 'sine', 0.035, 0.1);
  }

  playLogoFinishChime(): void {
    // Short luxury brand finishing tone
    this.playTone(587.33, 587.33, 0.28, 'sine', 0.052, 0);
    this.playTone(880, 1174.66, 0.34, 'sine', 0.04, 0.06);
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
    this.playTone(92, 42, 0.34, 'sawtooth', 0.16, 0);
    this.playTone(185, 68, 0.24, 'triangle', 0.12, 0.03);
    this.playTone(620, 1280, 0.14, 'square', 0.08, 0.05);
  }

  playHunterScrape(): void {
    // Subtle crisp ground-crawler stride sound while tracking slowly
    this.playTone(145, 90, 0.045, 'triangle', 0.028, 0);
    this.playTone(280, 190, 0.035, 'sawtooth', 0.015, 0.012);
  }

  playHunterAttack(): void {
    // Unique one-time jaw-snap & metallic strike sound
    this.playTone(220, 620, 0.08, 'sawtooth', 0.15, 0);
    this.playTone(980, 290, 0.16, 'square', 0.12, 0.035);
    this.playTone(1380, 520, 0.18, 'triangle', 0.11, 0.06);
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

  playBouncePad(): void {
    this.playTone(190, 680, 0.14, 'triangle', 0.12, 0);
    this.playTone(390, 940, 0.12, 'sine', 0.08, 0.03);
  }

  playPlatformCreak(): void {
    this.playTone(145, 92, 0.1, 'triangle', 0.06, 0);
    this.playTone(230, 165, 0.07, 'sine', 0.035, 0.02);
  }

  playIceSlip(): void {
    this.playTone(980, 1460, 0.07, 'sine', 0.035, 0);
  }

  playPhysicsOrbBump(): void {
    this.playTone(280, 140, 0.12, 'triangle', 0.11, 0);
    this.playTone(480, 320, 0.08, 'sine', 0.06, 0.02);
  }

  playIllusionReveal(): void {
    this.playTone(720, 420, 0.14, 'sine', 0.08, 0);
    this.playTone(540, 860, 0.12, 'triangle', 0.06, 0.05);
  }

  playGravityField(variant: 'invert' | 'low_gravity' | 'high_gravity' | 'gravity_illusion' | 'normal'): void {
    if (variant === 'low_gravity') {
      this.playTone(320, 760, 0.18, 'sine', 0.09, 0);
    } else if (variant === 'high_gravity') {
      this.playTone(260, 110, 0.18, 'triangle', 0.11, 0);
    } else if (variant === 'gravity_illusion') {
      this.playTone(460, 620, 0.12, 'sine', 0.07, 0);
    } else if (variant === 'invert') {
      this.playControlReverse();
    } else {
      this.playTone(420, 320, 0.12, 'sine', 0.07, 0);
    }
  }

  playSizeMorph(grow: boolean, isFake: boolean): void {
    if (isFake) {
      this.playTone(420, 620, 0.09, 'triangle', 0.08, 0);
      this.playTone(580, 360, 0.1, 'sine', 0.07, 0.08);
      return;
    }
    if (grow) {
      this.playTone(130, 360, 0.22, 'triangle', 0.12, 0);
      this.playTone(220, 520, 0.18, 'sine', 0.08, 0.05);
    } else {
      this.playTone(760, 290, 0.18, 'sine', 0.1, 0);
      this.playTone(540, 220, 0.12, 'triangle', 0.07, 0.04);
    }
  }

  playSlowMo(enter: boolean): void {
    if (enter) {
      this.playTone(520, 140, 0.28, 'sine', 0.1, 0);
      this.playTone(260, 95, 0.26, 'triangle', 0.07, 0.05);
    } else {
      this.playTone(190, 540, 0.16, 'sine', 0.08, 0);
    }
  }

  playExtremePrank(style: 'chaos' | 'sticky' | 'turbo' | 'fake'): void {
    if (style === 'sticky') {
      this.playTone(210, 115, 0.16, 'triangle', 0.1, 0);
    } else if (style === 'turbo') {
      this.playTone(340, 880, 0.15, 'sawtooth', 0.08, 0);
    } else if (style === 'fake') {
      this.playTone(540, 320, 0.12, 'triangle', 0.09, 0);
      this.playTone(320, 620, 0.12, 'sine', 0.08, 0.08);
    } else {
      this.playTone(380, 660, 0.12, 'triangle', 0.09, 0);
      this.playTone(620, 440, 0.12, 'sine', 0.07, 0.06);
    }
  }

  playPhantomVanish(reappear = false): void {
    if (reappear) {
      this.playTone(260, 580, 0.14, 'sine', 0.07, 0);
    } else {
      this.playTone(640, 180, 0.16, 'sine', 0.09, 0);
      this.playTone(320, 120, 0.12, 'triangle', 0.06, 0.03);
    }
  }

  playMimicSnap(): void {
    this.playTone(240, 95, 0.14, 'sawtooth', 0.12, 0);
    this.playTone(690, 320, 0.1, 'square', 0.08, 0.02);
  }

  playShadowStrike(): void {
    this.playTone(110, 48, 0.28, 'sawtooth', 0.14, 0);
    this.playTone(380, 140, 0.2, 'triangle', 0.09, 0.04);
  }

  playMorphWallShift(): void {
    this.playTone(145, 78, 0.18, 'triangle', 0.11, 0);
    this.playTone(290, 420, 0.11, 'sine', 0.05, 0.03);
  }

  playFakeExitAmbush(): void {
    this.playTone(523.25, 220, 0.22, 'sawtooth', 0.13, 0);
    this.playTone(185, 82, 0.28, 'square', 0.11, 0.08);
  }

  playCloneShatter(): void {
    this.playTone(980, 420, 0.12, 'sine', 0.08, 0);
    this.playTone(1320, 760, 0.09, 'triangle', 0.05, 0.03);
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

  playVictorySequence(style: VictoryAnimationStyle): void {
    // Cinematic burst + confetti shimmer + tailored fanfare per victory variation
    if (style === 'surprise_victory') {
      // Brief surprised "huh?" drop then celebratory launch
      this.playTone(392, 311, 0.1, 'triangle', 0.11, 0);
      this.playTone(523.25, 783.99, 0.16, 'triangle', 0.14, 0.13);
      this.playTone(1046.5, 1318.5, 0.34, 'sine', 0.13, 0.28);
    } else if (style === 'funny_troll') {
      const notes = [523.25, 659.25, 622.25, 783.99, 1046.5];
      notes.forEach((n, i) => {
        this.playTone(n, n * (i === 2 ? 0.96 : 1.02), 0.14, 'triangle', 0.12, i * 0.08);
      });
    } else if (style === 'royal_crimson') {
      // Regal crimson & gold fifths + noble chime flourish
      this.playTone(146.83, 146.83, 0.58, 'sawtooth', 0.08, 0);
      this.playTone(220.0, 220.0, 0.54, 'triangle', 0.11, 0.03);
      const royalNotes = [440, 587.33, 659.25, 880, 1174.66];
      royalNotes.forEach((n, i) => {
        this.playTone(n, n * 1.006, i === royalNotes.length - 1 ? 0.48 : 0.16, 'triangle', 0.13, 0.06 + i * 0.085);
      });
    } else if (style === 'perfect_celebration') {
      // Bright crystalline emerald/gold zero-death run fanfare
      const perfectNotes = [523.25, 659.25, 783.99, 987.77, 1318.51, 1567.98];
      perfectNotes.forEach((n, i) => {
        this.playTone(n, n * 1.015, i === perfectNotes.length - 1 ? 0.46 : 0.12, 'sine', 0.13, i * 0.06);
      });
      this.playTone(2093.0, 2093.0, 0.38, 'triangle', 0.08, 0.36);
    } else if (style === 'legendary_victory') {
      // Royal triumph chord swell + golden shimmer cascade
      this.playTone(130.81, 130.81, 0.65, 'triangle', 0.15, 0);
      const fanfare = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
      fanfare.forEach((n, i) => {
        this.playTone(n, n, i === fanfare.length - 1 ? 0.55 : 0.16, 'triangle', 0.14, 0.04 + i * 0.075);
      });
    } else {
      // Golden Celebration / Cinematic Light / Character Dance
      this.playTone(196, 392, 0.22, 'sine', 0.11, 0);
      const chord = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      chord.forEach((n, i) => {
        this.playTone(n, n * 1.01, i === chord.length - 1 ? 0.36 : 0.14, 'triangle', 0.13, i * 0.07);
      });
    }

    // Confetti pop & particle sparkle chimes
    this.playConfettiPop();
  }

  playConfettiPop(): void {
    this.playTone(280, 920, 0.08, 'sine', 0.11, 0.06);
    const sparkles = [1174.66, 1396.91, 1567.98, 1760, 2093];
    sparkles.forEach((hz, idx) => {
      this.playTone(hz, hz * 1.04, 0.09, 'sine', 0.045, 0.16 + idx * 0.055);
    });
  }

  playCharacterReaction(mood: VictoryCharacterReaction): void {
    if (mood === 'surprised') {
      this.playTone(440, 860, 0.12, 'sine', 0.085, 0);
      this.playTone(760, 620, 0.09, 'triangle', 0.06, 0.13);
    } else if (mood === 'mischievous') {
      this.playTone(493.88, 587.33, 0.08, 'triangle', 0.075, 0);
      this.playTone(739.99, 659.25, 0.11, 'sine', 0.07, 0.09);
    } else {
      this.playTone(587.33, 880, 0.1, 'triangle', 0.08, 0);
      this.playTone(880, 1046.5, 0.12, 'sine', 0.07, 0.09);
    }
  }

  playFakeVictoryGlitch(): void {
    this.playTone(523.25, 659.25, 0.14, 'triangle', 0.12, 0);
    this.playTone(659.25, 210, 0.35, 'sawtooth', 0.16, 0.2);
    this.playTone(110, 55, 0.45, 'sawtooth', 0.18, 0.45);
  }

  playFinalVictory(): void {
    const fanfare = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5, 1318.5];
    fanfare.forEach((n, idx) => {
      this.playTone(n, n, idx === fanfare.length - 1 ? 0.44 : 0.15, 'triangle', 0.14, idx * 0.095);
    });
    this.playConfettiPop();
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

  playIntroMusic(): void {
    this.startMusic('intro');
  }

  playMenuMusic(): void {
    this.startMusic('menu');
  }

  playGameplayMusic(): void {
    this.startMusic('gameplay');
  }

  playVictoryMusic(): void {
    this.startMusic('victory');
  }

  startMusic(mode: MusicTrackMode = 'gameplay'): void {
    this.desiredTrack = mode;
    if (!this.musicEnabled || this.musicVolume <= 0.01) return;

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
      this.musicMasterGain.gain.linearRampToValueAtTime(0.0001, now + 0.24);
      this.clearMusicLoop();
      this.musicStopTimeout = window.setTimeout(() => {
        this.musicStopTimeout = null;
        if (this.musicEnabled && this.desiredTrack === mode) {
          this.startMusic(mode);
        }
      }, 250);
      return;
    }

    if (this.musicInterval !== null && this.activeTrack === mode) {
      const now = ctx.currentTime;
      this.musicMasterGain.gain.cancelScheduledValues(now);
      this.musicMasterGain.gain.setValueAtTime(
        Math.max(0.0001, this.musicMasterGain.gain.value),
        now
      );
      this.musicMasterGain.gain.linearRampToValueAtTime(this.getTargetMusicGain(), now + 0.6);
      return;
    }

    this.activeTrack = mode;
    this.musicStep = 0;

    // Smooth cinematic fade-in on music master bus
    const now = ctx.currentTime;
    const targetGain = this.getTargetMusicGain();
    this.musicMasterGain.gain.cancelScheduledValues(now);
    this.musicMasterGain.gain.setValueAtTime(0.0001, now);
    this.musicMasterGain.gain.linearRampToValueAtTime(targetGain, now + (mode === 'menu' ? 1.4 : 0.7));

    if (mode === 'victory') {
      // Celebratory uplifting synth progression (Cadd9 -> G/B -> Am7 -> Fmaj7) with shimmer bell
      const victoryChords = [
        [130.81, 261.63, 329.63, 392.0, 587.33],
        [98.0, 246.94, 293.66, 392.0, 493.88],
        [110.0, 220.0, 261.63, 329.63, 392.0],
        [87.31, 174.61, 220.0, 261.63, 329.63],
      ];
      const celebArp = [523.25, 659.25, 783.99, 1046.5, 783.99, 659.25, 587.33, 783.99];
      const shimmerTop = [1567.98, 1318.51, 1174.66, 1318.51];

      const tickVictory = () => {
        if (!this.musicEnabled || !this.ctx || this.ctx.state !== 'running') return;
        const step = this.musicStep;
        const chordIdx = Math.floor(step / 8) % victoryChords.length;
        if (step % 8 === 0) {
          const chord = victoryChords[chordIdx];
          this.scheduleMusicNote(chord[0], 2.5, 'triangle', 0.062, 0.08, 420);
          this.scheduleMusicNote(chord[1], 2.4, 'sine', 0.034, 0.15, 720);
          this.scheduleMusicNote(chord[2], 2.3, 'triangle', 0.024, 0.2, 920);
          this.scheduleMusicNote(chord[3], 2.2, 'sine', 0.022, 0.24, 1100);
          this.scheduleMusicNote(chord[4], 1.8, 'sine', 0.014, 0.26, 1450);
        }
        const arpHz = celebArp[step % celebArp.length];
        if (step % 2 === 0) {
          this.scheduleMusicNote(arpHz, 0.42, 'sine', 0.024, 0.02, 1650);
        } else if (step % 4 === 3) {
          this.scheduleMusicNote(shimmerTop[chordIdx], 0.36, 'sine', 0.012, 0.015, 2200);
        }
        this.musicStep++;
      };
      tickVictory();
      this.musicInterval = window.setInterval(tickVictory, 300);
      return;
    }

    if (mode === 'intro') {
      // Dramatic cinematic buildup: deep sub drone + tense rhythmic pulse -> heroic logo chords -> warm mellow tail
      const introChords = [
        [73.42, 146.83, 220.0, 261.63, 349.23], // Dm9 mysterious open
        [58.27, 116.54, 174.61, 233.08, 349.23], // Bbmaj9 rising sprint
        [65.41, 130.81, 196.0, 246.94, 392.0], // Csus/maj heroic lift
        [73.42, 146.83, 220.0, 293.66, 440.0], // Dm power resolution
      ];
      const motifNotes = [440.0, 0, 523.25, 587.33, 659.25, 0, 587.33, 523.25];

      const tickIntro = () => {
        if (!this.musicEnabled || !this.ctx || this.ctx.state !== 'running') return;
        const step = this.musicStep;
        const chordIdx = Math.min(introChords.length - 1, Math.floor(step / 8));
        const chord = introChords[chordIdx];

        if (step % 8 === 0) {
          this.scheduleMusicNote(chord[0], 2.9, 'triangle', 0.065, 0.25, 260);
          this.scheduleMusicNote(chord[1], 2.7, 'sawtooth', 0.022, 0.35, 520);
          this.scheduleMusicNote(chord[2], 2.6, 'sine', 0.028, 0.4, 780);
          this.scheduleMusicNote(chord[3], 2.5, 'triangle', 0.02, 0.45, 960);
          this.scheduleMusicNote(chord[4], 2.2, 'sine', 0.015, 0.5, 1300);
        }

        // Subtle running momentum pulse during Scenes 2-4, gentle stillness during speech in Scenes 5-6
        if (step >= 3 && step < 20) {
          this.scheduleMusicNote(chord[0] * 2, 0.16, 'triangle', 0.036, 0.015, 420);
        }
        const m = motifNotes[step % motifNotes.length];
        if (m > 0 && step >= 4 && step < 22) {
          this.scheduleMusicNote(m, 0.36, 'sine', 0.02, 0.02, 1600);
        }
        this.musicStep++;
      };

      tickIntro();
      this.musicInterval = window.setInterval(tickIntro, 310);
      return;
    }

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

        if (step % 8 === 0) {
          const chord = menuChords[Math.floor(step / 8) % menuChords.length];
          this.scheduleMusicNote(chord[0], 3.8, 'triangle', 0.065, 0.75, 220);
          this.scheduleMusicNote(chord[1], 3.7, 'sawtooth', 0.022, 0.9, 440);
          this.scheduleMusicNote(chord[2], 3.6, 'sine', 0.026, 1.0, 650);
          this.scheduleMusicNote(chord[3], 3.5, 'triangle', 0.018, 1.1, 780);
          this.scheduleMusicNote(chord[4], 3.4, 'sine', 0.014, 1.2, 900);
        }

        if (step % 4 === 0) {
          const chord = menuChords[Math.floor(step / 8) % menuChords.length];
          this.scheduleMusicNote(chord[0] * 2, 0.42, 'sine', 0.032, 0.03, 380);
        }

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

  private gameplaySpeakHandler: ((text: string) => void) | null = null;
  private gameplayStopHandler: (() => void) | null = null;
  private gameplayActionHandler: ((action: 'running' | 'jumping' | 'falling') => void) | null = null;

  registerGameplayVoiceHandler(
    speakFn: (text: string) => void,
    stopFn: () => void,
    actionFn?: (action: 'running' | 'jumping' | 'falling') => void
  ): void {
    this.gameplaySpeakHandler = speakFn;
    this.gameplayStopHandler = stopFn;
    this.gameplayActionHandler = actionFn ?? null;
  }

  speakTroll(text: string): void {
    if (!this.voiceEnabled) return;
    this.gameplaySpeakHandler?.(text);
  }

  reactGameplayAction(action: 'running' | 'jumping' | 'falling'): void {
    if (!this.voiceEnabled) return;
    this.gameplayActionHandler?.(action);
  }

  speakVictoryTroll(
    _text: string,
    opts?: { enabled?: boolean; volume?: number; language?: VoiceLanguageMode }
  ): boolean {
    const enabled = opts?.enabled ?? this.voiceEnabled;
    const volume = Math.max(0, Math.min(1, opts?.volume ?? 0.85));
    if (!enabled || volume <= 0.01) return false;
    // Victory speech runs directly through BengaliSpeechGenerator -> BengaliVoiceManager
    // so Original Sweet Voice is preserved with zero OS/robotic TTS substitution.
    return false;
  }

  stopVoice(): void {
    this.setVoiceDucking(false);
    this.gameplayStopHandler?.();
  }
}

export const soundEngine = new SoundEngine();
