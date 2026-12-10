function normalizeBengaliTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[\u{1F300}-\u{1FAFF}]/gu, ' ')
    .replace(/[!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~।?!,;:'"“”‘’—–]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 1);
}

function makeBigrams(tokens: string[]): Set<string> {
  const out = new Set<string>();
  for (let i = 0; i < tokens.length; i++) {
    out.add(tokens[i]);
    if (i + 1 < tokens.length) {
      out.add(`${tokens[i]}_${tokens[i + 1]}`);
    }
  }
  return out;
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const item of a) {
    if (b.has(item)) intersection += 1;
  }
  const union = a.size + b.size - intersection;
  return union > 0 ? intersection / union : 0;
}

export interface RepetitionCheckResult {
  isRepeated: boolean;
  highestSimilarity: number;
  matchedMessage: string | null;
}

/**
 * RepetitionDetector:
 * Detects near-duplicate jokes, repeated opening hooks, or high n-gram overlap
 * against ConversationMemory so the character never sounds repetitive.
 */
export class RepetitionDetector {
  check(candidate: string, recentMessages: string[]): RepetitionCheckResult {
    const cleanCand = candidate.trim();
    if (!cleanCand || recentMessages.length === 0) {
      return { isRepeated: false, highestSimilarity: 0, matchedMessage: null };
    }

    const candTokens = normalizeBengaliTokens(cleanCand);
    const candBigrams = makeBigrams(candTokens);
    const candLead = candTokens.slice(0, 3).join(' ');

    let highestSimilarity = 0;
    let matchedMessage: string | null = null;

    for (const prev of recentMessages) {
      const cleanPrev = prev.trim();
      if (!cleanPrev) continue;
      if (cleanCand === cleanPrev) {
        return { isRepeated: true, highestSimilarity: 1, matchedMessage: prev };
      }

      const prevTokens = normalizeBengaliTokens(cleanPrev);
      const prevBigrams = makeBigrams(prevTokens);
      const sim = jaccardSimilarity(candBigrams, prevBigrams);
      const prevLead = prevTokens.slice(0, 3).join(' ');
      const sameLead = candLead.length > 4 && candLead === prevLead;

      const score = sameLead ? Math.max(sim, 0.72) : sim;
      if (score > highestSimilarity) {
        highestSimilarity = score;
        matchedMessage = prev;
      }
    }

    return {
      isRepeated: highestSimilarity >= 0.56,
      highestSimilarity: Number(highestSimilarity.toFixed(2)),
      matchedMessage,
    };
  }
}
