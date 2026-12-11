# MATHA GOROM — 100% Offline AI & Bangladeshi Voice Architecture

**Zero Internet Dependency:** All AI dialogue, Victory Troll generation, character memory, and voice output work completely offline with zero cloud APIs, zero microphone permissions, and zero external network requests.

---

## 1. Local AI Brain Options (Quantized, Low-End Android Compatible)

| Tier | Model | Quantization | RAM Usage | Best For |
|---|---|---|---|---|
| Ultra-Light (2–3 GB RAM) | `SmolLM2-135M-Instruct` | `Q4_K_M` (~105 MB) | ~210 MB | Budget Android phones |
| Balanced (4 GB+ RAM) | `Qwen2.5-0.5B-Instruct` | `Q4_K_M` (~385 MB) | ~520 MB | Better Bengali + Banglish chat |
| Built-in Zero-Asset Fallback | Offline Contextual Dialogue Brain | Native TypeScript | < 4 MB | Works immediately with zero external weights |

- **No Runtime Downloads:** `ALLOW_RUNTIME_MODEL_DOWNLOAD` is permanently `false`.
- **Android Packaging:** Place optional `.gguf` weights inside `offline-assets/models/` before building the APK; the build workflow bundles them into `android/app/src/main/assets/models/`.
- **Off-Thread Execution:** Inference runs off the main UI/game thread (`offlineAIWorker.ts` / single-threaded `OfflineAIPlugin.java` executor) and explicitly releases KV/temporary buffers after generation.

---

## 2. Premium Offline Bangladeshi Sweet Voice System

- **Preserved Voice Identity:** Authentic informal Bangladeshi Bengali (`"তুই"`, `"তোর"`, `"তোকে"`) Sweet Voice (`voiceId: 'Puck'`, `sweet-voice-bn-offline`) across all screens—warm, youthful, crisp, and natural without robotic `speechSynthesis` or external APIs.
- **100% Offline, Zero Online TTS API:**
  1. **Studio-Normalized Bundled Voice Pack:** Pre-generated Bengali + English MP3 clips (`public/audio/voices/{bn,en}/*.mp3`, 24kHz mono 48k, loudness-normalized to `-16.5 LUFS`, peak-limited to `-1.4 dB`) are precached locally by the service worker for instant Airplane Mode playback.
  2. **Zero Cloud Voice Requests & Zero Microphone Access:** Runtime network TTS calls (`/api/voice/speech`), generic OS `speechSynthesis`, and all microphone / `RECORD_AUDIO` permissions are completely excluded.
  3. **Android Low-Memory LRU Cache:** Compressed buffers capped at `1.2 MB` and decoded WebAudio PCM buffers capped at `4.0 MB` (`releaseDecodedCache()` on level teardown), paired with `6ms` fade-in and `22ms` fade-out gain ramps and single-channel anti-overlap locking.
- **Unified Across All Surfaces (`src/game/voice/BengaliVoiceManager.ts`):**
  - Home Screen AI Character & Conversations (`homeVoiceEngine.ts`, owner `'home'`)
  - Victory Troll System (`BengaliSpeechGenerator.ts`, owner `'victory'`)
  - Expressive Gameplay Reactions during **running, jumping, falling, winning, and losing** (`GameplayVoiceAdapter.ts` -> `soundEngine`, owner `'gameplay'`)
  - Cinematic Running Logo Intro (`CinematicLogoIntro.tsx`, owner `'intro'`) & Settings (`owner: 'settings'`)

---

## 3. Character Memory & Progress Reset

- Conversation history, learned preferences, and recent victory trolls persist locally via `OfflineMemoryStore.ts` alongside level progress in `localStorage`.
- Resetting progress from Settings safely resets unlocked levels, deaths, records, and character memory back to a clean slate.
