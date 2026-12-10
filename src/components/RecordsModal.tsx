import { Trophy, Skull, Zap, CheckCircle2, X, Sparkles } from 'lucide-react';
import { getLevelSummary } from '../game/levels';
import { getDifficultyTier } from '../game/themes';
import type { PlayerProgress } from '../game/types';

interface RecordsModalProps {
  playerName: string;
  progress: PlayerProgress;
  onClose: () => void;
}

export function RecordsModal({ playerName, progress, onClose }: RecordsModalProps) {
  const displayName = playerName.trim() || 'বীর';
  const highestTier = getDifficultyTier(progress.unlockedLevel);

  const visibleCount = Math.min(200, Math.max(20, progress.unlockedLevel));
  const levelItems = Array.from({ length: visibleCount }, (_, idx) => getLevelSummary(idx + 1));

  return (
    <div className="fixed inset-0 z-50 bg-[#06060a]/85 backdrop-blur-md flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl glass-panel border border-white/15 animate-liquid-enter overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-5 border-b border-white/10">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-white">
              আমার রেকর্ড — <span className="text-[#22ff88]">{displayName}</span>
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400 mt-1">
              সর্বোচ্চ স্তর: <strong style={{ color: highestTier.color }}>{highestTier.nameBn}</strong> · লেভেল {progress.unlockedLevel}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ কর"
            className="h-10 w-10 rounded-xl glass-subcard hover:bg-white/10 border border-white/10 text-zinc-300 hover:text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto flex flex-col gap-5">
          {/* Top 4 Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl glass-subcard p-3.5 border border-white/10">
              <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#22ff88]" />
                <span>সম্পন্ন লেভেল</span>
              </div>
              <p className="text-2xl font-bold font-mono-tabular text-white mt-1.5">
                {progress.completedLevels.length}
              </p>
            </div>

            <div className="rounded-xl glass-subcard p-3.5 border border-white/10">
              <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                <Skull className="w-3.5 h-3.5 text-[#ff2e4c]" />
                <span>মোট মৃত্যু</span>
              </div>
              <p className="text-2xl font-bold font-mono-tabular text-[#ff2e4c] mt-1.5">
                {progress.totalDeaths}
              </p>
            </div>

            <div className="rounded-xl glass-subcard p-3.5 border border-white/10">
              <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                <Zap className="w-3.5 h-3.5 text-[#a855f7]" />
                <span>ফাঁদ ট্রিগার</span>
              </div>
              <p className="text-2xl font-bold font-mono-tabular text-[#a855f7] mt-1.5">
                {progress.totalTrollsTriggered}
              </p>
            </div>

            <div className="rounded-xl glass-subcard p-3.5 border border-white/10">
              <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                <Trophy className="w-3.5 h-3.5 text-[#facc15]" />
                <span>সেরা ২০-বস রান</span>
              </div>
              <p className="text-2xl font-bold font-mono-tabular text-[#22ff88] mt-1.5">
                {progress.bestRunDeaths !== null ? `${progress.bestRunDeaths}` : '—'}
              </p>
            </div>
          </div>

          {/* Unlocked Special Challenges */}
          {progress.unlockedChallenges && progress.unlockedChallenges.length > 0 && (
            <div>
              <h3 className="text-sm font-bold text-zinc-200 mb-2 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#facc15]" />
                <span>অর্জিত বিশেষ চ্যালেঞ্জ</span>
              </h3>
              <div className="flex flex-wrap gap-2">
                {progress.unlockedChallenges.map((ch) => (
                  <span
                    key={ch}
                    className="px-3 py-1.5 rounded-lg glass-subcard border border-[#facc15]/35 text-xs font-semibold text-[#fde68a]"
                  >
                    {ch}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Per-level records list */}
          <div>
            <h3 className="text-sm font-bold text-zinc-200 mb-2.5">
              লেভেল অনুযায়ী সেরা ফলাফল (লেভেল ১–{visibleCount})
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {levelItems.map((lvl) => {
                const completed = progress.completedLevels.includes(lvl.id);
                const best = progress.bestDeathsPerLevel[lvl.id];
                const bestTime = progress.bestTimePerLevel?.[lvl.id];
                return (
                  <div
                    key={lvl.id}
                    className="flex items-center justify-between px-3.5 py-2.5 rounded-xl glass-subcard border border-white/10 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="font-mono-tabular font-bold"
                        style={{ color: lvl.themeAccent }}
                      >
                        #{lvl.id}
                      </span>
                      <span className="text-zinc-200 font-medium truncate">{lvl.title}</span>
                    </div>
                    <span
                      className={`font-mono-tabular font-semibold shrink-0 ml-2 ${
                        completed ? 'text-[#22ff88]' : 'text-zinc-500'
                      }`}
                    >
                      {completed && best !== undefined
                        ? `${best} মৃত্যু${bestTime !== undefined ? ` · ${bestTime.toFixed(1)}s` : ''}`
                        : 'বাকি'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
