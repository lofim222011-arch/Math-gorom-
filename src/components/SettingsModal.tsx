import { useState } from 'react';
import {
  X,
  Music,
  Volume2,
  MessageSquare,
  Sparkles,
  Vibrate,
  Languages,
  RotateCcw,
} from 'lucide-react';
import { homeVoiceEngine } from '../game/homeVoiceEngine';
import { getPresetGraphics } from '../game/themes';
import type { GameSettings, GraphicsPreset, VoiceLanguageMode } from '../game/types';

interface SettingsModalProps {
  settings: GameSettings;
  onUpdateSettings: (next: GameSettings) => void;
  onResetProgress: () => void;
  onClose: () => void;
}

export function SettingsModal({
  settings,
  onUpdateSettings,
  onResetProgress,
  onClose,
}: SettingsModalProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetDone, setResetDone] = useState(false);

  const lang = homeVoiceEngine.resolveEffectiveLanguage(settings.voiceLanguage);
  const isEn = lang === 'en';

  const toggle = (
    key: keyof Pick<
      GameSettings,
      'musicEnabled' | 'sfxEnabled' | 'voiceEnabled' | 'hapticsEnabled'
    >
  ) => {
    onUpdateSettings({ ...settings, [key]: !settings[key] });
  };

  const applyPreset = (preset: GraphicsPreset) => {
    onUpdateSettings({
      ...settings,
      graphics: getPresetGraphics(preset),
    });
  };

  const handleLanguageChange = (langMode: VoiceLanguageMode) => {
    const nextSettings: GameSettings = { ...settings, voiceLanguage: langMode };
    onUpdateSettings(nextSettings);
    homeVoiceEngine.setConfig({
      enabled: nextSettings.voiceEnabled,
      language: langMode,
      volume: nextSettings.voiceVolume,
    });
  };

  const gPreset = settings.graphics.preset;

  return (
    <div className="fixed inset-0 z-50 bg-[#06060a]/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl glass-panel border border-white/15 p-5 sm:p-7 animate-liquid-enter max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-white/10">
          <h2 className="text-xl font-bold text-white">
            {isEn ? 'Settings' : 'সেটিংস'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'বন্ধ কর'}
            className="h-11 w-11 rounded-xl glass-subcard hover:bg-white/10 border border-white/10 text-zinc-300 hover:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Strictly the 7 Clean Settings */}
        <div className="mt-5 flex flex-col gap-3">
          {/* 1. Music ON/OFF */}
          <div className="flex items-center justify-between gap-4 min-h-[52px] px-4 py-2.5 rounded-xl glass-subcard border border-white/10">
            <span className="flex items-center gap-2.5 text-sm font-semibold text-zinc-100">
              <Music className="w-4 h-4 text-[#a855f7] shrink-0" />
              <span>{isEn ? 'Music' : 'মিউজিক'}</span>
            </span>
            <button
              type="button"
              onClick={() => toggle('musicEnabled')}
              className={`min-h-[38px] min-w-[76px] px-4 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                settings.musicEnabled
                  ? 'bg-[#22ff88]/20 text-[#22ff88] border border-[#22ff88]/45'
                  : 'bg-black/45 text-zinc-400 border border-white/10'
              }`}
            >
              {settings.musicEnabled ? (isEn ? 'ON' : 'চালু') : isEn ? 'OFF' : 'বন্ধ'}
            </button>
          </div>

          {/* 2. Sound Effects ON/OFF */}
          <div className="flex items-center justify-between gap-4 min-h-[52px] px-4 py-2.5 rounded-xl glass-subcard border border-white/10">
            <span className="flex items-center gap-2.5 text-sm font-semibold text-zinc-100">
              <Volume2 className="w-4 h-4 text-[#ff2e4c] shrink-0" />
              <span>{isEn ? 'Sound Effects' : 'সাউন্ড এফেক্ট'}</span>
            </span>
            <button
              type="button"
              onClick={() => toggle('sfxEnabled')}
              className={`min-h-[38px] min-w-[76px] px-4 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                settings.sfxEnabled
                  ? 'bg-[#22ff88]/20 text-[#22ff88] border border-[#22ff88]/45'
                  : 'bg-black/45 text-zinc-400 border border-white/10'
              }`}
            >
              {settings.sfxEnabled ? (isEn ? 'ON' : 'চালু') : isEn ? 'OFF' : 'বন্ধ'}
            </button>
          </div>

          {/* 3. Voice ON/OFF */}
          <div className="flex items-center justify-between gap-4 min-h-[52px] px-4 py-2.5 rounded-xl glass-subcard border border-white/10">
            <span className="flex items-center gap-2.5 text-sm font-semibold text-zinc-100">
              <MessageSquare className="w-4 h-4 text-[#22ff88] shrink-0" />
              <span>{isEn ? 'Character Voice' : 'ক্যারেক্টার ভয়েস'}</span>
            </span>
            <button
              type="button"
              onClick={() => toggle('voiceEnabled')}
              className={`min-h-[38px] min-w-[76px] px-4 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                settings.voiceEnabled
                  ? 'bg-[#22ff88]/20 text-[#22ff88] border border-[#22ff88]/45'
                  : 'bg-black/45 text-zinc-400 border border-white/10'
              }`}
            >
              {settings.voiceEnabled ? (isEn ? 'ON' : 'চালু') : isEn ? 'OFF' : 'বন্ধ'}
            </button>
          </div>

          {/* 4. Graphics Quality */}
          <div className="flex flex-col gap-2.5 px-4 py-3 rounded-xl glass-subcard border border-white/10">
            <span className="flex items-center gap-2.5 text-sm font-semibold text-zinc-100">
              <Sparkles className="w-4 h-4 text-[#facc15] shrink-0" />
              <span>{isEn ? 'Graphics Quality' : 'গ্রাফিক্স কোয়ালিটি'}</span>
            </span>
            <div className="grid grid-cols-4 gap-1.5 p-1 rounded-xl bg-black/45 border border-white/10">
              {(
                [
                  { id: 'low', bn: 'লো', en: 'Low' },
                  { id: 'medium', bn: 'মিডিয়াম', en: 'Medium' },
                  { id: 'high', bn: 'হাই', en: 'High' },
                  { id: 'ultra', bn: 'আল্ট্রা', en: 'Ultra' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyPreset(p.id)}
                  className={`min-h-[38px] py-1.5 px-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    gPreset === p.id
                      ? 'bg-[#ff2e4c] text-white shadow'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {isEn ? p.en : p.bn}
                </button>
              ))}
            </div>
          </div>

          {/* 5. Vibration ON/OFF */}
          <div className="flex items-center justify-between gap-4 min-h-[52px] px-4 py-2.5 rounded-xl glass-subcard border border-white/10">
            <span className="flex items-center gap-2.5 text-sm font-semibold text-zinc-100">
              <Vibrate className="w-4 h-4 text-[#38bdf8] shrink-0" />
              <span>{isEn ? 'Vibration' : 'ভাইব্রেশন'}</span>
            </span>
            <button
              type="button"
              onClick={() => toggle('hapticsEnabled')}
              className={`min-h-[38px] min-w-[76px] px-4 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                settings.hapticsEnabled
                  ? 'bg-[#22ff88]/20 text-[#22ff88] border border-[#22ff88]/45'
                  : 'bg-black/45 text-zinc-400 border border-white/10'
              }`}
            >
              {settings.hapticsEnabled ? (isEn ? 'ON' : 'চালু') : isEn ? 'OFF' : 'বন্ধ'}
            </button>
          </div>

          {/* 6. Language */}
          <div className="flex flex-col gap-2.5 px-4 py-3 rounded-xl glass-subcard border border-white/10">
            <span className="flex items-center gap-2.5 text-sm font-semibold text-zinc-100">
              <Languages className="w-4 h-4 text-[#22ff88] shrink-0" />
              <span>{isEn ? 'Language' : 'ভাষা (Language)'}</span>
            </span>
            <div className="grid grid-cols-3 gap-2 p-1 rounded-xl bg-black/45 border border-white/10">
              {(
                [
                  { id: 'bn', bn: 'বাংলা', en: 'Bangla' },
                  { id: 'en', bn: 'English', en: 'English' },
                  { id: 'auto', bn: 'অটো', en: 'Auto' },
                ] as const
              ).map((langOpt) => (
                <button
                  key={langOpt.id}
                  type="button"
                  onClick={() => handleLanguageChange(langOpt.id)}
                  className={`min-h-[38px] py-1.5 px-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    settings.voiceLanguage === langOpt.id
                      ? 'bg-[#22ff88] text-black shadow'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {isEn ? langOpt.en : langOpt.bn}
                </button>
              ))}
            </div>
          </div>

          {/* 7. Reset Progress */}
          <div className="mt-1 pt-3 border-t border-white/10 flex flex-col gap-2">
            {!confirmReset ? (
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmReset(true);
                    setResetDone(false);
                  }}
                  className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#ff2e4c]/15 hover:bg-[#ff2e4c]/28 border border-[#ff2e4c]/45 text-xs font-bold text-[#ff8fa3] hover:text-white cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-4 h-4 shrink-0" />
                  <span>{isEn ? 'Reset Progress' : 'অগ্রগতি রিসেট কর'}</span>
                </button>
                {resetDone && (
                  <span className="text-xs font-semibold text-[#22ff88]">
                    {isEn ? 'Progress reset complete.' : 'সব অগ্রগতি রিসেট হয়েছে!'}
                  </span>
                )}
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#ff2e4c]/12 border border-[#ff2e4c]/45">
                <span className="text-xs font-medium text-zinc-200">
                  {isEn ? 'Reset all unlocked levels & stats?' : 'নিশ্চিত? সব লেভেল ও রেকর্ড রিসেট হবে!'}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      onResetProgress();
                      setConfirmReset(false);
                      setResetDone(true);
                    }}
                    className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#ff2e4c] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    {isEn ? 'Reset' : 'হ্যাঁ, রিসেট'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-black/45 text-zinc-300 text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    {isEn ? 'Cancel' : 'না'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
