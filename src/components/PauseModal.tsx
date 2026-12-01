interface PauseModalProps {
  levelId: number;
  levelTitle: string;
  worldNameBn: string;
  playerName: string;
  onResume: () => void;
  onRestart: () => void;
  onLevelSelect: () => void;
  onSettings: () => void;
  onMainMenu: () => void;
}

export function PauseModal({
  levelId,
  levelTitle,
  worldNameBn,
  playerName,
  onResume,
  onRestart,
  onLevelSelect,
  onSettings,
  onMainMenu,
}: PauseModalProps) {
  return (
    <div className="fixed inset-0 z-40 bg-[#06060a]/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-2xl glass-panel border border-white/15 p-6 sm:p-7 animate-liquid-enter">
        <p className="text-xs font-mono-tabular text-[#a855f7] font-semibold">
          লেভেল {levelId} · {worldNameBn}
        </p>
        <h2 className="text-2xl font-bold text-white mt-1">{levelTitle}</h2>
        <p className="text-xs text-zinc-400 mt-1">হাল ছেড়ে দিস না, {playerName}!</p>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-3.5 px-5 rounded-xl bg-gradient-to-r from-[#ff2e4c] to-[#d91b5c] hover:from-[#ff4560] hover:to-[#eb286b] active:scale-[0.98] text-white font-bold text-base border border-white/15 transition-all cursor-pointer"
          >
            খেলা চালিয়ে যাও
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full py-3 px-5 rounded-xl glass-subcard hover:bg-white/10 border border-white/10 text-zinc-100 font-semibold text-sm transition-colors cursor-pointer"
          >
            লেভেল রিস্টার্ট কর
          </button>
          <button
            type="button"
            onClick={onLevelSelect}
            className="w-full py-3 px-5 rounded-xl glass-subcard hover:bg-white/10 border border-white/10 text-zinc-100 font-semibold text-sm transition-colors cursor-pointer"
          >
            লেভেল বাছাই
          </button>
          <button
            type="button"
            onClick={onSettings}
            className="w-full py-3 px-5 rounded-xl glass-subcard hover:bg-white/10 border border-white/10 text-zinc-100 font-semibold text-sm transition-colors cursor-pointer"
          >
            সেটিংস ও গ্রাফিক্স
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="w-full py-3 px-5 rounded-xl bg-transparent hover:bg-white/5 text-zinc-400 hover:text-white font-medium text-sm transition-colors cursor-pointer"
          >
            মূল মেনু
          </button>
        </div>
      </div>
    </div>
  );
}
