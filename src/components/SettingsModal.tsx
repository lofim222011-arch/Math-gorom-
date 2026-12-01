import { useState } from 'react';
import { X, Sparkles } from 'lucide-react';
import { detectRecommendedGraphics, getPresetGraphics } from '../game/themes';
import type {
  DetailLevel,
  GameSettings,
  GraphicsPreset,
  GraphicsSettings,
  ShadowQuality,
  TouchControlMode,
} from '../game/types';

interface SettingsModalProps {
  playerName: string;
  settings: GameSettings;
  onUpdateSettings: (next: GameSettings) => void;
  onChangeName: (newName: string) => void;
  onResetProgress: () => void;
  onClose: () => void;
}

export function SettingsModal({
  playerName,
  settings,
  onUpdateSettings,
  onChangeName,
  onResetProgress,
  onClose,
}: SettingsModalProps) {
  const [editingName, setEditingName] = useState(playerName);
  const [confirmReset, setConfirmReset] = useState(false);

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

          {/* Audio & Shake Toggles */}
          <div className="flex flex-col gap-2.5">
            <span className="text-xs font-bold text-zinc-300">অডিও ও ফিডব্যাক</span>
            {[
              { key: 'sfxEnabled' as const, label: 'সাউন্ড এফেক্ট (SFX)' },
              { key: 'musicEnabled' as const, label: 'সাসপেন্স ব্যাকগ্রাউন্ড মিউজিক' },
              { key: 'voiceEnabled' as const, label: 'বাংলা ট্রল ভয়েস (সাপোর্টেড ব্রাউজারে)' },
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
