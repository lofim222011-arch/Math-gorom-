import { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        aria-label="অ্যান্ড্রয়েড অ্যাপ ইনস্টল কর"
        className="h-10 sm:h-11 px-3 sm:px-3.5 flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#22ff88]/20 to-[#a855f7]/25 hover:from-[#22ff88]/30 hover:to-[#a855f7]/35 border border-[#22ff88]/50 text-xs font-bold text-[#22ff88] active:scale-95 transition-all cursor-pointer whitespace-nowrap"
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>অ্যাপ ইনস্টল</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        aria-label="মোবাইল অ্যাপ গাইড"
        className="h-10 sm:h-11 px-3 sm:px-3.5 flex items-center gap-2 rounded-xl glass-panel border border-white/15 hover:border-[#22ff88]/55 text-xs font-semibold text-zinc-200 hover:text-white active:scale-95 transition-all cursor-pointer whitespace-nowrap"
      >
        <Smartphone className="w-4 h-4 text-[#22ff88] shrink-0" />
        <span className="hidden sm:inline">অ্যাপ / APK</span>
      </button>

      {showGuide && (
        <div
          onClick={() => setShowGuide(false)}
          className="fixed inset-0 z-50 bg-[#06060a]/85 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl glass-panel border border-[#22ff88]/40 p-6 text-left animate-liquid-enter"
          >
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/10">
              <div className="flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-[#22ff88]" />
                <h3 className="text-lg font-bold text-white">
                  {isIOS ? 'iPhone / iPad-এ ইনস্টল' : 'Android অ্যাপ হিসেবে ইনস্টল'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="বন্ধ কর"
                className="h-8 w-8 rounded-lg glass-subcard hover:bg-white/10 border border-white/10 text-zinc-300 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-4 space-y-2 text-sm text-zinc-300 list-decimal list-inside">
                <li>
                  Safari-এর <strong className="text-white">Share</strong> বাটনে ট্যাপ কর।
                </li>
                <li>
                  নিচে স্ক্রল করে <strong className="text-[#22ff88]">Add to Home Screen</strong> নির্বাচন কর।
                </li>
              </ol>
            ) : (
              <div className="mt-4 space-y-2.5 text-sm text-zinc-300 leading-relaxed">
                <p>
                  এই গেমটি পূর্ণাঙ্গ <strong className="text-[#22ff88]">অফলাইন Android WebAPK</strong> হিসেবে সরাসরি ফোনে ইনস্টল করা যায়:
                </p>
                <ol className="space-y-1.5 list-decimal list-inside text-xs sm:text-sm text-zinc-200">
                  <li>Android Chrome ব্রাউজারে Shared App লিঙ্কটি খোল।</li>
                  <li>
                    ডান উপরের <strong className="text-white">⋮ মেনু → Install app / Add to Home screen</strong> চাপ।
                  </li>
                  <li>ইন্টারনেট ছাড়াই ফুলস্ক্রিন ল্যান্ডস্কেপ গেম হিসেবে খেলতে পারবি!</li>
                </ol>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full py-2.5 rounded-xl bg-[#22ff88] hover:bg-[#4aff9e] text-[#08080c] font-bold text-sm cursor-pointer transition-colors"
            >
              বুঝেছি
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="pointer-events-none fixed bottom-3 left-3 z-50 flex items-center gap-2 rounded-lg bg-amber-500/95 px-3 py-1.5 text-xs font-bold text-black shadow-lg">
      <WifiOff className="w-3.5 h-3.5" />
      <span>অফলাইন মোড চালু</span>
    </div>
  );
}
