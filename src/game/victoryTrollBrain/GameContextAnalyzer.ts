import { devilBrain } from '../devilBrain';
import type { DeathReason, PlayerBehaviorProfile, VictoryAnimationStyle } from '../types';

export type VictoryPaceAssessment =
  | 'flawless_speedrun'
  | 'unusually_fast'
  | 'zero_death_clean'
  | 'grueling_comeback'
  | 'steady';

export interface VictoryContextInput {
  playerName: string;
  levelId: number;
  levelTitle?: string;
  worldNameBn?: string;
  difficultyNameBn?: string;
  completionTimeSec: number;
  deathsThisLevel: number;
  totalDeaths?: number;
  secretsFound: number;
  trapTypesEncountered?: string[];
  isNewBestTime?: boolean;
  previousBestTimeSec?: number | null;
  victoryStyle?: VictoryAnimationStyle;
  isRareVictory?: boolean;
}

export interface AnalyzedVictoryContext {
  playerName: string;
  levelId: number;
  levelTitle: string;
  worldNameBn: string;
  difficultyNameBn: string;
  completionTimeSec: number;
  attemptsCount: number;
  deathsThisLevel: number;
  totalDeaths: number;
  secretsFound: number;
  isNewBestTime: boolean;
  previousBestTimeSec: number | null;
  victoryStyle?: VictoryAnimationStyle;
  isRareVictory: boolean;
  trapTypesEncountered: string[];
  recentEliminationReasons: DeathReason[];
  playstyle: PlayerBehaviorProfile['playstyle'];
  paceAssessment: VictoryPaceAssessment;
  avgCompletionTimeSec: number;
  habitNotes: string[];
}

/**
 * GameContextAnalyzer:
 * Inspects real gameplay metrics, Devil Brain profile, encountered traps,
 * and level pace without fabricating unavailable statistics.
 */
export class GameContextAnalyzer {
  analyze(input: VictoryContextInput): AnalyzedVictoryContext {
    const profile = devilBrain.getProfile();
    const safeName = (input.playerName || '').trim() || 'বীর';
    const levelId = Math.max(1, Math.round(input.levelId));
    const completionTimeSec = Number(Math.max(0.1, input.completionTimeSec).toFixed(1));
    const deathsThisLevel = Math.max(0, Math.round(input.deathsThisLevel));
    const attemptsCount = deathsThisLevel + 1;
    const avgBaseline = Math.max(4, profile.avgCompletionTimeSec || 22);

    let paceAssessment: VictoryPaceAssessment = 'steady';
    if (deathsThisLevel === 0 && completionTimeSec <= Math.min(11, avgBaseline * 0.58)) {
      paceAssessment = 'flawless_speedrun';
    } else if (completionTimeSec <= Math.min(9.5, avgBaseline * 0.52)) {
      paceAssessment = 'unusually_fast';
    } else if (deathsThisLevel === 0) {
      paceAssessment = 'zero_death_clean';
    } else if (deathsThisLevel >= 6 || completionTimeSec >= Math.max(38, avgBaseline * 1.75)) {
      paceAssessment = 'grueling_comeback';
    }

    const habitNotes: string[] = [];
    if (profile.habitFlags.jumpHabit) habitNotes.push('বারবার এক ছন্দে লাফ দেয়');
    if (profile.habitFlags.runningHabit) habitNotes.push('বিরতি ছাড়াই জোরে দৌড়ায়');
    if (profile.habitFlags.waitingHabit) habitNotes.push('ফাঁদের আগে দাঁড়িয়ে ভাবে');
    if (profile.habitFlags.routeHabit) habitNotes.push('উপরের পথ বেশি পছন্দ করে');
    if (input.secretsFound > 0) habitNotes.push(`গোপন পথ খুঁজে পেয়েছে (${input.secretsFound}টি)`);

    const dedupTraps = Array.from(
      new Set((input.trapTypesEncountered ?? []).map((t) => t.trim()).filter(Boolean))
    ).slice(0, 8);

    const recentEliminationReasons = (profile.recentFailedReasons ?? []).slice(-4);

    return {
      playerName: safeName,
      levelId,
      levelTitle: (input.levelTitle || '').trim(),
      worldNameBn: (input.worldNameBn || '').trim(),
      difficultyNameBn: (input.difficultyNameBn || '').trim(),
      completionTimeSec,
      attemptsCount,
      deathsThisLevel,
      totalDeaths: Math.max(deathsThisLevel, Math.round(input.totalDeaths ?? deathsThisLevel)),
      secretsFound: Math.max(0, Math.round(input.secretsFound)),
      isNewBestTime: Boolean(input.isNewBestTime),
      previousBestTimeSec:
        input.previousBestTimeSec !== undefined ? input.previousBestTimeSec : null,
      victoryStyle: input.victoryStyle,
      isRareVictory: Boolean(input.isRareVictory),
      trapTypesEncountered: dedupTraps,
      recentEliminationReasons,
      playstyle: profile.playstyle,
      paceAssessment,
      avgCompletionTimeSec: Number(avgBaseline.toFixed(1)),
      habitNotes,
    };
  }
}
