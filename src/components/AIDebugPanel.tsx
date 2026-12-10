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
  mimic: 'Mimic (অনুকরণ)',
  phantom: 'Phantom (মায়াবী)',
  predictor: 'Predictor (ভবিষ্যদ্বাণী)',
  intelligent_platform: 'Smart Platform (বুদ্ধিমান)',
  deception: 'Deception (প্রতারক)',
  guardian: 'Guardian (প্রহরী)',
  chaos: 'Chaos (বিশৃঙ্খলা)',
  boss: 'Boss AI (মহাশয়তান)',
  observing_network: 'Network Observing',
};

const PLAYSTYLE_LABELS: Record<string, string> = {
  sprinter: 'Sprinter (একটানা দৌড়)',
  hopper: 'Hopper (বেশি লাফ)',
  hesitant: 'Hesitant (অপেক্ষমাণ)',
  pattern_locked: 'Pattern-Locked (ছন্দবদ্ধ)',
  balanced: 'Balanced (সুষম)',
};

const PREDICTION_LABELS: Record<string, string> = {
  run_forward: 'দৌড় (Run)',
  jump: 'লাফ (Jump)',
  wait: 'অপেক্ষা (Wait)',
  backtrack: 'পিছনে ফেরা (Back)',
};

export function AIDebugPanel({ snapshot, onResetMemory, onClose }: AIDebugPanelProps) {
  const [collapsed, setCollapsed] = useState(false);

  if (!snapshot) return null;

  const { profile, prediction, memoryStatus } = snapshot;
  const diffPct = Math.round(snapshot.difficultyScore * 100);
  const predConfPct = Math.round((prediction?.confidence ?? 0.45) * 100);
  const landAccPct = Math.round((profile.landingAccuracy ?? 0.72) * 100);

  return (
    <aside
      aria-label="Devil Brain X.3 AI Debug Panel"
      className="fixed bottom-3 right-3 z-50 w-[355px] max-w-[94vw] rounded-xl bg-[#090914]/94 border border-purple-500/45 shadow-[0_12px_40px_rgba(0,0,0,0.85)] text-xs text-zinc-200 font-mono-tabular pointer-events-auto"
    >
      <div className="flex items-center justify-between px-3 py-2 border-b border-white/10 bg-[#120e22]/90 rounded-t-xl">
        <div className="flex items-center gap-2 min-w-0">
          <Brain className="w-4 h-4 text-[#a855f7] shrink-0" />
          <span className="font-bold text-[11px] tracking-wide text-purple-200 truncate">
            DEVIL BRAIN X.3 {snapshot.attemptCombinationId ? `· ${snapshot.attemptCombinationId}` : ''}
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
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
        <div className="p-3 space-y-2 max-h-[68dvh] overflow-y-auto">
          {/* Evolution Intelligence Stage */}
          <div className="bg-[#140d26]/90 border border-purple-500/30 rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2 text-[10px]">
            <span className="text-purple-200 font-bold truncate">
              {snapshot.intelligenceStageLabel}
            </span>
            <span className="text-amber-300 font-bold shrink-0">
              {snapshot.perfTickMs.toFixed(2)}ms · {snapshot.activeNodesCount} nodes
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1.5 text-[11px]">
            <div className="bg-black/40 border border-white/5 rounded-lg px-2 py-1.5">
              <div className="text-[10px] text-zinc-400">Active Trap AI</div>
              <div className="font-semibold text-purple-300 truncate">
                {PERSONALITY_LABELS[snapshot.activeTrapPersonality] ?? snapshot.activeTrapPersonality}
              </div>
              {snapshot.activeBehaviourBranch && (
                <div className="text-[9px] text-zinc-400 truncate">{snapshot.activeBehaviourBranch}</div>
              )}
            </div>
            <div className="bg-black/40 border border-white/5 rounded-lg px-2 py-1.5">
              <div className="text-[10px] text-zinc-400">FSM State / Boss</div>
              <div className="font-semibold text-cyan-300 uppercase">
                {snapshot.activeTrapState} · P{snapshot.bossPhase ?? 1}
              </div>
              <div className="text-[9px] text-zinc-400">Bus: {snapshot.networkSignalsCount} signals</div>
            </div>
            <div className="bg-black/40 border border-white/5 rounded-lg px-2 py-1.5">
              <div className="text-[10px] text-zinc-400">Player Playstyle</div>
              <div className="font-semibold text-emerald-300 truncate">
                {PLAYSTYLE_LABELS[snapshot.playerClassification] ?? snapshot.playerClassification}
              </div>
            </div>
            <div className="bg-black/40 border border-white/5 rounded-lg px-2 py-1.5">
              <div className="text-[10px] text-zinc-400">Prediction ({predConfPct}%)</div>
              <div className="font-semibold text-amber-300 truncate">
                {PREDICTION_LABELS[prediction?.nextAction ?? 'run_forward']} @ {prediction?.predictedX ?? 0}px
              </div>
            </div>
          </div>

          {/* Adaptive Difficulty Bar */}
          <div className="bg-black/40 border border-white/5 rounded-lg px-2.5 py-1.5">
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

          {/* 4-Layer Memory Telemetry */}
          {memoryStatus && (
            <div className="grid grid-cols-4 gap-1 text-[9px] text-center bg-black/40 border border-white/5 rounded-lg p-1.5">
              <div>
                <div className="text-zinc-400">Short-Term</div>
                <div className="text-cyan-300 font-bold">{memoryStatus.shortTermSamples}</div>
              </div>
              <div>
                <div className="text-zinc-400">Lvl Traps</div>
                <div className="text-purple-300 font-bold">
                  {memoryStatus.levelTrapsActivated}/{memoryStatus.levelTrapsAvoided}
                </div>
              </div>
              <div>
                <div className="text-zinc-400">Round Try</div>
                <div className="text-rose-300 font-bold">{memoryStatus.roundRetries}</div>
              </div>
              <div>
                <div className="text-zinc-400">Long-Term</div>
                <div className="text-emerald-300 font-bold">{memoryStatus.longTermRounds}r</div>
              </div>
            </div>
          )}

          {/* Trap-to-Trap & Habits */}
          <div className="space-y-1 text-[10.5px]">
            <div className="bg-black/40 border border-white/5 rounded-lg px-2.5 py-1.5">
              <div className="text-[9.5px] text-zinc-400">Detected Habits & Decisions</div>
              <div className="text-zinc-100">{snapshot.habitSummary}</div>
              <div className="text-purple-200 leading-snug mt-0.5">{snapshot.adaptationDecision}</div>
            </div>
            <div className="bg-black/40 border border-white/5 rounded-lg px-2.5 py-1.5">
              <div className="text-[9.5px] text-zinc-400">Collective Coordination</div>
              <div className="text-cyan-200 leading-snug">{snapshot.coordinationStatus}</div>
              {snapshot.recentDecisions.length > 0 && (
                <div className="text-[9px] text-zinc-400 mt-0.5 truncate">
                  Last: {snapshot.recentDecisions[snapshot.recentDecisions.length - 1]}
                </div>
              )}
            </div>
          </div>

          {/* Devil Evolution Engine Live Telemetry */}
          {snapshot.evolution && (
            <div className="bg-[#180d24]/75 border border-rose-500/30 rounded-lg px-2.5 py-1.5 space-y-1 text-[10.5px]">
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-bold text-rose-300">DEVIL EVOLUTION ENGINE</span>
                <span className="font-bold text-amber-300">
                  Score {snapshot.evolution.evolutionScore} · T{snapshot.evolution.evolutionTier}
                </span>
              </div>
              <div className="w-full h-1 rounded-full bg-zinc-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#a855f7] to-[#ff2e4c]"
                  style={{ width: `${snapshot.evolution.evolutionScore}%` }}
                />
              </div>
              <div className="text-zinc-100 font-semibold leading-tight">
                {snapshot.evolution.activeVariationTitle}{' '}
                <span className="text-[9.5px] text-zinc-400">({snapshot.evolution.activeCategoryBn})</span>
              </div>
              <div className="text-[9.5px] text-rose-200/90 leading-snug">
                {snapshot.evolution.counterStrategyBn}
              </div>
              <div className="flex items-center justify-between text-[9.5px] text-zinc-400">
                <span>Attempts: {snapshot.evolution.attemptCount}</span>
                <span>History: {snapshot.evolution.historyCount}</span>
              </div>
            </div>
          )}

          {/* X.4 Physics & Optical Illusions Plan */}
          {snapshot.prankPlanX4 && (
            <div className="bg-[#0c1626]/85 border border-cyan-500/30 rounded-lg px-2.5 py-1.5 space-y-1 text-[10px]">
              <div className="flex items-center justify-between">
                <span className="font-bold text-cyan-300">X.4 PHYSICS & ILLUSIONS</span>
                <span className="text-[9px] text-zinc-400">{snapshot.prankPlanX4.comboId}</span>
              </div>
              <div className="text-zinc-200 leading-snug">
                {snapshot.prankPlanX4.multiStageNoteBn}
              </div>
              <div className="text-[9px] text-cyan-200/90 truncate">
                Illusions: {snapshot.prankPlanX4.activeIllusions.join(', ') || 'none'}
              </div>
              <div className="text-[9px] text-amber-200/90 truncate">
                Physics: {snapshot.prankPlanX4.activePhysicsPranks.join(', ') || 'none'}
              </div>
            </div>
          )}

          {/* Behaviour Profile Metrics */}
          <div className="grid grid-cols-4 gap-1 text-[9.5px] text-center">
            <div className="bg-black/35 rounded py-1 px-1">
              <div className="text-zinc-400">Jump/s</div>
              <div className="text-white font-semibold">{profile.jumpFrequencyPerSec.toFixed(2)}</div>
            </div>
            <div className="bg-black/35 rounded py-1 px-1">
              <div className="text-zinc-400">Run/Wait</div>
              <div className="text-white font-semibold">
                {Math.round(profile.runRatio * 100)}/{Math.round(profile.waitRatio * 100)}
              </div>
            </div>
            <div className="bg-black/35 rounded py-1 px-1">
              <div className="text-zinc-400">Land Acc</div>
              <div className="text-white font-semibold">{landAccPct}%</div>
            </div>
            <div className="bg-black/35 rounded py-1 px-1">
              <div className="text-zinc-400">Up/React</div>
              <div className="text-white font-semibold">
                {Math.round(profile.upperRoutePreference * 100)}%/{profile.avgReactionTimeSec.toFixed(1)}s
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-[9.5px] text-zinc-500">Toggle: F9 or Ctrl+Shift+D</span>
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
