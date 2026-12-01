import { useState } from 'react';
import { Brain, ChevronDown, ChevronUp, RotateCcw, X } from 'lucide-react';
import type { AIDebugSnapshot } from '../game/types';

interface AIDebugPanelProps {
  snapshot: AIDebugSnapshot | null;
  onResetMemory: () => void;
  onClose: () => void;
}

const PERSONALITY_LABELS: Record<string, string> = {
  hunter: 'Hunter (শিকারী)',
  predictor: 'Predictor (ভবিষ্যদ্বাণী)',
  intelligent_platform: 'Smart Platform (বুদ্ধিমান)',
  deception: 'Deception (প্রতারক)',
  guardian: 'Guardian (প্রহরী)',
  chaos: 'Chaos (বিশৃঙ্খলা)',
  observing_network: 'Network Observing',
};

const PLAYSTYLE_LABELS: Record<string, string> = {
  sprinter: 'Sprinter (একটানা দৌড়)',
  hopper: 'Hopper (বেশি লাফ)',
  hesitant: 'Hesitant (অপেক্ষমাণ)',
  pattern_locked: 'Pattern-Locked (ছন্দবদ্ধ)',
  balanced: 'Balanced (সুষম)',
};

export function AIDebugPanel({ snapshot, onResetMemory, onClose }: AIDebugPanelProps) {
  const [collapsed, setCollapsed] = useState(false);

  if (!snapshot) return null;

  const { profile } = snapshot;
  const diffPct = Math.round(snapshot.difficultyScore * 100);

  return (
    <aside
      aria-label="Devil Brain AI Debug Panel"
      className="fixed bottom-3 right-3 z-50 w-[330px] max-w-[92vw] rounded-xl bg-[#090914]/92 border border-purple-500/45 shadow-[0_12px_40px_rgba(0,0,0,0.85)] text-xs text-zinc-200 font-mono-tabular pointer-events-auto"
    >
      <div className="flex items-center justify-between px-3 py-2 border-b border-white/10 bg-[#120e22]/90 rounded-t-xl">
        <div className="flex items-center gap-2">
          <Brain className="w-4 h-4 text-[#a855f7]" />
          <span className="font-bold text-[11px] tracking-wide text-purple-200">
            DEVIL BRAIN AI 2.0 (DEV)
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="p-1 rounded hover:bg-white/10 text-zinc-300 cursor-pointer"
            title={collapsed ? 'Expand' : 'Collapse'}
          >
            {collapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-white/10 text-zinc-300 cursor-pointer"
            title="Hide Dev Panel (F9)"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="p-3 space-y-2.5 max-h-[65dvh] overflow-y-auto">
          <div className="grid grid-cols-2 gap-1.5 text-[11px]">
            <div className="bg-black/40 border border-white/5 rounded-lg px-2 py-1.5">
              <div className="text-[10px] text-zinc-400">Active Trap AI</div>
              <div className="font-semibold text-purple-300 truncate">
                {PERSONALITY_LABELS[snapshot.activeTrapPersonality] ?? snapshot.activeTrapPersonality}
              </div>
            </div>
            <div className="bg-black/40 border border-white/5 rounded-lg px-2 py-1.5">
              <div className="text-[10px] text-zinc-400">Brain FSM State</div>
              <div className="font-semibold text-cyan-300 uppercase">
                {snapshot.activeTrapState}
              </div>
            </div>
            <div className="bg-black/40 border border-white/5 rounded-lg px-2 py-1.5">
              <div className="text-[10px] text-zinc-400">Player Playstyle</div>
              <div className="font-semibold text-emerald-300 truncate">
                {PLAYSTYLE_LABELS[snapshot.playerClassification] ?? snapshot.playerClassification}
              </div>
            </div>
            <div className="bg-black/40 border border-white/5 rounded-lg px-2 py-1.5">
              <div className="text-[10px] text-zinc-400">Rounds / Signals</div>
              <div className="font-semibold text-amber-300">
                {profile.roundsAnalyzed} rounds · {snapshot.networkSignalsCount} sig
              </div>
            </div>
          </div>

          {/* Adaptive Difficulty Bar */}
          <div className="bg-black/40 border border-white/5 rounded-lg px-2.5 py-2">
            <div className="flex items-center justify-between text-[10px] mb-1">
              <span className="text-zinc-400">Adaptive Difficulty Score</span>
              <span className="font-bold text-[#ff5c77]">{diffPct}%</span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-zinc-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#22ff88] via-[#a855f7] to-[#ff2e4c] transition-all duration-300"
                style={{ width: `${diffPct}%` }}
              />
            </div>
          </div>

          {/* Adaptation & Coordination */}
          <div className="space-y-1.5 text-[11px]">
            <div className="bg-black/40 border border-white/5 rounded-lg px-2.5 py-1.5">
              <div className="text-[10px] text-zinc-400">Detected Habits</div>
              <div className="text-zinc-100">{snapshot.habitSummary}</div>
            </div>
            <div className="bg-black/40 border border-white/5 rounded-lg px-2.5 py-1.5">
              <div className="text-[10px] text-zinc-400">Adaptation Decision</div>
              <div className="text-purple-200 leading-snug">{snapshot.adaptationDecision}</div>
            </div>
            <div className="bg-black/40 border border-white/5 rounded-lg px-2.5 py-1.5">
              <div className="text-[10px] text-zinc-400">Trap-to-Trap Bus</div>
              <div className="text-cyan-200 leading-snug">{snapshot.coordinationStatus}</div>
            </div>
          </div>

          {/* Live Metrics */}
          <div className="grid grid-cols-3 gap-1 text-[10px] text-center">
            <div className="bg-black/35 rounded py-1 px-1">
              <div className="text-zinc-400">Jump/s</div>
              <div className="text-white font-semibold">{profile.jumpFrequencyPerSec.toFixed(2)}</div>
            </div>
            <div className="bg-black/35 rounded py-1 px-1">
              <div className="text-zinc-400">Run / Wait</div>
              <div className="text-white font-semibold">
                {Math.round(profile.runRatio * 100)}% / {Math.round(profile.waitRatio * 100)}%
              </div>
            </div>
            <div className="bg-black/35 rounded py-1 px-1">
              <div className="text-zinc-400">Upper / React</div>
              <div className="text-white font-semibold">
                {Math.round(profile.upperRoutePreference * 100)}% · {profile.avgReactionTimeSec.toFixed(2)}s
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-[10px] text-zinc-500">Toggle: F9 or Ctrl+Shift+D</span>
            <button
              type="button"
              onClick={onResetMemory}
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-rose-950/70 hover:bg-rose-900/80 border border-rose-500/40 text-rose-200 text-[10px] cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Reset AI Memory
            </button>
          </div>
        </div>
      )}
    </aside>
  );
}
