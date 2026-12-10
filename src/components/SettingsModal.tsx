import { useEffect, useState } from 'react';
import {
  X,
  Sparkles,
  Volume2,
  Languages,
  Play,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  ExternalLink,
  Film,
} from 'lucide-react';
import { homeVoiceEngine, type VoiceCapabilityStatus } from '../game/homeVoiceEngine';
import { detectRecommendedGraphics, getPresetGraphics } from '../game/themes';
import type {
  DetailLevel,
  GameSettings,
  GraphicsPreset,
  GraphicsSettings,
  ShadowQuality,
  TouchControlMode,
  VoiceLanguageMode,
} from '../game/types';

interface SettingsModalProps {
  playerName: string;
  settings: GameSettings;
  onUpdateSettings: (next: GameSettings) => void;
  onChangeName: (newName: string) => void;
  onResetProgress: () => void;
  onReplayLogoIntro?: () => void;
  onClose: () => void;
}

export function SettingsModal({
  playerName,
  settings,
  onUpdateSettings,
  onChangeName,
  onResetProgress,
  onReplayLogoIntro,
  onClose,
}: SettingsModalProps) {
  const [editingName, setEditingName] = useState(playerName);
  const [confirmReset, setConfirmReset] = useState(false);
  const [testPreview, setTestPreview] = useState<string | null>(null);
  const [voiceStatus, setVoiceStatus] = useState<VoiceCapabilityStatus>(() =>
    homeVoiceEngine.getStatus()
  );

  useEffect(() => {
    setVoiceStatus(homeVoiceEngine.refreshDeviceVoices());
    const unsub = homeVoiceEngine.subscribeStatus((snap) => {
      setVoiceStatus(snap);
    });
    return () => {
      unsub();
      if (!homeVoiceEngine.isHomeActive()) {
        homeVoiceEngine.stopSpeech();
      }
    };
  }, []);

  const toggle = (
    key: keyof Pick<
      GameSettings,
      'sfxEnabled' | 'musicEnabled' | 'voiceEnabled' | 'screenShake' | 'hapticsEnabled'
    >
  ) => {
    onUpdateSettings({ ...settings, [key]: !settings[key] });
  };

  const updateGraphics = (patch: Partial<GraphicsSettings>) => {
    onUpdateSettings({
      ...settings,
      graphics: { ...settings.graphics, ...patch },
    });
  };

  const applyPreset = (preset: GraphicsPreset) => {
    onUpdateSettings({
      ...settings,
      graphics: getPresetGraphics(preset),
    });
  };

  const setTouchMode = (mode: TouchControlMode) => {
    onUpdateSettings({ ...settings, touchControls: mode });
  };

  const handleLanguageChange = (langMode: VoiceLanguageMode) => {
    const nextSettings = { ...settings, voiceLanguage: langMode };
    onUpdateSettings(nextSettings);
    homeVoiceEngine.setConfig({
      enabled: nextSettings.voiceEnabled,
      language: langMode,
      volume: nextSettings.voiceVolume,
    });
    if (nextSettings.voiceEnabled) {
      const res = homeVoiceEngine.testVoice(langMode);
      if (res) {
        setTestPreview(res.text);
      }
    }
  };

  const handleTestVoice = (specificLineId?: string) => {
    homeVoiceEngine.setConfig({
      enabled: true,
      language: settings.voiceLanguage,
      volume: settings.voiceVolume,
    });
    if (!settings.voiceEnabled) {
      onUpdateSettings({ ...settings, voiceEnabled: true });
    }
    const res = homeVoiceEngine.testVoice(settings.voiceLanguage, specificLineId);
    if (res) {
      setTestPreview(res.text);
    }
  };

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = editingName.trim();
    if (cleaned) {
      onChangeName(cleaned.slice(0, 20));
    }
  };

  const g = settings.graphics;

  return (
    <div className="fixed inset-0 z-50 bg-[#06060a]/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-xl rounded-2xl glass-panel border border-white/15 p-6 sm:p-7 animate-liquid-enter max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-4 border-b border-white/10">
          <h2 className="text-xl font-bold text-white">সেটিংস ও গ্রাফিক্স</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ কর"
            className="h-10 w-10 rounded-xl glass-subcard hover:bg-white/10 border border-white/10 text-zinc-300 hover:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-5 flex flex-col gap-6">
          {/* Graphics Quality Section */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-zinc-300">গ্রাফিক্স কোয়ালিটি প্রিসেট</span>
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({
                    ...settings,
                    graphics: detectRecommendedGraphics(),
                  })
                }
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#22ff88] hover:underline cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>অটো অপটিমাইজ</span>
              </button>
            </div>

            <div className="grid grid-cols-4 gap-1.5 p-1 rounded-xl bg-black/45 border border-white/10">
              {(
                [
                  { id: 'low', label: 'লো' },
                  { id: 'medium', label: 'মিডিয়াম' },
                  { id: 'high', label: 'হাই' },
                  { id: 'ultra', label: 'আল্ট্রা' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyPreset(p.id)}
                  className={`py-2 px-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    g.preset === p.id
                      ? 'bg-[#ff2e4c] text-white shadow'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            {/* Granular Graphics Options */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {/* Particle Quality */}
              <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl glass-subcard border border-white/10">
                <span className="text-xs font-medium text-zinc-200">পার্টিকেল</span>
                <div className="flex gap-1">
                  {(['low', 'medium', 'high'] as DetailLevel[]).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => updateGraphics({ particleQuality: lvl })}
                      className={`px-2 py-1 rounded text-[11px] font-bold cursor-pointer ${
                        g.particleQuality === lvl
                          ? 'bg-[#a855f7] text-white'
                          : 'bg-black/40 text-zinc-400 hover:text-white'
                      }`}
                    >
                      {lvl === 'low' ? 'লো' : lvl === 'medium' ? 'মিড' : 'হাই'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Shadow Quality */}
              <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl glass-subcard border border-white/10">
                <span className="text-xs font-medium text-zinc-200">শ্যাডো</span>
                <div className="flex gap-1">
                  {(['off', 'soft', 'full'] as ShadowQuality[]).map((sq) => (
                    <button
                      key={sq}
                      type="button"
                      onClick={() => updateGraphics({ shadowQuality: sq })}
                      className={`px-2 py-1 rounded text-[11px] font-bold cursor-pointer ${
                        g.shadowQuality === sq
                          ? 'bg-[#a855f7] text-white'
                          : 'bg-black/40 text-zinc-400 hover:text-white'
                      }`}
                    >
                      {sq === 'off' ? 'বন্ধ' : sq === 'soft' ? 'সফট' : 'ফুল'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Background Detail */}
              <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl glass-subcard border border-white/10">
                <span className="text-xs font-medium text-zinc-200">ব্যাকগ্রাউন্ড</span>
                <div className="flex gap-1">
                  {(['low', 'medium', 'high'] as DetailLevel[]).map((bd) => (
                    <button
                      key={bd}
                      type="button"
                      onClick={() => updateGraphics({ backgroundDetail: bd })}
                      className={`px-2 py-1 rounded text-[11px] font-bold cursor-pointer ${
                        g.backgroundDetail === bd
                          ? 'bg-[#a855f7] text-white'
                          : 'bg-black/40 text-zinc-400 hover:text-white'
                      }`}
                    >
                      {bd === 'low' ? 'কম' : bd === 'medium' ? 'মাঝারি' : 'বেশি'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Bloom Toggle */}
              <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl glass-subcard border border-white/10">
                <span className="text-xs font-medium text-zinc-200">ব্লুম ও গ্লো</span>
                <button
                  type="button"
                  onClick={() => updateGraphics({ bloom: !g.bloom })}
                  className={`px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                    g.bloom
                      ? 'bg-[#22ff88]/20 text-[#22ff88] border border-[#22ff88]/40'
                      : 'bg-black/40 text-zinc-400 border border-white/10'
                  }`}
                >
                  {g.bloom ? 'চালু' : 'বন্ধ'}
                </button>
              </div>

              {/* Motion Effects Toggle */}
              <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl glass-subcard border border-white/10">
                <span className="text-xs font-medium text-zinc-200">মোশন ট্রেইল ও গ্লিচ</span>
                <button
                  type="button"
                  onClick={() => updateGraphics({ motionEffects: !g.motionEffects })}
                  className={`px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                    g.motionEffects
                      ? 'bg-[#22ff88]/20 text-[#22ff88] border border-[#22ff88]/40'
                      : 'bg-black/40 text-zinc-400 border border-white/10'
                  }`}
                >
                  {g.motionEffects ? 'চালু' : 'বন্ধ'}
                </button>
              </div>

              {/* Performance Mode Toggle */}
              <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl glass-subcard border border-white/10">
                <span className="text-xs font-medium text-zinc-200">পারফরম্যান্স মোড (Android)</span>
                <button
                  type="button"
                  onClick={() => updateGraphics({ performanceMode: !g.performanceMode })}
                  className={`px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                    g.performanceMode
                      ? 'bg-[#22ff88]/20 text-[#22ff88] border border-[#22ff88]/40'
                      : 'bg-black/40 text-zinc-400 border border-white/10'
                  }`}
                >
                  {g.performanceMode ? 'চালু' : 'বন্ধ'}
                </button>
              </div>
            </div>
          </div>

          {/* Bilingual Character Voice & Language Section */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-300">
                <Languages className="w-3.5 h-3.5 text-[#22ff88]" />
                <span>ভয়েস ও ভাষা (Voice & Language)</span>
              </span>
              <span className="text-[11px] font-medium text-zinc-400">
                {homeVoiceEngine.resolveEffectiveLanguage(settings.voiceLanguage) === 'bn'
                  ? 'বাংলা সক্রিয়'
                  : 'English Active'}
              </span>
            </div>

            {/* Language Selector */}
            <div className="grid grid-cols-3 gap-2 p-1 rounded-xl bg-black/45 border border-white/10">
              {(
                [
                  { id: 'bn', label: 'বাংলা (Bangla)' },
                  { id: 'en', label: 'English' },
                  { id: 'auto', label: 'অটো (Auto)' },
                ] as const
              ).map((langOpt) => (
                <button
                  key={langOpt.id}
                  type="button"
                  onClick={() => handleLanguageChange(langOpt.id)}
                  className={`py-2 px-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    settings.voiceLanguage === langOpt.id
                      ? 'bg-[#22ff88] text-black font-bold shadow'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {langOpt.label}
                </button>
              ))}
            </div>

            {/* Voice Enable + Volume + Test Voice */}
            <div className="flex flex-col gap-2.5 px-3 py-3 rounded-xl glass-subcard border border-white/10">
              <div className="flex items-center justify-between gap-4">
                <span className="text-sm font-medium text-zinc-200">
                  ক্যারেক্টার ভয়েস (হোম স্ক্রিন)
                </span>
                <button
                  type="button"
                  onClick={() => toggle('voiceEnabled')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    settings.voiceEnabled
                      ? 'bg-[#22ff88]/20 text-[#22ff88] border border-[#22ff88]/40'
                      : 'bg-black/40 text-zinc-400 border border-white/10'
                  }`}
                >
                  {settings.voiceEnabled ? 'চালু' : 'বন্ধ'}
                </button>
              </div>

              <div className="flex items-center justify-between gap-4 pt-1">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-300">
                  <Volume2 className="w-3.5 h-3.5 text-[#a855f7]" />
                  <span>ভয়েস ভলিউম</span>
                </span>
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={settings.voiceVolume}
                    onChange={(e) => {
                      const nextVol = Number(e.target.value);
                      onUpdateSettings({
                        ...settings,
                        voiceVolume: nextVol,
                      });
                    }}
                    className="w-28 accent-[#22ff88] cursor-pointer"
                  />
                  <span className="font-mono-tabular text-xs font-bold text-[#22ff88] w-10 text-right">
                    {Math.round(settings.voiceVolume * 100)}%
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <p className="text-[11px] text-zinc-300 truncate">
                  {testPreview || 'চরিত্রের কণ্ঠস্বর ও উচ্চারণ পরীক্ষা করুন'}
                </p>
                <button
                  type="button"
                  onClick={() => handleTestVoice()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#a855f7]/25 hover:bg-[#a855f7]/40 border border-[#a855f7]/50 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>ভয়েস টেস্ট</span>
                </button>
              </div>

              {/* Exact required test sample buttons */}
              <div className="flex flex-wrap gap-1.5 pt-1">
                {(homeVoiceEngine.resolveEffectiveLanguage(settings.voiceLanguage) === 'bn'
                  ? [
                      { id: 'test_ready', label: 'কী খবর তোর?' },
                      { id: 'test_danger', label: 'বল, শুনছি!' },
                      { id: 'test_back', label: 'আবার চলে এলি?' },
                    ]
                  : [
                      { id: 'test_ready', label: "What's up?" },
                      { id: 'test_danger', label: 'Listening!' },
                    ]
                ).map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => handleTestVoice(sample.id)}
                    className="px-2.5 py-1 rounded-md bg-black/45 hover:bg-white/10 border border-white/10 text-[11px] font-medium text-zinc-300 hover:text-white cursor-pointer"
                  >
                    ▶ {sample.label}
                  </button>
                ))}
              </div>

              {/* Voice Verification & Android/Device TTS Capability Status */}
              <div className="mt-1 pt-2.5 border-t border-white/10 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    {homeVoiceEngine.resolveEffectiveLanguage(settings.voiceLanguage) === 'bn' ? (
                      voiceStatus.bnPlaybackVerified ? (
                        <span className="inline-flex items-center gap-1 text-[#22ff88]">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>AI বাংলা পুরুষ ভয়েস যাচাইকৃত (bn-BD অডিও সক্রিয়)</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-amber-300">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>
                            {voiceStatus.bundledBnReady
                              ? 'AI বাংলা পুরুষ ভয়েস প্রস্তুত — ভয়েস টেস্ট চাপুন'
                              : 'বাংলা ভয়েস এখনো যাচাই হয়নি — টেস্ট চাপুন'}
                          </span>
                        </span>
                      )
                    ) : voiceStatus.enPlaybackVerified ? (
                      <span className="inline-flex items-center gap-1 text-[#22ff88]">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>English voice verified</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-amber-300">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>Press Voice Test to verify English audio</span>
                      </span>
                    )}
                  </span>

                  <button
                    type="button"
                    onClick={() => setVoiceStatus(homeVoiceEngine.refreshDeviceVoices())}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-black/40 hover:bg-white/10 border border-white/10 text-[10px] text-zinc-300 cursor-pointer shrink-0"
                    title="ডিভাইস TTS পুনরায় চেক কর"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>TTS চেক</span>
                  </button>
                </div>

                {!voiceStatus.deviceTtsBnInstalled && (
                  <div className="rounded-lg bg-amber-500/10 border border-amber-400/25 px-2.5 py-2 flex flex-col gap-1.5">
                    <p className="text-[11px] leading-relaxed text-amber-200/90">
                      সিস্টেম TTS-এ বাংলা প্যাক না থাকলেও গেমের AI বাংলা (bn-BD) পুরুষ ভয়েস প্লে হবে। অফলাইন ব্যাকআপ হিসেবে Google বাংলা TTS ইনস্টল রাখতে পারেন:
                    </p>
                    <a
                      href="https://play.google.com/store/apps/details?id=com.google.android.tts"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 self-start text-[11px] font-bold text-[#22ff88] hover:underline"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>Google Speech & বাংলা ভয়েস ইনস্টল করুন</span>
                    </a>
                  </div>
                )}

                {voiceStatus.deviceTtsBnInstalled && voiceStatus.deviceBnVoiceName && (
                  <p className="text-[10px] text-zinc-400">
                    সিস্টেম বাংলা ইঞ্জিন: {voiceStatus.deviceBnVoiceName}
                  </p>
                )}

                {voiceStatus.lastError && (
                  <p className="text-[11px] text-[#ff4d6d] font-medium">
                    {voiceStatus.lastError}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Audio & Shake Toggles + Separate SFX & Music Volume Controls */}
          <div className="flex flex-col gap-2.5">
            <span className="text-xs font-bold text-zinc-300">অডিও, ভলিউম ও ফিডব্যাক</span>
            {[
              { key: 'sfxEnabled' as const, label: 'সাউন্ড এফেক্ট (SFX)' },
              { key: 'musicEnabled' as const, label: 'সিনেমাটিক ও ব্যাকগ্রাউন্ড মিউজিক' },
              { key: 'screenShake' as const, label: 'সিনেমাটিক স্ক্রিন শেক' },
              { key: 'hapticsEnabled' as const, label: 'হ্যাপটিক ভাইব্রেশন (মোবাইল)' },
            ].map((item) => {
              const active = settings[item.key];
              return (
                <div
                  key={item.key}
                  className="flex items-center justify-between gap-4 py-2 px-3 rounded-xl glass-subcard border border-white/10"
                >
                  <span className="text-sm font-medium text-zinc-200">{item.label}</span>
                  <button
                    type="button"
                    onClick={() => toggle(item.key)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#22ff88]/20 text-[#22ff88] border border-[#22ff88]/40'
                        : 'bg-black/40 text-zinc-400 border border-white/10'
                    }`}
                  >
                    {active ? 'চালু' : 'বন্ধ'}
                  </button>
                </div>
              );
            })}

            {/* Separate SFX Volume */}
            <div className="flex items-center justify-between gap-4 px-3 py-2.5 rounded-xl glass-subcard border border-white/10">
              <span className="text-xs font-medium text-zinc-200">সাউন্ড এফেক্ট ভলিউম (SFX)</span>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.sfxVolume}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      sfxVolume: Number(e.target.value),
                    })
                  }
                  className="w-28 accent-[#ff2e4c] cursor-pointer"
                />
                <span className="font-mono-tabular text-xs font-bold text-[#ff8fa3] w-10 text-right">
                  {Math.round(settings.sfxVolume * 100)}%
                </span>
              </div>
            </div>

            {/* Separate Music Volume */}
            <div className="flex items-center justify-between gap-4 px-3 py-2.5 rounded-xl glass-subcard border border-white/10">
              <span className="text-xs font-medium text-zinc-200">মিউজিক ভলিউম (Music)</span>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.musicVolume}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      musicVolume: Number(e.target.value),
                    })
                  }
                  className="w-28 accent-[#22ff88] cursor-pointer"
                />
                <span className="font-mono-tabular text-xs font-bold text-[#22ff88] w-10 text-right">
                  {Math.round(settings.musicVolume * 100)}%
                </span>
              </div>
            </div>
          </div>

          {/* Touch Controls Mode & Opacity */}
          <div className="flex flex-col gap-3">
            <span className="text-xs font-bold text-zinc-300">টাচ কন্ট্রোল (জয়স্টিক ও জাম্প)</span>
            <div className="grid grid-cols-3 gap-2 p-1 rounded-xl bg-black/45 border border-white/10">
              {(
                [
                  { id: 'auto', label: 'অটো' },
                  { id: 'on', label: 'সবসময় চালু' },
                  { id: 'off', label: 'বন্ধ' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTouchMode(opt.id)}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    settings.touchControls === opt.id
                      ? 'bg-[#a855f7] text-white'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between gap-4 px-3 py-2.5 rounded-xl glass-subcard border border-white/10">
              <span className="text-xs font-medium text-zinc-200">কন্ট্রোল অপাসিটি</span>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={0.35}
                  max={1}
                  step={0.05}
                  value={settings.controlOpacity}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      controlOpacity: Number(e.target.value),
                    })
                  }
                  className="w-28 accent-[#a855f7] cursor-pointer"
                />
                <span className="font-mono-tabular text-xs font-bold text-[#22ff88] w-10 text-right">
                  {Math.round(settings.controlOpacity * 100)}%
                </span>
              </div>
            </div>
          </div>

          {/* Cinematic Running Logo Intro Controls */}
          <div className="flex flex-col gap-2.5">
            <span className="text-xs font-bold text-zinc-300">সিনেমাটিক লোগো ইন্ট্রো (৩ডি রান ইন্ট্রো)</span>
            <div className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5 rounded-xl glass-subcard border border-white/10">
              <div className="flex flex-col gap-0.5">
                <span className="text-sm font-medium text-zinc-200">মাথা গরম ইন্ট্রো অ্যানিমেশন</span>
                <span className="text-[11px] text-zinc-400">
                  দৌড়ে আসা, স্লাইড স্টপ, লোগো রিভিল ও ভয়েস ইন্ট্রো আবার দেখুন
                </span>
              </div>
              {onReplayLogoIntro && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onReplayLogoIntro();
                  }}
                  className="min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#ff2e4c]/20 hover:bg-[#ff2e4c]/35 border border-[#ff2e4c]/55 text-[#fda4af] hover:text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Film className="w-3.5 h-3.5" />
                  <span>ইন্ট্রো আবার দেখুন</span>
                </button>
              )}
            </div>

            <div className="flex items-center justify-between gap-4 py-2 px-3 rounded-xl glass-subcard border border-white/10">
              <span className="text-sm font-medium text-zinc-200">প্রতিবার গেম চালুর সময় দেখাও</span>
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({
                    ...settings,
                    alwaysPlayLogoIntro: !settings.alwaysPlayLogoIntro,
                  })
                }
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  settings.alwaysPlayLogoIntro
                    ? 'bg-[#22ff88]/20 text-[#22ff88] border border-[#22ff88]/40'
                    : 'bg-black/40 text-zinc-400 border border-white/10'
                }`}
              >
                {settings.alwaysPlayLogoIntro ? 'চালু' : 'শুধু প্রথমবার'}
              </button>
            </div>
          </div>

          {/* Change Player Name */}
          <form onSubmit={handleSaveName} className="flex flex-col gap-2">
            <label className="text-xs font-bold text-zinc-300">খেলোয়াড়ের নাম</label>
            <div className="flex gap-2">
              <input
                type="text"
                maxLength={20}
                value={editingName}
                onChange={(e) => setEditingName(e.target.value)}
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-black/45 border border-white/15 focus:border-[#a855f7] focus:outline-none text-sm text-white"
              />
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl glass-subcard hover:bg-white/10 border border-white/15 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                সেভ কর
              </button>
            </div>
          </form>

          {/* Reset Progress */}
          <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-3">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="text-xs font-semibold text-[#ff2e4c] hover:underline cursor-pointer"
              >
                সব অগ্রগতি রিসেট কর
              </button>
            ) : (
              <div className="flex items-center gap-2 w-full justify-between">
                <span className="text-xs text-zinc-300">নিশ্চিত? সব লেভেল লক হবে!</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onResetProgress();
                      setConfirmReset(false);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#ff2e4c] text-white text-xs font-bold cursor-pointer"
                  >
                    হ্যাঁ, রিসেট
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="px-3 py-1.5 rounded-lg bg-black/40 text-zinc-300 text-xs font-semibold cursor-pointer"
                  >
                    না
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
