import { X, ShieldAlert, Gamepad2, Sparkles } from 'lucide-react';

interface AboutModalProps {
  onClose: () => void;
}

export function AboutModal({ onClose }: AboutModalProps) {
  return (
    <div className="fixed inset-0 z-50 bg-[#06060a]/85 backdrop-blur-md flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-xl max-h-[88vh] flex flex-col rounded-2xl glass-panel border border-white/15 animate-liquid-enter overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-5 border-b border-white/10">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-white">গেম সম্পর্কে — মাথা গরম</h2>
            <p className="text-xs sm:text-sm text-zinc-400 mt-1">
              তোর ধৈর্যের শেষ পরীক্ষা!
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

        <div className="p-6 overflow-y-auto flex flex-col gap-5 text-sm text-zinc-300 leading-relaxed">
          <p>
            <strong className="text-white">মাথা গরম (MATHA GOROM)</strong> একটি বাংলা অপ্রত্যাশিত ২.৫ডি
            অনন্ত ট্রল প্ল্যাটফর্মার গেম। বিশাল মাল্টি-স্ক্রিন ম্যাপ, গোপন পথ এবং প্রতিটি নতুন লেভেলে
            সম্পূর্ণ ভিন্ন সব ফাঁদ তোকে চমকে দেবে!
          </p>

          <div className="grid grid-cols-1 gap-3">
            <div className="rounded-xl glass-subcard border border-white/10 p-4 flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-[#ff2e4c] shrink-0 mt-0.5" />
              <div>
                <h3 className="font-bold text-white">১৫+ অনন্য জগৎ ও অনন্ত লেভেল</h3>
                <p className="text-xs text-zinc-400 mt-1">
                  পরিত্যক্ত দুর্গ, অন্ধকার জঙ্গল, লাভা রাজ্য, হিমশীতল পর্বত, সাইবারপাঙ্ক শহর, গ্লিচ
                  ডাইমেনশন, শয়তানের সাম্রাজ্যসহ ১৫টি জগৎ এবং লেভেল ১ থেকে ১০০০+ পর্যন্ত প্রসিডিউরাল ম্যাপ!
                </p>
              </div>
            </div>

            <div className="rounded-xl glass-subcard border border-white/10 p-4 flex items-start gap-3">
              <Sparkles className="w-5 h-5 text-[#a855f7] shrink-0 mt-0.5" />
              <div>
                <h3 className="font-bold text-white">অদৃশ্য ফাঁদ ও গতিশীল ব্যক্তিত্ব</h3>
                <p className="text-xs text-zinc-400 mt-1">
                  অদৃশ্য পপ-আপ কাঁটা, লুকানো গর্ত, ঘূর্ণায়মান ও টেলিপোর্ট প্ল্যাটফর্ম, ক্ষণস্থায়ী সেতু,
                  হঠাৎ ঝোড়ো হাওয়া এবং ৮ স্তরের ক্রমবর্ধমান কঠিনতা।
                </p>
              </div>
            </div>

            <div className="rounded-xl glass-subcard border border-white/10 p-4 flex items-start gap-3">
              <Gamepad2 className="w-5 h-5 text-[#22ff88] shrink-0 mt-0.5" />
              <div>
                <h3 className="font-bold text-white">কন্ট্রোল (ল্যান্ডস্কেপ ও মোবাইল)</h3>
                <p className="text-xs text-zinc-400 mt-1">
                  ডানে/বামে: A/D বা Arrow Keys · লাফ: Space/W/Up · রিস্টার্ট: R · বিরতি: Esc · মোবাইলে
                  বাম পাশে ভার্চুয়াল জয়স্টিক ও ডানে জাম্প বাটন।
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
