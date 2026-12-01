import { useEffect, useState } from 'react';

interface NameEntryModalProps {
  initialName: string;
  mode: 'entry' | 'welcome';
  onSubmitName: (name: string) => void;
  onWelcomeDone: () => void;
  onBack: () => void;
}

export function NameEntryModal({
  initialName,
  mode,
  onSubmitName,
  onWelcomeDone,
  onBack,
}: NameEntryModalProps) {
  const [name, setName] = useState(initialName);
  const [error, setError] = useState('');
  const [welcomeStage, setWelcomeStage] = useState<1 | 2>(1);

  useEffect(() => {
    if (mode !== 'welcome') return;
    setWelcomeStage(1);
    const t1 = window.setTimeout(() => setWelcomeStage(2), 1400);
    const t2 = window.setTimeout(() => onWelcomeDone(), 3300);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [mode, onWelcomeDone]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('নাম না লিখে পালাতে পারবি না!');
      return;
    }
    setError('');
    onSubmitName(trimmed.slice(0, 20));
  };

  if (mode === 'welcome') {
    return (
      <div className="fixed inset-0 z-50 bg-[#06060a] flex flex-col items-center justify-center px-6 text-center overflow-hidden">
        <div
          className="pointer-events-none absolute w-[480px] h-[480px] rounded-full bg-[#ff2e4c]/18 blur-[130px] animate-ambient-drift"
          aria-hidden="true"
        />
        <div className="relative z-10 max-w-xl flex flex-col items-center gap-5 animate-liquid-enter">
          <h2 className="text-3xl sm:text-5xl font-bold text-white tracking-tight text-balance">
            স্বাগতম, <span className="text-[#22ff88]">{initialName}</span>!
          </h2>
          <p
            className={`text-lg sm:text-2xl text-[#ff2e4c] font-medium transition-all duration-500 ${
              welcomeStage === 2 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'
            }`}
          >
            এখান থেকে বের হওয়া এত সহজ নয়...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-40 bg-[#06060a]/85 backdrop-blur-md flex items-center justify-center p-5">
      <div className="relative w-full max-w-md rounded-2xl glass-panel border border-white/15 p-7 sm:p-8 animate-liquid-enter overflow-hidden">
        <div
          className="pointer-events-none absolute -top-20 -right-20 w-44 h-44 rounded-full bg-[#a855f7]/20 blur-3xl"
          aria-hidden="true"
        />
        <h2 className="relative text-2xl sm:text-3xl font-bold text-white leading-snug text-balance">
          তোর নাম কী, সাহসী খেলোয়াড়?
        </h2>
        <p className="relative text-sm text-zinc-400 mt-2">
          গেম এই নামেই তোকে ট্রল করবে—ভেবেচিন্তে লেখ!
        </p>

        <form onSubmit={handleSubmit} className="relative mt-6 flex flex-col gap-4">
          <input
            type="text"
            autoFocus
            maxLength={20}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError('');
            }}
            placeholder="এখানে নিজের নাম লিখ..."
            className="w-full px-4 py-3.5 rounded-xl bg-black/45 border border-white/15 focus:border-[#a855f7] focus:outline-none text-white text-base placeholder:text-zinc-500 transition-colors"
          />

          {error && <p className="text-sm text-[#ff2e4c] font-medium">{error}</p>}

          <div className="flex items-center gap-3 pt-1">
            <button
              type="submit"
              className="flex-1 py-3.5 px-6 rounded-xl bg-gradient-to-r from-[#ff2e4c] to-[#d91b5c] hover:from-[#ff4560] hover:to-[#eb286b] active:scale-[0.98] text-white font-bold text-base border border-white/15 transition-all animate-glow-red cursor-pointer whitespace-nowrap"
            >
              ঢুক দেখি!
            </button>
            <button
              type="button"
              onClick={onBack}
              className="py-3.5 px-5 rounded-xl glass-subcard hover:bg-white/10 border border-white/10 text-zinc-300 font-medium text-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              ফিরে যাও
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
