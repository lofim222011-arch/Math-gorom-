import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import { createServer as createHttpServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

// Single module-scope Gemini clients (initialized when GEMINI_API_KEY is present)
const GEMINI_API_KEY = (process.env.GEMINI_API_KEY || '').trim();
const ai = GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

const ttsAi = GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: GEMINI_API_KEY,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

// Lightweight in-memory sliding-window rate limiter per IP
const rateBuckets = new Map<string, number[]>();
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 50;

function checkRateLimit(req: Request): boolean {
  const ip = req.ip || req.socket.remoteAddress || 'local';
  const now = Date.now();
  const stamps = (rateBuckets.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  if (stamps.length >= RATE_LIMIT_MAX) {
    rateBuckets.set(ip, stamps);
    return false;
  }
  stamps.push(now);
  rateBuckets.set(ip, stamps);
  return true;
}

function cleanText(input: unknown, maxLen: number): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function clampNum(input: unknown, min: number, max: number, fallback: number): number {
  const n = typeof input === 'number' ? input : Number(input);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function extractGeminiStatus(err: unknown): { status: number; code: string; message: string } {
  const rawMsg = err instanceof Error ? err.message : String(err || 'Upstream AI error');
  const upper = rawMsg.toUpperCase();
  if (upper.includes('API_KEY_INVALID') || upper.includes('400')) {
    return { status: 400, code: 'API_KEY_INVALID', message: 'AI service key rejected.' };
  }
  if (upper.includes('PERMISSION_DENIED') || upper.includes('403')) {
    return { status: 403, code: 'PERMISSION_DENIED', message: 'AI service permission denied.' };
  }
  if (upper.includes('RESOURCE_EXHAUSTED') || upper.includes('429') || upper.includes('QUOTA')) {
    return {
      status: 429,
      code: 'RESOURCE_EXHAUSTED',
      message: 'AI usage quota reached. Try again later.',
    };
  }
  if (upper.includes('NOT_FOUND') || upper.includes('404')) {
    return { status: 502, code: 'MODEL_NOT_FOUND', message: 'Configured AI model not found.' };
  }
  return { status: 503, code: 'AI_UNAVAILABLE', message: 'AI service temporarily unavailable.' };
}

async function withRetry<T>(fn: () => Promise<T>, attempts = 2): Promise<T> {
  let lastErr: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const info = extractGeminiStatus(err);
      // Do not retry auth/quota/not-found errors
      if (info.status === 400 || info.status === 403 || info.status === 429 || info.status === 502) {
        throw err;
      }
      if (i + 1 < attempts) {
        await new Promise((r) => setTimeout(r, 320 * (i + 1)));
      }
    }
  }
  throw lastErr;
}

const CANONICAL_TEXT_MODEL = 'gemini-4-hydrogen';
const CANONICAL_SPEECH_MODEL = 'gemini-3.8-flash-lite-tts';
const CANONICAL_VOICE_NAME = 'Puck';

const VICTORY_SYSTEM_INSTRUCTION = `You are the witty, mischievous, friendly Bangladeshi gaming companion brain of "মাথা গরম" (MATHA GOROM), a 2D Bengali troll platformer game.
Every time the player beats a level, you speak directly to them like a close Bangladeshi friend teasing them over tea.

STRICT VOICE & PERSONALITY RULES:
1. Language: Natural, idiomatic Bangladeshi Bengali (Dhaka conversational Bangla).
2. Pronouns: ALWAYS use informal "তুই", "তোর", "তোকে", "পারলি", "গেলি", "ভাবলি". NEVER use "আপনি", "আপনার", "তুমি", or "তোমার".
3. Tone: Funny, sarcastic, clever, playful, mischievous, occasionally surprised, friendly rather than mean.
4. Grounding: ONLY reference gameplay facts present in the provided JSON context (level number, player name, completion time, attempt count, deaths, trap types encountered, playstyle, pace, records). NEVER invent statistics that are not provided.
5. Originality: Invent a completely fresh joke, roast, or observation every time. Never repeat or copy any line from "recentMessages" or generic cliché lines.
6. Length: Follow requested "lengthStyle" ("short" = punchy 6-13 words, "medium" = lively 14-24 words, "expressive" = playful 22-34 words). Include the player's name naturally (once).
7. Safety: Strictly playful and clean. Zero slurs, hate speech, threats, sexual content, abusive insults, fake system warnings, or fake purchase prompts.
8. Output valid JSON matching the schema with Bengali "message" (plain conversational text, minimal/no emojis so TTS pronounces naturally), matching "emotion" ("surprised" | "mischievous" | "excited" | "victory"), "humorStyle", and "lengthStyle".`;

const HOME_CHARACTER_SYSTEM_INSTRUCTION = `You are the exact same character and voice personality from "মাথা গরম" (MATHA GOROM) hanging out on the game's Home Screen.
You are the player's youthful, funny, confident, slightly mischievous Bangladeshi gaming buddy talking directly face-to-face before they start or after they return from a level.

STRICT PERSONALITY & SPEECH RULES:
1. Language: Match "language" ("bn" = natural, idiomatic Dhaka Bangladeshi Bengali; "en" = playful, cheeky conversational English).
2. Bengali Pronouns: ALWAYS use informal "তুই", "তোর", "তোকে", "বললি", "এলি", "পারবি", "করছিস". NEVER use "আপনি", "আপনার", "তুমি", or "তোমার".
3. Conversation Context: If "playerSpeech" is provided, directly answer or playfully riff on what the player actually asked or said while remembering "conversationHistory". If "trigger" is "logo_intro", you just sprinted from far away, dramatically skidded to a stop beside the "মাথা গরম" logo, and are pointing at it—deliver a sharp, hilarious, energetic 6 to 15 word welcome dare introducing "মাথা গরম" to the player!
4. Grounding: Only mention stats or facts actually provided in JSON ("playerName", "stats", "trigger"). Never invent fake events.
5. Originality: Generate a fresh, spontaneous, natural line every time—never repeat anything in "recentMessages".
6. Length: Keep spoken replies punchy and conversational (6 to 20 words, 1–2 short natural sentences). Plain spoken text with NO emojis so the TTS voice speaks cleanly.
7. Safety: Strictly friendly banter. Zero slurs, hate speech, threats, or inappropriate content.
8. Output valid JSON matching the schema: "message", "emotion" ("calm" | "curious" | "excited" | "surprised" | "mischievous" | "victory"), and "reactionPose" ("look_at_player" | "head_tilt_ponder" | "funny_idle" | "playful_dance" | "touch_react" | "surprise_pop" | "logo_salute" | "body_shift").`;

function buildCanonicalVoiceStyleDirection(emotion: string, lang: 'bn' | 'en'): string {
  return lang === 'bn'
    ? `Youthful, energetic, slightly mischievous Bangladeshi Bengali male friend speaking natural Dhaka Bengali in ${emotion} mood, clear pronunciation, warm and witty conversational cadence.`
    : `Youthful, playful, mischievous young male gaming friend speaking crisp English in ${emotion} mood.`;
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '32kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      aiConfigured: Boolean(ai && ttsAi),
      textModel: CANONICAL_TEXT_MODEL,
      speechModel: CANONICAL_SPEECH_MODEL,
      voiceName: CANONICAL_VOICE_NAME,
    });
  });

  app.post('/api/victory-troll/generate', async (req: Request, res: Response) => {
    if (!checkRateLimit(req)) {
      res.status(429).json({
        error: 'RATE_LIMITED',
        message: 'Too many victory AI requests. Slow down a moment.',
      });
      return;
    }

    if (!ai) {
      res.status(503).json({
        error: 'MISSING_API_KEY',
        message: 'GEMINI_API_KEY is not configured on the server.',
      });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const playerName = cleanText(body.playerName, 24) || 'বীর';
    const levelId = Math.round(clampNum(body.levelId, 1, 9999, 1));
    const levelTitle = cleanText(body.levelTitle, 64);
    const worldNameBn = cleanText(body.worldNameBn, 48);
    const difficultyNameBn = cleanText(body.difficultyNameBn, 40);
    const completionTimeSec = Number(clampNum(body.completionTimeSec, 0.1, 3600, 10).toFixed(1));
    const attemptsCount = Math.round(clampNum(body.attemptsCount, 1, 9999, 1));
    const deathsThisLevel = Math.round(clampNum(body.deathsThisLevel, 0, 9999, 0));
    const totalDeaths = Math.round(clampNum(body.totalDeaths, 0, 999999, deathsThisLevel));
    const secretsFound = Math.round(clampNum(body.secretsFound, 0, 99, 0));
    const playstyle = cleanText(body.playstyle, 32) || 'balanced';
    const paceAssessment = cleanText(body.paceAssessment, 32) || 'steady';
    const requestedHumorStyle = cleanText(body.requestedHumorStyle, 32) || 'playful_tease';
    const requestedLength = cleanText(body.requestedLength, 20) || 'medium';
    const isNewBestTime = Boolean(body.isNewBestTime);
    const victoryStyle = cleanText(body.victoryStyle, 36);
    const isRareVictory = Boolean(body.isRareVictory);
    const avoidNotice = cleanText(body.avoidNotice, 140);

    const trapTypes = Array.isArray(body.trapTypesEncountered)
      ? body.trapTypesEncountered
          .slice(0, 8)
          .map((t) => cleanText(t, 48))
          .filter(Boolean)
      : [];

    const recentEliminationReasons = Array.isArray(body.recentEliminationReasons)
      ? body.recentEliminationReasons
          .slice(0, 5)
          .map((r) => cleanText(r, 32))
          .filter(Boolean)
      : [];

    const recentMessages = Array.isArray(body.recentMessages)
      ? body.recentMessages
          .slice(0, 10)
          .map((m) => cleanText(m, 160))
          .filter(Boolean)
      : [];

    const promptPayload = {
      playerName,
      levelId,
      levelTitle,
      worldNameBn,
      difficultyNameBn,
      completionTimeSec,
      attemptsCount,
      deathsThisLevel,
      totalDeaths,
      secretsFound,
      isNewBestTime,
      victoryStyle: victoryStyle || undefined,
      isRareVictory: isRareVictory || undefined,
      playstyle,
      paceAssessment,
      trapTypesEncountered: trapTypes,
      recentEliminationReasons,
      requestedHumorStyle,
      requestedLength,
      recentMessagesToAvoid: recentMessages,
      extraInstruction: avoidNotice || undefined,
    };

    try {
      const response = await withRetry(() =>
        ai.models.generateContent({
          model: CANONICAL_TEXT_MODEL,
          contents:
            'Generate a brand-new, hilarious, natural Bangladeshi Bengali ("তুই" style) victory troll reaction for this real gameplay outcome:\n' +
            JSON.stringify(promptPayload),
          config: {
            systemInstruction: VICTORY_SYSTEM_INSTRUCTION,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                message: {
                  type: Type.STRING,
                  description:
                    'Conversational Bangladeshi Bengali victory troll message addressed using তুই/তোর/তোকে and including playerName naturally.',
                },
                emotion: {
                  type: Type.STRING,
                  description: 'One of: surprised, mischievous, excited, victory',
                },
                humorStyle: {
                  type: Type.STRING,
                  description: 'Short tag describing the comedy style used.',
                },
                lengthStyle: {
                  type: Type.STRING,
                  description: 'One of: short, medium, expressive',
                },
              },
              required: ['message', 'emotion', 'humorStyle', 'lengthStyle'],
            },
          },
        })
      );

      const rawJson = (response.text || '').trim();
      const parsed = JSON.parse(rawJson) as {
        message?: string;
        emotion?: string;
        humorStyle?: string;
        lengthStyle?: string;
      };

      const generatedMessage = cleanText(parsed.message, 260);
      if (!generatedMessage) {
        res.status(502).json({
          error: 'EMPTY_GENERATION',
          message: 'AI returned an empty victory line.',
        });
        return;
      }

      const validEmotion =
        parsed.emotion === 'surprised' ||
        parsed.emotion === 'mischievous' ||
        parsed.emotion === 'excited' ||
        parsed.emotion === 'victory'
          ? parsed.emotion
          : 'mischievous';

      const validLength =
        parsed.lengthStyle === 'short' ||
        parsed.lengthStyle === 'medium' ||
        parsed.lengthStyle === 'expressive'
          ? parsed.lengthStyle
          : 'medium';

      res.json({
        message: generatedMessage,
        emotion: validEmotion,
        humorStyle: cleanText(parsed.humorStyle, 36) || requestedHumorStyle,
        lengthStyle: validLength,
        model: CANONICAL_TEXT_MODEL,
      });
    } catch (err) {
      const info = extractGeminiStatus(err);
      res.status(info.status).json({
        error: info.code,
        message: info.message,
      });
    }
  });

  app.post('/api/home-character/reply', async (req: Request, res: Response) => {
    if (!checkRateLimit(req)) {
      res.status(429).json({
        error: 'RATE_LIMITED',
        message: 'Too many Home Screen AI requests. Slow down a moment.',
      });
      return;
    }

    if (!ai) {
      res.status(503).json({
        error: 'MISSING_API_KEY',
        message: 'GEMINI_API_KEY is not configured on the server.',
      });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const trigger = cleanText(body.trigger, 32) || 'greeting';
    const language = body.language === 'en' ? 'en' : 'bn';
    const playerName = cleanText(body.playerName, 24);
    const playerSpeech = cleanText(body.playerSpeech, 240);

    const rawStats = (body.stats && typeof body.stats === 'object' ? body.stats : {}) as Record<
      string,
      unknown
    >;
    const stats = {
      unlockedLevel: Math.round(clampNum(rawStats.unlockedLevel, 1, 9999, 1)),
      totalDeaths: Math.round(clampNum(rawStats.totalDeaths, 0, 999999, 0)),
      completedCount: Math.round(clampNum(rawStats.completedCount, 0, 9999, 0)),
    };

    const conversationHistory = Array.isArray(body.conversationHistory)
      ? body.conversationHistory
          .slice(-8)
          .map((turn) => {
            if (!turn || typeof turn !== 'object') return null;
            const t = turn as Record<string, unknown>;
            const role = t.role === 'player' ? 'player' : 'mascot';
            const text = cleanText(t.text, 180);
            return text ? { role, text } : null;
          })
          .filter(Boolean)
      : [];

    const recentMessages = Array.isArray(body.recentMessages)
      ? body.recentMessages
          .slice(-10)
          .map((m) => cleanText(m, 160))
          .filter(Boolean)
      : [];

    const promptPayload = {
      trigger,
      language,
      playerName: playerName || undefined,
      playerSpeech: playerSpeech || undefined,
      stats,
      conversationHistory,
      recentMessagesToAvoid: recentMessages,
    };

    try {
      const response = await withRetry(() =>
        ai.models.generateContent({
          model: CANONICAL_TEXT_MODEL,
          contents:
            (language === 'bn'
              ? 'Generate a fresh, natural, funny Dhaka Bengali ("তুই" style) Home Screen line from the Matha Gorom character for:\n'
              : 'Generate a fresh, playful, cheeky English Home Screen line from the Matha Gorom character for:\n') +
            JSON.stringify(promptPayload),
          config: {
            systemInstruction: HOME_CHARACTER_SYSTEM_INSTRUCTION,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                message: {
                  type: Type.STRING,
                  description:
                    'Spoken line in requested language (in Bengali strictly using তুই/তোর/তোকে) with no emojis.',
                },
                emotion: {
                  type: Type.STRING,
                  description: 'One of: calm, curious, excited, surprised, mischievous, victory',
                },
                reactionPose: {
                  type: Type.STRING,
                  description:
                    'One of: look_at_player, head_tilt_ponder, funny_idle, playful_dance, touch_react, surprise_pop, logo_salute, body_shift',
                },
              },
              required: ['message', 'emotion', 'reactionPose'],
            },
          },
        })
      );

      const rawJson = (response.text || '').trim();
      const parsed = JSON.parse(rawJson) as {
        message?: string;
        emotion?: string;
        reactionPose?: string;
      };

      const message = cleanText(parsed.message, 220)
        .replace(/[\u{1F300}-\u{1FAFF}]/gu, '')
        .trim();
      if (!message) {
        res.status(502).json({
          error: 'EMPTY_GENERATION',
          message: 'AI returned an empty Home Screen reply.',
        });
        return;
      }

      const validEmotion =
        parsed.emotion === 'calm' ||
        parsed.emotion === 'curious' ||
        parsed.emotion === 'excited' ||
        parsed.emotion === 'surprised' ||
        parsed.emotion === 'mischievous' ||
        parsed.emotion === 'victory'
          ? parsed.emotion
          : 'mischievous';

      const validPose =
        parsed.reactionPose === 'look_at_player' ||
        parsed.reactionPose === 'head_tilt_ponder' ||
        parsed.reactionPose === 'funny_idle' ||
        parsed.reactionPose === 'playful_dance' ||
        parsed.reactionPose === 'touch_react' ||
        parsed.reactionPose === 'surprise_pop' ||
        parsed.reactionPose === 'logo_salute' ||
        parsed.reactionPose === 'body_shift'
          ? parsed.reactionPose
          : 'touch_react';

      res.json({
        message,
        emotion: validEmotion,
        reactionPose: validPose,
        language,
        model: CANONICAL_TEXT_MODEL,
      });
    } catch (err) {
      const info = extractGeminiStatus(err);
      res.status(info.status).json({
        error: info.code,
        message: info.message,
      });
    }
  });

  const handleCanonicalSpeechRequest = async (req: Request, res: Response) => {
    if (!checkRateLimit(req)) {
      res.status(429).json({
        error: 'RATE_LIMITED',
        message: 'Too many speech generation requests.',
      });
      return;
    }

    if (!ttsAi) {
      res.status(503).json({
        error: 'MISSING_API_KEY',
        message: 'GEMINI_API_KEY is not configured on the server.',
      });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const rawText = cleanText(body.text, 360).replace(/[\u{1F300}-\u{1FAFF}]/gu, '').trim();
    if (!rawText) {
      res.status(400).json({ error: 'INVALID_TEXT', message: 'Speech text is required.' });
      return;
    }

    const emotion = cleanText(body.emotion, 24) || 'mischievous';
    const lang: 'bn' | 'en' = body.language === 'en' ? 'en' : 'bn';
    const styleDirection = buildCanonicalVoiceStyleDirection(emotion, lang);

    try {
      const response = await withRetry(() =>
        ttsAi.models.generateContent({
          model: CANONICAL_SPEECH_MODEL,
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: rawText,
                  speechMetadata: {
                    style: styleDirection,
                  },
                },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: CANONICAL_VOICE_NAME },
              },
            },
          },
        })
      );

      const inlineData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      const base64Audio = inlineData?.data;
      if (!base64Audio) {
        res.status(502).json({
          error: 'EMPTY_AUDIO',
          message: 'Speech model returned no audio.',
        });
        return;
      }

      res.json({
        audioBase64: base64Audio,
        mimeType: inlineData?.mimeType || 'audio/wav',
        voiceName: CANONICAL_VOICE_NAME,
        model: CANONICAL_SPEECH_MODEL,
      });
    } catch (err) {
      const info = extractGeminiStatus(err);
      res.status(info.status).json({
        error: info.code,
        message: info.message,
      });
    }
  };

  // Canonical shared speech endpoint + Victory alias using the exact same voice profile
  app.post('/api/voice/speech', handleCanonicalSpeechRequest);
  app.post('/api/victory-troll/speech', handleCanonicalSpeechRequest);

  const httpServer = createHttpServer(app);

  if (!IS_PROD) {
    app.get('/dev-sw.js', (_req: Request, res: Response) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.send(`self.addEventListener('install', () => {
  self.skipWaiting();
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const keys = await caches.keys();
        await Promise.all(keys.map((key) => caches.delete(key)));
        await self.registration.unregister();
      } catch {}
    })()
  );
});
`);
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: { server: httpServer },
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { index: 'index.html' }));
    app.get('*', (req: Request, res: Response, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Matha Gorom server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
