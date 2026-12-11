import { useMemo, useState } from 'react';
import {
  Lock,
  CheckCircle2,
  X,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Compass,
  Trophy,
} from 'lucide-react';
import { homeVoiceEngine } from '../game/homeVoiceEngine';
import { getLevelSummary } from '../game/levels';
import { getDifficultyTier } from '../game/themes';
import type { PlayerProgress, VoiceLanguageMode } from '../game/types';

interface LevelSelectModalProps {
  playerName: string;
  progress: PlayerProgress;
  currentLevelId: number;
  voiceLanguage?: VoiceLanguageMode;
  onSelectLevel: (levelId: number) => void;
  onOpenRecords?: () => void;
  onClose: () => void;
}

const PAGE_SIZE = 20;

export function LevelSelectModal({
  playerName,
  progress,
  currentLevelId,
  voiceLanguage = 'bn',
  onSelectLevel,
  onOpenRecords,
  onClose,
}: LevelSelectModalProps) {
  const maxVisibleLevel = Math.max(
    50,
    Math.ceil((progress.unlockedLevel + 10) / PAGE_SIZE) * PAGE_SIZE
  );
  const totalPages = Math.max(1, Math.ceil(maxVisibleLevel / PAGE_SIZE));
  const initialPage = Math.max(
    0,
    Math.min(totalPages - 1, Math.floor((currentLevelId - 1) / PAGE_SIZE))
  );

  const [page, setPage] = useState(initialPage);
  const isEn = homeVoiceEngine.resolveEffectiveLanguage(voiceLanguage) === 'en';

  const pageStart = page * PAGE_SIZE + 1;
  const pageEnd = pageStart + PAGE_SIZE - 1;
  const highestTier = getDifficultyTier(progress.unlockedLevel);

  const levelSummaries = useMemo(() => {
    const items = [];
    for (let id = pageStart; id <= pageEnd; id++) {
      items.push(getLevelSummary(id));
    }
    return items;
  }, [pageStart, pageEnd]);

  const jumpToHighest = () => {
    const targetPage = Math.floor((progress.unlockedLevel - 1) / PAGE_SIZE);
    setPage(Math.max(0, Math.min(totalPages - 1, targetPage)));
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#06060a]/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl glass-panel border border-white/15 animate-liquid-enter overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-white/10">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <Compass className="w-5 h-5 text-[#a855f7] shrink-0" />
              <h2 className="text-lg sm:text-2xl font-bold text-white truncate">
                {isEn ? `Level Select — ${playerName}` : `লেভেল নির্বাচন — ${playerName}`}
              </h2>
              <span
                className="text-[11px] font-bold px-2 py-0.5 rounded-md border border-white/10 bg-black/40"
                style={{ color: highestTier.color }}
              >
                {highestTier.nameBn}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-zinc-400 mt-1 flex flex-wrap items-center gap-2">
              <span className="font-mono-tabular text-[#22ff88]">
                {isEn ? `Unlocked: ${progress.unlockedLevel}` : `আনলক: লেভেল ${progress.unlockedLevel}`}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">
                {isEn ? `Cleared: ${progress.completedLevels.length}` : `সম্পন্ন: ${progress.completedLevels.length}`}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">
                {isEn ? `Deaths: ${progress.totalDeaths}` : `মৃত্যু: ${progress.totalDeaths}`}
              </span>
              {progress.unlockedChallenges && progress.unlockedChallenges.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-[#facc15]">
                    <Sparkles className="w-3.5 h-3.5" />
                    {isEn ? `Challenges: ${progress.unlockedChallenges.length}` : `চ্যালেঞ্জ: ${progress.unlockedChallenges.length}`}
                  </span>
                </>
              )}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onOpenRecords && (
              <button
                type="button"
                onClick={onOpenRecords}
                className="h-10 px-3 rounded-xl glass-subcard hover:bg-white/10 border border-white/12 text-xs font-bold text-[#22ff88] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Trophy className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">{isEn ? 'Records' : 'রেকর্ড'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={isEn ? 'Close' : 'বন্ধ কর'}
              className="h-10 w-10 rounded-xl glass-subcard hover:bg-white/10 border border-white/10 text-zinc-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Pagination Bar */}
        <div className="flex items-center justify-between gap-2 px-5 sm:px-6 py-2.5 bg-black/30 border-b border-white/10 text-xs">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="h-8 px-2.5 rounded-lg glass-subcard border border-white/10 text-zinc-200 hover:bg-white/10 disabled:opacity-35 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span className="hidden sm:inline">{isEn ? 'Prev' : 'আগের'}</span>
            </button>
            <span className="font-mono-tabular font-semibold text-zinc-200 px-2">
              {isEn ? `Levels ${pageStart} – ${pageEnd}` : `লেভেল ${pageStart} – ${pageEnd}`}
            </span>
            <button
              type="button"
              disabled={page >= totalPages - 1}
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              className="h-8 px-2.5 rounded-lg glass-subcard border border-white/10 text-zinc-200 hover:bg-white/10 disabled:opacity-35 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer"
            >
              <span className="hidden sm:inline">{isEn ? 'Next' : 'পরের'}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={jumpToHighest}
            className="h-8 px-3 rounded-lg bg-[#a855f7]/20 hover:bg-[#a855f7]/35 border border-[#a855f7]/45 text-[#e9d5ff] font-semibold cursor-pointer transition-colors whitespace-nowrap"
          >
            {isEn ? `Latest (${progress.unlockedLevel})` : `সর্বোচ্চ আনলক (${progress.unlockedLevel})`}
          </button>
        </div>

        {/* Grid */}
        <div className="p-4 sm:p-6 overflow-y-auto grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
          {levelSummaries.map((lvl) => {
            const unlocked = lvl.id <= progress.unlockedLevel;
            const completed = progress.completedLevels.includes(lvl.id);
            const bestDeaths = progress.bestDeathsPerLevel[lvl.id];
            const isCurrent = lvl.id === currentLevelId;

            return (
              <button
                key={lvl.id}
                type="button"
                disabled={!unlocked}
                onClick={() => onSelectLevel(lvl.id)}
                className={`group relative text-left rounded-xl p-3.5 border transition-all flex flex-col justify-between min-h-[118px] ${
                  !unlocked
                    ? 'bg-black/35 border-white/5 text-zinc-600 cursor-not-allowed'
                    : isCurrent
                      ? 'glass-subcard border-[#a855f7] text-white cursor-pointer'
                      : 'glass-subcard hover:bg-white/10 border-white/10 hover:border-white/25 text-zinc-100 cursor-pointer active:scale-[0.98]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className="font-mono-tabular text-sm font-bold"
                    style={{ color: unlocked ? lvl.themeAccent : '#52525b' }}
                  >
                    #{lvl.id}
                  </span>
                  {!unlocked ? (
                    <Lock className="w-3.5 h-3.5 text-zinc-600 shrink-0" />
                  ) : completed ? (
                    <CheckCircle2 className="w-4 h-4 text-[#22ff88] shrink-0" />
                  ) : (
                    <span
                      className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-black/40"
                      style={{ color: lvl.difficultyColor }}
                    >
                      {lvl.difficultyNameBn}
                    </span>
                  )}
                </div>

                <div className="mt-2">
                  <p className="text-[11px] text-zinc-400 truncate">
                    {lvl.worldNameBn}
                  </p>
                  <p className="text-sm font-semibold leading-snug line-clamp-2 mt-0.5">
                    {unlocked ? lvl.title : isEn ? 'Locked' : 'তালাবদ্ধ'}
                  </p>
                  {unlocked && bestDeaths !== undefined && (
                    <p className="text-[11px] text-zinc-400 font-mono-tabular mt-1">
                      {isEn ? `Best: ${bestDeaths} deaths` : `সেরা: ${bestDeaths} মৃত্যু`}
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
