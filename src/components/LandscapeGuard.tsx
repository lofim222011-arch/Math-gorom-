import { RotateCw, Maximize2 } from 'lucide-react';

interface LandscapeGuardProps {
  onRequestLandscapeFullscreen: () => void;
}

export function LandscapeGuard({ onRequestLandscapeFullscreen }: LandscapeGuardProps) {
  return (
    <div className="fixed inset-0 z-[100] bg-[#06060a]/96 backdrop-blur-xl flex flex-col items-center justify-center p-6 text-center">
      <div className="max-w-sm rounded-2xl glass-panel border border-[#a855f7]/40 p-7 flex flex-col items-center gap-4 animate-liquid-enter">
        <div className="w-16 h-16 rounded-2xl bg-[#a855f7]/15 border border-[#a855f7]/45 flex items-center justify-center">
          <RotateCw className="w-8 h-8 text-[#22ff88] animate-spin" style={{ animationDuration: '5s' }} />
        </div>

        <h2 className="text-xl font-bold text-white text-balance">
          ফোনটি আড়াআড়ি (Landscape) মোডে ঘোরান
        </h2>
        <p className="text-sm text-zinc-300 leading-relaxed">
          মাথা গরম খেলার সেরা অভিজ্ঞতা ও জয়স্টিক কন্ট্রোলের জন্য ল্যান্ডস্কেপ মোড প্রয়োজন।
        </p>

        <button
          type="button"
          onClick={onRequestLandscapeFullscreen}
          className="w-full py-3.5 px-5 rounded-xl bg-gradient-to-r from-[#ff2e4c] to-[#a855f7] hover:opacity-95 active:scale-[0.98] text-white font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
        >
          <Maximize2 className="w-4 h-4" />
          <span>ফুলস্ক্রিন ও ল্যান্ডস্কেপ চালু কর</span>
        </button>
      </div>
    </div>
  );
}
