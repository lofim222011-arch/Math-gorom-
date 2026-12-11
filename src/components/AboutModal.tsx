import { X, ShieldAlert, Gamepad2, Sparkles, Volume2 } from 'lucide-react';
import { homeVoiceEngine } from '../game/homeVoiceEngine';
import type { VoiceLanguageMode } from '../game/types';

interface AboutModalProps {
  voiceLanguage?: VoiceLanguageMode;
  onClose: () => void;
}

export function AboutModal({ voiceLanguage = 'bn', onClose }: AboutModalProps) {
  const isEn = homeVoiceEngine.resolveEffectiveLanguage(voiceLanguage) === 'en';

  return (
    <div className="fixed inset-0 z-50 bg-[#06060a]/85 backdrop-blur-md flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-xl max-h-[88vh] flex flex-col rounded-2xl glass-panel border border-white/15 animate-liquid-enter overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-5 border-b border-white/10">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-white">
              {isEn ? 'About — MATHA GOROM' : 'গেম সম্পর্কে — মাথা গরম'}
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400 mt-1">
              {isEn ? 'The Ultimate Test of Your Patience!' : 'তোর ধৈর্যের শেষ পরীক্ষা!'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'বন্ধ কর'}
            className="h-11 w-11 rounded-xl glass-subcard hover:bg-white/10 border border-white/10 text-zinc-300 hover:text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex flex-col gap-5 text-sm text-zinc-300 leading-relaxed">
          <p>
            <strong className="text-white">
              {isEn ? 'MATHA GOROM' : 'মাথা গরম (MATHA GOROM)'}
            </strong>{' '}
            {isEn
              ? 'is an unpredictable 2.5D precision troll platformer featuring 50+ handcrafted levels, optical illusion traps, dynamic physics challenges, and endless infinite worlds!'
              : 'একটি বাংলা অপ্রত্যাশিত ২.৫ডি ট্রল প্ল্যাটফর্মার গেম। ৫০+ হ্যান্ডক্র্যাফ্টেড লেভেল, গোপন পথ, অপটিক্যাল ইলুশন আর অনন্ত মোড তোকে প্রতিটি ধাপে চমকে দেবে!'}
          </p>

          <div className="grid grid-cols-1 gap-3">
            <div className="rounded-xl glass-subcard border border-white/10 p-4 flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-[#ff2e4c] shrink-0 mt-0.5" />
              <div>
                <h3 className="font-bold text-white">
                  {isEn ? '50+ Handcrafted Levels & 15+ Worlds' : '৫০+ হ্যান্ডক্র্যাফ্টেড লেভেল ও ১৫+ জগৎ'}
                </h3>
                <p className="text-xs text-zinc-400 mt-1">
                  {isEn
                    ? 'Progress through 50 distinct handcrafted stages across 15 atmospheric realms—and keep pushing infinitely beyond level 51!'
                    : 'পরিত্যক্ত দুর্গ, অন্ধকার জঙ্গল, লাভা রাজ্য, হিমশীতল পর্বত, সাইবারপাঙ্ক শহর ও গ্লিচ ডাইমেনশনসহ ৫০টি বিশেষ লেভেল এবং ৫১+ থেকে অনন্ত প্রসিডিউরাল ম্যাপ!'}
                </p>
              </div>
            </div>

            <div className="rounded-xl glass-subcard border border-white/10 p-4 flex items-start gap-3">
              <Sparkles className="w-5 h-5 text-[#a855f7] shrink-0 mt-0.5" />
              <div>
                <h3 className="font-bold text-white">
                  {isEn ? 'Optical Illusions & Physics Pranks' : 'অদৃশ্য ফাঁদ, বিভ্রম ও ফিজিক্স চ্যালেঞ্জ'}
                </h3>
                <p className="text-xs text-zinc-400 mt-1">
                  {isEn
                    ? 'Hidden spikes, fake platforms, slippery/bouncy/tilting tiles, gravity flips, rolling boulders, and adaptive traps keep every jump tense.'
                    : 'অদৃশ্য পপ-আপ কাঁটা, ভুয়া সেতু, পিছল ও বাউন্সি প্ল্যাটফর্ম, ঘূর্ণায়মান মঞ্চ, উল্টো গ্রেভিটি এবং বুদ্ধিমান হান্টার ফাঁদ।'}
                </p>
              </div>
            </div>

            <div className="rounded-xl glass-subcard border border-white/10 p-4 flex items-start gap-3">
              <Gamepad2 className="w-5 h-5 text-[#22ff88] shrink-0 mt-0.5" />
              <div>
                <h3 className="font-bold text-white">
                  {isEn ? 'Controls (Mobile & Keyboard)' : 'কন্ট্রোল (মোবাইল ও কীবোর্ড)'}
                </h3>
                <p className="text-xs text-zinc-400 mt-1">
                  {isEn
                    ? 'Move: A/D or Arrow Keys · Jump: Space/W/Up · Restart: R · Pause: Esc · Mobile: Virtual Joystick + Jump Button.'
                    : 'ডানে/বামে: A/D বা Arrow Keys · লাফ: Space/W/Up · রিস্টার্ট: R · বিরতি: Esc · মোবাইলে বাম পাশে জয়স্টিক ও ডানে জাম্প বাটন।'}
                </p>
              </div>
            </div>

            <div className="rounded-xl glass-subcard border border-white/10 p-4 flex items-start gap-3">
              <Volume2 className="w-5 h-5 text-[#22ff88] shrink-0 mt-0.5" />
              <div>
                <h3 className="font-bold text-white">
                  {isEn ? '100% Offline Bangladeshi Voice' : '১০০% অফলাইন বাংলা ভয়েস ও প্রাইভেসি'}
                </h3>
                <p className="text-xs text-zinc-400 mt-1">
                  {isEn
                    ? 'Character voice reactions run completely offline on your device with zero internet connection and zero microphone permissions.'
                    : 'ক্যারেক্টারের কথাবার্তা ও সুইট ভয়েস সম্পূর্ণ অফলাইনে তোর ডিভাইসেই চলে—কোনো ইন্টারনেট বা মাইক্রোফোন অনুমতির প্রয়োজন নেই।'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
