import { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, RotateCcw, Settings as SettingsIcon, Volume2, VolumeX } from 'lucide-react';
import { AboutModal } from './components/AboutModal';
import { AIDebugPanel } from './components/AIDebugPanel';
import { LandscapeGuard } from './components/LandscapeGuard';
import { LevelSelectModal } from './components/LevelSelectModal';
import { NameEntryModal } from './components/NameEntryModal';
import {
  DeathTrollOverlay,
  FakeVictoryOverlay,
  FinalVictoryModal,
} from './components/OutcomeModals';
import { PauseModal } from './components/PauseModal';
import { OfflineIndicator } from './components/PWAInstallButton';
import { RecordsModal } from './components/RecordsModal';
import { SettingsModal } from './components/SettingsModal';
import { TitleScreen } from './components/TitleScreen';
import { CinematicLogoIntro } from './components/CinematicLogoIntro';
import { TouchControls } from './components/TouchControls';
import { VictoryOverlay } from './components/VictoryOverlay';
import { soundEngine } from './game/audio';
import { devilBrain } from './game/devilBrain';
import { devilEvolution } from './game/devilEvolution';
import { GameEngine, type VictoryEnginePayload } from './game/engine';
import { homeVoiceEngine } from './game/homeVoiceEngine';
import { getLevel } from './game/levels';
import { VIEWPORT_HEIGHT, VIEWPORT_WIDTH } from './game/renderer';
import { detectRecommendedGraphics, getDifficultyTier, WORLD_THEMES } from './game/themes';
import { victoryTrollAI } from './game/victoryTrollBrain';
import type {
  AIDebugSnapshot,
  DeathEventPayload,
  GameScreen,
  GameSettings,
  HudSnapshot,
  PlayerProgress,
  VictoryClearPayload,
} from './game/types';

const STORAGE_NAME_KEY = 'matha_gorom_player_name';
const STORAGE_PROGRESS_KEY = 'matha_gorom_progress';
const STORAGE_SETTINGS_KEY = 'matha_gorom_settings';
const STORAGE_INTRO_SEEN_KEY = 'matha_gorom_logo_intro_seen_v1';

const DEFAULT_PROGRESS: PlayerProgress = {
  unlockedLevel: 1,
  completedLevels: [],
  bestDeathsPerLevel: {},
  bestTimePerLevel: {},
  totalDeaths: 0,
  totalTrollsTriggered: 0,
  bestRunDeaths: null,
  unlockedChallenges: [],
};

function getInitialSettings(): GameSettings {
  const recommendedGraphics = detectRecommendedGraphics();
  const base: GameSettings = {
    sfxEnabled: true,
    sfxVolume: 0.85,
    musicEnabled: true,
    musicVolume: 0.85,
    voiceEnabled: true,
    voiceLanguage: 'bn',
    voiceVolume: 0.85,
    screenShake: true,
    touchControls: 'auto',
    controlOpacity: 0.85,
    hapticsEnabled: true,
    graphics: recommendedGraphics,
  };
  try {
    const raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    let voiceLanguage = parsed.voiceLanguage ?? 'bn';
    const migratedKey = 'matha_gorom_bn_default_v1';
    if (!localStorage.getItem(migratedKey)) {
      if (voiceLanguage === 'auto') {
        voiceLanguage = 'bn';
      }
      localStorage.setItem(migratedKey, '1');
    }
    return {
      ...base,
      ...parsed,
      voiceLanguage,
      graphics: {
        ...recommendedGraphics,
        ...(parsed.graphics || {}),
      },
    };
  } catch {
    return base;
  }
}

function loadStoredProgress(): PlayerProgress {
  try {
    const raw = localStorage.getItem(STORAGE_PROGRESS_KEY);
    if (!raw) return DEFAULT_PROGRESS;
    return { ...DEFAULT_PROGRESS, ...JSON.parse(raw) } as PlayerProgress;
  } catch {
    return DEFAULT_PROGRESS;
  }
}

export default function App() {
  const [screen, setScreen] = useState<GameScreen>('TITLE_MENU');
  const [returnScreen, setReturnScreen] = useState<GameScreen>('TITLE_MENU');
  const [returningToHome, setReturningToHome] = useState(false);
  const [playerName, setPlayerName] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_NAME_KEY) || '';
    } catch {
      return '';
    }
  });
  const [progress, setProgress] = useState<PlayerProgress>(loadStoredProgress);
  const [settings, setSettings] = useState<GameSettings>(getInitialSettings);
  const [showCinematicIntro, setShowCinematicIntro] = useState<boolean>(() => {
    try {
      const seen = localStorage.getItem(STORAGE_INTRO_SEEN_KEY) === '1';
      return !seen || Boolean(getInitialSettings().alwaysPlayLogoIntro);
    } catch {
      return false;
    }
  });
  const [suppressTitleGreeting, setSuppressTitleGreeting] = useState(false);

  const [currentLevelId, setCurrentLevelId] = useState<number>(1);
  const [runDeaths, setRunDeaths] = useState<number>(0);
  const [deathOverlay, setDeathOverlay] = useState<DeathEventPayload | null>(null);
  const [levelClearData, setLevelClearData] = useState<VictoryClearPayload | null>(null);
  const victoryLockRef = useRef(false);

  const firstLevel = getLevel(1);
  const firstTier = getDifficultyTier(1);
  const [hud, setHud] = useState<HudSnapshot>({
    levelId: 1,
    levelTitle: firstLevel.title,
    levelSubtitle: firstLevel.subtitle,
    worldNameBn: WORLD_THEMES.abandoned_castle.nameBn,
    difficultyNameBn: firstTier.nameBn,
    difficultyColor: firstTier.color,
    personalityLabel: firstLevel.personality ?? 'প্রতারক',
    deathsThisLevel: 0,
    totalDeaths: progress.totalDeaths,
    totalTrolls: progress.totalTrollsTriggered,
    controlsReversed: false,
    reverseTimeLeft: 0,
    gravityInverted: false,
    checkpointActive: false,
    activeTaunt: null,
    envEventLabel: null,
    isPhase2: false,
    progressPct: 0,
    secretsFound: 0,
  });

  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [isPortrait, setIsPortrait] = useState(false);
  const [showAIDebug, setShowAIDebug] = useState<boolean>(() => {
    try {
      return new URLSearchParams(window.location.search).get('dev') === '1';
    } catch {
      return false;
    }
  });
  const [aiDebugSnapshot, setAiDebugSnapshot] = useState<AIDebugSnapshot | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const progressRef = useRef(progress);
  progressRef.current = progress;
  const hudRef = useRef(hud);
  hudRef.current = hud;
  const runDeathsRef = useRef(runDeaths);
  runDeathsRef.current = runDeaths;

  useEffect(() => {
    const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    setIsTouchDevice(hasTouch);

    const checkOrientation = () => {
      setIsPortrait(window.innerHeight > window.innerWidth);
    };
    checkOrientation();
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);
    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
    };
  }, []);

  const requestLandscapeFullscreen = useCallback(async () => {
    try {
      const docEl = document.documentElement;
      if (!document.fullscreenElement && typeof docEl.requestFullscreen === 'function') {
        await docEl.requestFullscreen().catch(() => {});
      }
      const orient = window.screen.orientation as
        | { lock?: (mode: string) => Promise<void> }
        | undefined;
      if (orient && typeof orient.lock === 'function') {
        await orient.lock('landscape').catch(() => {});
      }
    } catch {
      // Orientation lock or fullscreen unsupported on this browser
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PROGRESS_KEY, JSON.stringify(progress));
    } catch {
      // ignore
    }
  }, [progress]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
    soundEngine.setPreferences(
      settings.sfxEnabled,
      settings.musicEnabled,
      settings.voiceEnabled,
      settings.sfxVolume ?? 0.85,
      settings.musicVolume ?? 0.85
    );
    homeVoiceEngine.setConfig({
      enabled: settings.voiceEnabled,
      language: settings.voiceLanguage,
      volume: settings.voiceVolume,
    });

    if (screen !== 'TITLE_MENU' && screen !== 'SETTINGS') {
      homeVoiceEngine.deactivate();
    }

    const isMenuContext =
      screen === 'TITLE_MENU' ||
      screen === 'NAME_ENTRY' ||
      screen === 'WELCOME_ANIM' ||
      ((screen === 'LEVEL_SELECT' || screen === 'RECORDS' || screen === 'SETTINGS' || screen === 'ABOUT') &&
        returnScreen === 'TITLE_MENU');

    if (!settings.musicEnabled || (isTouchDevice && isPortrait)) {
      soundEngine.stopMusic();
    } else if (showCinematicIntro && screen === 'TITLE_MENU') {
      soundEngine.playIntroMusic();
    } else if (screen === 'FINAL_VICTORY' || (screen === 'PLAYING' && levelClearData !== null)) {
      homeVoiceEngine.deactivate();
      soundEngine.playVictoryMusic();
    } else if (screen === 'PLAYING') {
      homeVoiceEngine.deactivate();
      soundEngine.playGameplayMusic();
    } else if (isMenuContext) {
      soundEngine.playMenuMusic();
    } else {
      soundEngine.stopMusic();
    }
  }, [settings, screen, returnScreen, levelClearData, isTouchDevice, isPortrait, showCinematicIntro]);

  const handleEngineDeath = useCallback((payload: DeathEventPayload) => {
    setDeathOverlay(payload);
    setRunDeaths((prev) => prev + 1);
    setProgress((prev) => {
      const nextTrolls = prev.totalTrollsTriggered + (payload.isNewTroll ? 1 : 0);
      const challenges = new Set(prev.unlockedChallenges ?? []);
      if (nextTrolls >= 50) challenges.add('৫০+ ফাঁদ শিকারি');
      if (payload.secretsFound > 0) challenges.add('গোপন পথ আবিষ্কারক');
      return {
        ...prev,
        totalDeaths: prev.totalDeaths + 1,
        totalTrollsTriggered: nextTrolls,
        unlockedChallenges: Array.from(challenges),
      };
    });
  }, []);

  const handleEngineLevelComplete = useCallback((payload: VictoryEnginePayload) => {
    if (victoryLockRef.current) return;
    victoryLockRef.current = true;

    const {
      levelId,
      roastMessage,
      timeTakenSec,
      deathsThisLevel,
      secretsFound,
      trapTypesEncountered,
      victoryStyle,
      reactionMood,
    } = payload;

    const prevRecord = progressRef.current;
    const prevBestDeaths = prevRecord.bestDeathsPerLevel[levelId];
    const nextBestDeaths =
      prevBestDeaths === undefined ? deathsThisLevel : Math.min(prevBestDeaths, deathsThisLevel);
    const prevBestTime = prevRecord.bestTimePerLevel?.[levelId] ?? null;
    const isNewBestTime = prevBestTime === null || timeTakenSec < prevBestTime;
    const nextBestTime =
      prevBestTime === null ? timeTakenSec : Math.min(prevBestTime, timeTakenSec);

    setProgress((prev) => {
      const completed = prev.completedLevels.includes(levelId)
        ? prev.completedLevels
        : [...prev.completedLevels, levelId];
      const challenges = new Set(prev.unlockedChallenges ?? []);
      if (levelId >= 10) challenges.add('শুরুয়াতি ট্রল জয়ী');
      if (levelId >= 21) challenges.add('অনন্ত যাত্রী');
      if (levelId >= 31) challenges.add('এক্সট্রিম যোদ্ধা');
      if (levelId >= 61) challenges.add('নাইটমেয়ার বিজয়ী');
      if (levelId >= 101) challenges.add('ডেভিল সারভাইভার');
      if (secretsFound > 0) challenges.add('গোপন পথ আবিষ্কারক');
      if (deathsThisLevel === 0) challenges.add('শূন্য মৃত্যু জাদুকর');
      return {
        ...prev,
        unlockedLevel: Math.max(prev.unlockedLevel, levelId + 1),
        completedLevels: completed,
        bestDeathsPerLevel: { ...prev.bestDeathsPerLevel, [levelId]: nextBestDeaths },
        bestTimePerLevel: { ...(prev.bestTimePerLevel ?? {}), [levelId]: nextBestTime },
        unlockedChallenges: Array.from(challenges),
      };
    });

    setLevelClearData({
      levelId,
      levelTitle: hudRef.current.levelTitle,
      worldNameBn: hudRef.current.worldNameBn,
      difficultyNameBn: hudRef.current.difficultyNameBn,
      roast: roastMessage,
      timeTakenSec,
      deathsThisLevel,
      attemptsCount: deathsThisLevel + 1,
      secretsFound,
      trapTypesEncountered,
      victoryStyle,
      reactionMood,
      isNewBestTime,
      previousBestTimeSec: prevBestTime,
      bestDeaths: nextBestDeaths,
      isZeroDeath: deathsThisLevel === 0,
    });
  }, []);

  const handleFakeVictoryTrigger = useCallback(() => {
    setScreen('FAKE_VICTORY');
  }, []);

  const handleFinalVictory = useCallback(() => {
    if (victoryLockRef.current) return;
    victoryLockRef.current = true;
    const deathsHere = hudRef.current.deathsThisLevel;
    const totalRun = runDeathsRef.current;
    setProgress((prev) => {
      const prevBest = prev.bestDeathsPerLevel[20];
      const nextBest = prevBest === undefined ? deathsHere : Math.min(prevBest, deathsHere);
      const completed = prev.completedLevels.includes(20)
        ? prev.completedLevels
        : [...prev.completedLevels, 20];
      const nextRunBest =
        prev.bestRunDeaths === null ? totalRun : Math.min(prev.bestRunDeaths, totalRun);
      const challenges = new Set(prev.unlockedChallenges ?? []);
      challenges.add('ফাইনাল বস ধ্বংসকারী');
      return {
        ...prev,
        unlockedLevel: Math.max(prev.unlockedLevel, 21),
        completedLevels: completed,
        bestDeathsPerLevel: { ...prev.bestDeathsPerLevel, 20: nextBest },
        bestRunDeaths: nextRunBest,
        unlockedChallenges: Array.from(challenges),
      };
    });
    setScreen('FINAL_VICTORY');
  }, []);

  const showPlayfield =
    screen === 'PLAYING' ||
    screen === 'PAUSED' ||
    screen === 'FAKE_VICTORY' ||
    screen === 'FINAL_VICTORY' ||
    (screen === 'LEVEL_SELECT' && returnScreen === 'PAUSED') ||
    (screen === 'SETTINGS' && (returnScreen === 'PAUSED' || returnScreen === 'PLAYING'));

  useEffect(() => {
    if (!showPlayfield || !canvasRef.current) return;
    if (engineRef.current) return;

    const engine = new GameEngine(canvasRef.current, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onPlayerDeath: handleEngineDeath,
      onLevelComplete: handleEngineLevelComplete,
      onFakeVictoryTrigger: handleFakeVictoryTrigger,
      onFinalVictory: handleFinalVictory,
    });
    engine.setPlayerInfo(
      playerName || 'বীর',
      progressRef.current.totalDeaths,
      progressRef.current.totalTrollsTriggered,
      settings.screenShake,
      settings.graphics
    );
    engine.loadLevel(currentLevelId - 1);
    engine.setPaused(screen !== 'PLAYING');
    engine.start();
    engineRef.current = engine;

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showPlayfield]);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const blockedByPortrait = isTouchDevice && isPortrait;
    const isActuallyPlaying =
      screen === 'PLAYING' && deathOverlay === null && levelClearData === null && !blockedByPortrait;
    engine.setPaused(!isActuallyPlaying);
    engine.setPlayerInfo(
      playerName || 'বীর',
      progress.totalDeaths,
      progress.totalTrollsTriggered,
      settings.screenShake,
      settings.graphics
    );

    if (isActuallyPlaying && settings.musicEnabled) {
      soundEngine.playGameplayMusic();
    } else if (screen === 'FINAL_VICTORY' || (screen === 'PLAYING' && levelClearData !== null)) {
      if (settings.musicEnabled) {
        soundEngine.playVictoryMusic();
      }
    } else if (screen !== 'PLAYING' && screen !== 'TITLE_MENU' && returnScreen !== 'TITLE_MENU') {
      soundEngine.stopMusic();
    } else if (blockedByPortrait) {
      soundEngine.stopMusic();
    }
  }, [
    screen,
    returnScreen,
    deathOverlay,
    levelClearData,
    isTouchDevice,
    isPortrait,
    playerName,
    progress.totalDeaths,
    progress.totalTrollsTriggered,
    settings.screenShake,
    settings.musicEnabled,
    settings.graphics,
  ]);

  const startLevel = useCallback(
    (lvlId: number) => {
      if (isTouchDevice) {
        void requestLandscapeFullscreen();
      }
      victoryTrollAI.dispose();
      soundEngine.stopVoice();
      victoryLockRef.current = false;
      setDeathOverlay(null);
      setLevelClearData(null);
      setCurrentLevelId(lvlId);
      setScreen('PLAYING');
      if (engineRef.current) {
        engineRef.current.loadLevel(lvlId - 1);
        engineRef.current.setPaused(false);
      }
    },
    [isTouchDevice, requestLandscapeFullscreen]
  );

  const handleStartFromTitle = useCallback(() => {
    soundEngine.unlock();
    if (isTouchDevice) {
      void requestLandscapeFullscreen();
    }
    if (!playerName.trim()) {
      setScreen('NAME_ENTRY');
    } else {
      setScreen('WELCOME_ANIM');
    }
  }, [playerName, isTouchDevice, requestLandscapeFullscreen]);

  const handleSubmitName = useCallback((name: string) => {
    setPlayerName(name);
    try {
      localStorage.setItem(STORAGE_NAME_KEY, name);
    } catch {
      // ignore
    }
    setScreen('WELCOME_ANIM');
  }, []);

  const handleWelcomeDone = useCallback(() => {
    setRunDeaths(0);
    startLevel(Math.max(1, progressRef.current.unlockedLevel));
  }, [startLevel]);

  const handleRespawn = useCallback(() => {
    setDeathOverlay(null);
    engineRef.current?.respawnAtCheckpoint();
  }, []);

  const handleFullRestart = useCallback(() => {
    victoryTrollAI.dispose();
    soundEngine.stopVoice();
    victoryLockRef.current = false;
    setDeathOverlay(null);
    setLevelClearData(null);
    engineRef.current?.restartLevelFull();
    engineRef.current?.setPaused(false);
    setScreen('PLAYING');
  }, []);

  const handleNextLevel = useCallback(() => {
    if (!levelClearData) return;
    startLevel(levelClearData.levelId + 1);
  }, [levelClearData, startLevel]);

  const handleVictoryHome = useCallback(() => {
    victoryTrollAI.dispose();
    soundEngine.stopVoice();
    victoryLockRef.current = false;
    setLevelClearData(null);
    setReturningToHome(true);
    setScreen('TITLE_MENU');
  }, []);

  const handleStartPhase2 = useCallback(() => {
    victoryLockRef.current = false;
    setScreen('PLAYING');
    engineRef.current?.enterBossPhase2();
    engineRef.current?.setPaused(false);
  }, []);

  useEffect(() => {
    if (!showAIDebug) return;
    const poll = () => {
      if (engineRef.current) {
        setAiDebugSnapshot(engineRef.current.getAIDebugSnapshot());
      } else {
        setAiDebugSnapshot({
          ...devilBrain.getDebugSnapshot(),
          evolution: devilEvolution.getDebugSummary(),
        });
      }
    };
    poll();
    const timer = window.setInterval(poll, 300);
    return () => window.clearInterval(timer);
  }, [showAIDebug, screen]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F9' || (e.ctrlKey && e.shiftKey && (e.key === 'D' || e.key === 'd'))) {
        e.preventDefault();
        setShowAIDebug((prev) => !prev);
        return;
      }
      if (screen === 'PLAYING' && !deathOverlay && !levelClearData) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setScreen('PAUSED');
        } else if (e.key === 'r' || e.key === 'R') {
          e.preventDefault();
          handleFullRestart();
        }
      } else if (screen === 'PAUSED' && e.key === 'Escape') {
        e.preventDefault();
        setScreen('PLAYING');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, deathOverlay, levelClearData, handleFullRestart]);

  const showTouch =
    screen === 'PLAYING' &&
    !deathOverlay &&
    !levelClearData &&
    !(isTouchDevice && isPortrait) &&
    (settings.touchControls === 'on' || (settings.touchControls === 'auto' && isTouchDevice));

  return (
    <main className="relative w-screen h-[100dvh] bg-[#06060a] text-zinc-100 overflow-hidden select-none">
      {/* Cinematic Running Character Logo Intro (First Launch or Settings Replay) */}
      {screen === 'TITLE_MENU' && showCinematicIntro && (
        <CinematicLogoIntro
          playerName={playerName}
          playerStats={{
            unlockedLevel: progress.unlockedLevel,
            totalDeaths: progress.totalDeaths,
            completedCount: progress.completedLevels.length,
          }}
          sfxEnabled={settings.sfxEnabled}
          musicEnabled={settings.musicEnabled}
          voiceEnabled={settings.voiceEnabled}
          voiceLanguage={settings.voiceLanguage}
          voiceVolume={settings.voiceVolume}
          screenShake={settings.screenShake}
          graphics={settings.graphics}
          onComplete={(deliveredVoice) => {
            try {
              localStorage.setItem(STORAGE_INTRO_SEEN_KEY, '1');
            } catch {
              // ignore
            }
            setReturningToHome(true);
            setSuppressTitleGreeting(deliveredVoice);
            setShowCinematicIntro(false);
          }}
        />
      )}

      {/* Title Screen */}
      {screen === 'TITLE_MENU' && !showCinematicIntro && (
        <TitleScreen
          playerName={playerName}
          playerStats={{
            unlockedLevel: progress.unlockedLevel,
            totalDeaths: progress.totalDeaths,
            completedCount: progress.completedLevels.length,
          }}
          sfxEnabled={settings.sfxEnabled}
          musicEnabled={settings.musicEnabled}
          voiceEnabled={settings.voiceEnabled}
          voiceLanguage={settings.voiceLanguage}
          voiceVolume={settings.voiceVolume}
          returningFromGame={returningToHome}
          suppressInitialGreeting={suppressTitleGreeting}
          onStart={handleStartFromTitle}
          onOpenLevelSelect={() => {
            setReturningToHome(true);
            setReturnScreen('TITLE_MENU');
            setScreen('LEVEL_SELECT');
          }}
          onOpenRecords={() => {
            setReturningToHome(true);
            setReturnScreen('TITLE_MENU');
            setScreen('RECORDS');
          }}
          onOpenSettings={() => {
            setReturningToHome(true);
            setReturnScreen('TITLE_MENU');
            setScreen('SETTINGS');
          }}
          onOpenAbout={() => {
            setReturningToHome(true);
            setReturnScreen('TITLE_MENU');
            setScreen('ABOUT');
          }}
          onToggleSfx={() => {
            soundEngine.unlock();
            setSettings((prev) => ({
              ...prev,
              sfxEnabled: !prev.sfxEnabled,
            }));
          }}
          onToggleMusic={() => {
            soundEngine.unlock();
            setSettings((prev) => {
              const nextMusic = !prev.musicEnabled;
              if (nextMusic) {
                soundEngine.setPreferences(prev.sfxEnabled, true, prev.voiceEnabled);
                soundEngine.playMenuMusic();
              } else {
                soundEngine.stopMusic();
              }
              return {
                ...prev,
                musicEnabled: nextMusic,
              };
            });
          }}
        />
      )}

      {/* Name Entry & Welcome Animation */}
      {(screen === 'NAME_ENTRY' || screen === 'WELCOME_ANIM') && (
        <NameEntryModal
          initialName={playerName}
          mode={screen === 'WELCOME_ANIM' ? 'welcome' : 'entry'}
          onSubmitName={handleSubmitName}
          onWelcomeDone={handleWelcomeDone}
          onBack={() => {
            setReturningToHome(true);
            setScreen('TITLE_MENU');
          }}
        />
      )}

      {/* Isolated 2.5D Canvas Viewport adapted for 16:9, 18:9 & 20:9 landscape safe margins */}
      {showPlayfield && (
        <div
          style={{
            paddingLeft: 'max(4px, env(safe-area-inset-left))',
            paddingRight: 'max(4px, env(safe-area-inset-right))',
            paddingTop: 'max(4px, env(safe-area-inset-top))',
            paddingBottom: 'max(4px, env(safe-area-inset-bottom))',
          }}
          className="relative w-full h-full flex items-center justify-center bg-[#040408]"
        >
          <div className="relative w-[min(100%,calc((100dvh-12px)*16/9))] h-[min(100%,calc((100vw-12px)*9/16))] aspect-video flex items-center justify-center rounded-xl overflow-hidden border border-white/10 shadow-[0_0_70px_rgba(0,0,0,0.95)]">
            <canvas
              ref={canvasRef}
              width={VIEWPORT_WIDTH}
              height={VIEWPORT_HEIGHT}
              className="w-full h-full block bg-[#06060a]"
            />

            {/* Low-Occlusion HUD (no backdrop-filter over active gameplay canvas) */}
            <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-2 p-2.5 sm:p-3.5">
              {/* Top-left: Level number, Difficulty Tier, Progress & Death counter */}
              <div className="flex flex-col gap-0.5 bg-[#090912]/82 px-2.5 sm:px-3 py-1.5 rounded-lg border border-white/10">
                <div className="flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-mono-tabular">
                  <span className="font-bold text-white">
                    লেভেল {hud.levelId}{hud.isPhase2 ? ' ★' : ''}
                  </span>
                  <span
                    className="hidden sm:inline font-bold text-[10px] px-1.5 py-0.5 rounded bg-black/50"
                    style={{ color: hud.difficultyColor }}
                  >
                    {hud.difficultyNameBn}
                  </span>
                  <span className="text-zinc-600" aria-hidden="true">·</span>
                  <span className="text-zinc-300">
                    মৃত্যু: <strong className="text-[#ff2e4c]">{hud.totalDeaths}</strong>
                  </span>
                  <span className="hidden sm:inline text-zinc-600" aria-hidden="true">·</span>
                  <span className="hidden sm:inline text-[#22ff88]">
                    {hud.progressPct}%
                  </span>
                </div>
                <p className="text-[11px] sm:text-sm font-bold text-zinc-100 leading-tight truncate max-w-[205px] sm:max-w-sm">
                  {hud.levelTitle} <span className="text-[11px] font-normal text-[#a855f7]">· {hud.worldNameBn}</span>
                </p>
              </div>

              {/* Center Dynamic Taunt / Env Event / Status */}
              <div className="hidden sm:flex flex-col items-center gap-1">
                {hud.controlsReversed && (
                  <div className="px-3.5 py-1 rounded-lg bg-[#9d4edd]/95 text-white text-xs font-bold font-mono-tabular shadow-lg">
                    উল্টো কন্ট্রোল · {hud.reverseTimeLeft.toFixed(1)}s
                  </div>
                )}
                {hud.envEventLabel && (
                  <div className="px-3.5 py-1 rounded-lg bg-[#0c2638]/92 border border-[#38bdf8]/55 text-[#7dd3fc] text-xs font-bold shadow-lg">
                    {hud.envEventLabel}
                  </div>
                )}
                {hud.activeTaunt && (
                  <div className="px-4 py-1.5 rounded-lg bg-[#14101c]/92 border border-[#ff2e4c]/55 text-[#ff8599] text-xs font-semibold shadow-lg">
                    {hud.activeTaunt}
                  </div>
                )}
              </div>

              {/* Top-right: Traps counter (desktop) + Pause, Settings & Quick Controls */}
              <div className="flex items-center gap-1.5 sm:gap-2">
                <div className="hidden lg:flex items-center gap-2 bg-[#090912]/82 px-3 py-2 rounded-lg border border-white/10 text-xs font-mono-tabular">
                  <span className="text-[#22ff88] font-semibold truncate max-w-[90px]">
                    {playerName || 'বীর'}
                  </span>
                  <span className="text-zinc-600" aria-hidden="true">·</span>
                  <span className="text-zinc-300">
                    ফাঁদ: <strong className="text-[#a855f7]">{hud.totalTrolls}</strong>
                  </span>
                </div>

                <div className="pointer-events-auto flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="রিস্টার্ট"
                    onClick={handleFullRestart}
                    className="h-9 w-9 sm:h-10 sm:w-10 rounded-lg bg-[#0d0d16]/85 hover:bg-[#1b1b2b] border border-white/10 text-zinc-200 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={settings.sfxEnabled ? 'শব্দ বন্ধ' : 'শব্দ চালু'}
                    onClick={() =>
                      setSettings((prev) => ({
                        ...prev,
                        sfxEnabled: !prev.sfxEnabled,
                        musicEnabled: !prev.sfxEnabled,
                      }))
                    }
                    className="hidden sm:flex h-9 w-9 sm:h-10 sm:w-10 rounded-lg bg-[#0d0d16]/85 hover:bg-[#1b1b2b] border border-white/10 text-zinc-200 items-center justify-center transition-colors cursor-pointer"
                  >
                    {settings.sfxEnabled ? (
                      <Volume2 className="w-4 h-4" />
                    ) : (
                      <VolumeX className="w-4 h-4 text-zinc-500" />
                    )}
                  </button>
                  <button
                    type="button"
                    aria-label="সেটিংস"
                    onClick={() => {
                      setReturnScreen('PLAYING');
                      setScreen('SETTINGS');
                    }}
                    className="h-9 w-9 sm:h-10 sm:w-10 rounded-lg bg-[#0d0d16]/85 hover:bg-[#1b1b2b] border border-white/10 text-zinc-200 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <SettingsIcon className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="বিরতি"
                    onClick={() => setScreen('PAUSED')}
                    className="h-9 w-9 sm:h-10 sm:w-10 rounded-lg bg-[#0d0d16]/85 hover:bg-[#1b1b2b] border border-white/10 text-zinc-200 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <Pause className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Mobile status banner if reversed */}
            {(hud.controlsReversed || hud.activeTaunt) && (
              <div className="pointer-events-none sm:hidden absolute top-14 inset-x-0 flex justify-center px-3 z-10">
                <div className="px-3 py-1 rounded-lg bg-[#14101c]/92 border border-[#a855f7]/60 text-white text-xs font-bold">
                  {hud.controlsReversed
                    ? `উল্টো কন্ট্রোল (${hud.reverseTimeLeft.toFixed(1)}s)`
                    : hud.activeTaunt}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Landscape Mobile Touch Controls (Joystick + Jump Button) */}
      {showTouch && (
        <TouchControls
          opacity={settings.controlOpacity}
          hapticsEnabled={settings.hapticsEnabled}
          onAxisChange={(axisX) => engineRef.current?.setTouchAxis(axisX)}
          onJumpChange={(pressed) => engineRef.current?.setTouchInput('jump', pressed)}
        />
      )}

      {/* Death Troll Overlay */}
      {screen === 'PLAYING' && deathOverlay && (
        <DeathTrollOverlay
          death={deathOverlay}
          deathsThisLevel={hud.deathsThisLevel}
          onRespawn={handleRespawn}
        />
      )}

      {/* Ultra Premium Victory & Unlimited AI Troll Overlay */}
      {screen === 'PLAYING' && levelClearData && (
        <VictoryOverlay
          data={levelClearData}
          playerName={playerName || 'বীর'}
          totalDeaths={progress.totalDeaths}
          worldNameBn={hud.worldNameBn}
          difficultyNameBn={hud.difficultyNameBn}
          graphics={settings.graphics}
          voiceEnabled={settings.voiceEnabled}
          voiceVolume={settings.voiceVolume}
          voiceLanguage={settings.voiceLanguage}
          onReplay={handleFullRestart}
          onNextLevel={handleNextLevel}
          onHome={handleVictoryHome}
        />
      )}

      {/* Pause Menu */}
      {screen === 'PAUSED' && (
        <PauseModal
          levelId={hud.levelId}
          levelTitle={hud.levelTitle}
          worldNameBn={hud.worldNameBn}
          playerName={playerName || 'বীর'}
          onResume={() => setScreen('PLAYING')}
          onRestart={handleFullRestart}
          onLevelSelect={() => {
            setReturnScreen('PAUSED');
            setScreen('LEVEL_SELECT');
          }}
          onSettings={() => {
            setReturnScreen('PAUSED');
            setScreen('SETTINGS');
          }}
          onMainMenu={() => {
            setReturningToHome(true);
            setScreen('TITLE_MENU');
          }}
        />
      )}

      {/* Level Select */}
      {screen === 'LEVEL_SELECT' && (
        <LevelSelectModal
          playerName={playerName || 'বীর'}
          progress={progress}
          currentLevelId={currentLevelId}
          onSelectLevel={(lvlId) => {
            if (!playerName.trim()) {
              setPlayerName('বীর');
            }
            startLevel(lvlId);
          }}
          onClose={() => setScreen(returnScreen)}
        />
      )}

      {/* Records */}
      {screen === 'RECORDS' && (
        <RecordsModal
          playerName={playerName || 'বীর'}
          progress={progress}
          onClose={() => setScreen(returnScreen)}
        />
      )}

      {/* About */}
      {screen === 'ABOUT' && <AboutModal onClose={() => setScreen(returnScreen)} />}

      {/* Settings */}
      {screen === 'SETTINGS' && (
        <SettingsModal
          playerName={playerName || 'বীর'}
          settings={settings}
          onUpdateSettings={setSettings}
          onChangeName={(newName) => {
            setPlayerName(newName);
            try {
              localStorage.setItem(STORAGE_NAME_KEY, newName);
            } catch {
              // ignore
            }
          }}
          onResetProgress={() => {
            devilBrain.resetProfile();
            devilEvolution.reset();
            setProgress(DEFAULT_PROGRESS);
            setCurrentLevelId(1);
            setRunDeaths(0);
          }}
          onReplayLogoIntro={() => {
            soundEngine.unlock();
            setSuppressTitleGreeting(false);
            setScreen('TITLE_MENU');
            setShowCinematicIntro(true);
          }}
          onClose={() => setScreen(returnScreen)}
        />
      )}

      {/* Fake Victory Twist (Level 20) */}
      {screen === 'FAKE_VICTORY' && <FakeVictoryOverlay onStartPhase2={handleStartPhase2} />}

      {/* True Personalized Final Victory + Infinite Mode Gateway */}
      {screen === 'FINAL_VICTORY' && (
        <FinalVictoryModal
          playerName={playerName || 'বীর'}
          progress={progress}
          runDeaths={runDeaths}
          onContinueInfinite={() => startLevel(21)}
          onPlayAgain={() => {
            setRunDeaths(0);
            startLevel(1);
          }}
          onLevelSelect={() => {
            setReturnScreen('FINAL_VICTORY');
            setScreen('LEVEL_SELECT');
          }}
          onMainMenu={() => {
            setReturningToHome(true);
            setScreen('TITLE_MENU');
          }}
        />
      )}

      {/* Landscape Orientation Enforcer for Mobile Touch Devices */}
      {isTouchDevice && isPortrait && (
        <LandscapeGuard onRequestLandscapeFullscreen={requestLandscapeFullscreen} />
      )}

      {/* Offline Status Indicator */}
      <OfflineIndicator />

      {/* Hidden Developer-Only AI Intelligence & Debug Panel (?dev=1 or F9 / Ctrl+Shift+D) */}
      {showAIDebug && (
        <AIDebugPanel
          snapshot={aiDebugSnapshot}
          onResetMemory={() => {
            devilBrain.resetProfile();
            devilEvolution.reset();
            setAiDebugSnapshot({
              ...devilBrain.getDebugSnapshot(),
              evolution: devilEvolution.getDebugSummary(),
            });
          }}
          onClose={() => setShowAIDebug(false)}
        />
      )}
    </main>
  );
}
