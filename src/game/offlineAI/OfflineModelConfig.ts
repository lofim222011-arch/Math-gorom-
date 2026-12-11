export type LocalModelTier = 'ultra_light' | 'recommended' | 'vosk_bn' | 'vosk_en';

export interface QuantizedModelSpec {
  id: string;
  tier: LocalModelTier;
  displayName: string;
  engine: 'llama.cpp-jni' | 'llama-wasm' | 'vosk-android';
  quantization: string;
  diskSizeMb: number;
  estimatedPeakRamMb: number;
  minDeviceRamGb: number;
  supportsBengali: boolean;
  supportsEnglish: boolean;
  supportsBanglish: boolean;
  bundledAssetPath: string;
  license: string;
}

export const OFFLINE_MODEL_SPECS: Record<LocalModelTier, QuantizedModelSpec> = {
  ultra_light: {
    id: 'smollm2-135m-instruct-q4_k_m',
    tier: 'ultra_light',
    displayName: 'SmolLM2-135M-Instruct (Q4_K_M)',
    engine: 'llama.cpp-jni',
    quantization: 'Q4_K_M (4-bit)',
    diskSizeMb: 98,
    estimatedPeakRamMb: 210,
    minDeviceRamGb: 2,
    supportsBengali: false,
    supportsEnglish: true,
    supportsBanglish: true,
    bundledAssetPath: '/models/smollm2-135m-instruct-q4_k_m.gguf',
    license: 'Apache-2.0',
  },
  recommended: {
    id: 'qwen2.5-0.5b-instruct-q4_k_m',
    tier: 'recommended',
    displayName: 'Qwen2.5-0.5B-Instruct (Q4_K_M)',
    engine: 'llama.cpp-jni',
    quantization: 'Q4_K_M (4-bit)',
    diskSizeMb: 398,
    estimatedPeakRamMb: 520,
    minDeviceRamGb: 3,
    supportsBengali: true,
    supportsEnglish: true,
    supportsBanglish: true,
    bundledAssetPath: '/models/qwen2.5-0.5b-instruct-q4_k_m.gguf',
    license: 'Apache-2.0',
  },
  vosk_bn: {
    id: 'vosk-model-small-bn-0.22',
    tier: 'vosk_bn',
    displayName: 'Vosk Small Bengali ASR (Offline)',
    engine: 'vosk-android',
    quantization: 'INT8 / Compact Graph',
    diskSizeMb: 45,
    estimatedPeakRamMb: 115,
    minDeviceRamGb: 2,
    supportsBengali: true,
    supportsEnglish: false,
    supportsBanglish: true,
    bundledAssetPath: '/models/vosk-bn/model.tar.gz',
    license: 'Apache-2.0',
  },
  vosk_en: {
    id: 'vosk-model-small-en-us-0.15',
    tier: 'vosk_en',
    displayName: 'Vosk Small English ASR (Offline)',
    engine: 'vosk-android',
    quantization: 'INT8 / Compact Graph',
    diskSizeMb: 40,
    estimatedPeakRamMb: 95,
    minDeviceRamGb: 2,
    supportsBengali: false,
    supportsEnglish: true,
    supportsBanglish: false,
    bundledAssetPath: '/models/vosk-en/model.tar.gz',
    license: 'Apache-2.0',
  },
};

export interface DeviceMemoryAssessment {
  deviceMemoryGb: number | null;
  hardwareConcurrency: number;
  isLowEndAndroid: boolean;
  recommendedTier: 'ultra_light' | 'recommended';
  maxSafeModelRamMb: number;
  summaryBn: string;
}

export function evaluateDeviceRamForLocalModel(): DeviceMemoryAssessment {
  const nav = typeof navigator !== 'undefined'
    ? (navigator as Navigator & { deviceMemory?: number })
    : undefined;
  const memGb = typeof nav?.deviceMemory === 'number' && Number.isFinite(nav.deviceMemory)
    ? nav.deviceMemory
    : null;
  const cores = typeof nav?.hardwareConcurrency === 'number' && Number.isFinite(nav.hardwareConcurrency)
    ? nav.hardwareConcurrency
    : 4;
  const isAndroid = typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent || '');

  const isLowEndAndroid =
    (memGb !== null && memGb <= 3) || (isAndroid && cores <= 4);

  const recommendedTier: 'ultra_light' | 'recommended' =
    memGb !== null && memGb < 3 ? 'ultra_light' : 'recommended';

  const maxSafeModelRamMb =
    memGb !== null ? Math.round(memGb * 1024 * 0.24) : isLowEndAndroid ? 320 : 620;

  const summaryBn =
    memGb !== null
      ? `ডিভাইস RAM ~${memGb} GB · নিরাপদ মডেল বাজেট ~${maxSafeModelRamMb} MB`
      : isLowEndAndroid
        ? 'লো-এন্ড Android মোড · হালকা কোয়ান্টাইজড মডেল প্রস্তাবিত (~210–520 MB RAM)'
        : 'লোকাল অন-ডিভাইস AI আর্কিটেকচার প্রস্তুত (Q4_K_M কোয়ান্টাইজড)';

  return {
    deviceMemoryGb: memGb,
    hardwareConcurrency: cores,
    isLowEndAndroid,
    recommendedTier,
    maxSafeModelRamMb,
    summaryBn,
  };
}

/** Strict runtime invariant: NEVER download models over the internet during gameplay. */
export const ALLOW_RUNTIME_MODEL_DOWNLOAD = false as const;
