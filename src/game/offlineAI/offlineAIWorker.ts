/// <reference lib="webworker" />

export type OfflineWorkerRequest =
  | { id: number; type: 'probe_local_models' }
  | { id: number; type: 'unload_temp_context' };

export interface OfflineWorkerResponse {
  id: number;
  type: 'probe_result' | 'unloaded';
  localGgufPresent: boolean;
  localVoskBnPresent: boolean;
  localVoskEnPresent: boolean;
  reasonBn: string;
}

const OPFS_MODEL_FILENAME = 'matha-gorom-local-q4.gguf';

async function checkOpfsModel(): Promise<boolean> {
  try {
    const storage = (self as unknown as { navigator?: { storage?: { getDirectory?: () => Promise<FileSystemDirectoryHandle> } } }).navigator?.storage;
    if (!storage?.getDirectory) return false;
    const root = await storage.getDirectory();
    await root.getFileHandle(OPFS_MODEL_FILENAME);
    return true;
  } catch {
    return false;
  }
}

async function checkBundledLocalOnly(path: string): Promise<boolean> {
  // Strictly allow ONLY same-origin local asset probes (zero remote URLs ever!)
  if (!path.startsWith('/')) return false;
  try {
    const res = await fetch(path, { method: 'HEAD', cache: 'only-if-cached' });
    return res.ok;
  } catch {
    try {
      const res = await fetch(path, { method: 'HEAD' });
      const contentType = res.headers.get('content-type') || '';
      // Avoid Vite SPA index.html fallback false positive
      return res.ok && !contentType.includes('text/html');
    } catch {
      return false;
    }
  }
}

self.onmessage = async (event: MessageEvent<OfflineWorkerRequest>) => {
  const msg = event.data;
  if (!msg) return;

  if (msg.type === 'unload_temp_context') {
    const out: OfflineWorkerResponse = {
      id: msg.id,
      type: 'unloaded',
      localGgufPresent: false,
      localVoskBnPresent: false,
      localVoskEnPresent: false,
      reasonBn: 'অস্থায়ী AI মেমোরি পরিষ্কার করা হয়েছে।',
    };
    self.postMessage(out);
    return;
  }

  if (msg.type === 'probe_local_models') {
    const opfsFound = await checkOpfsModel();
    const bundledGguf =
      opfsFound ||
      (await checkBundledLocalOnly('/models/qwen2.5-0.5b-instruct-q4_k_m.gguf')) ||
      (await checkBundledLocalOnly('/models/smollm2-135m-instruct-q4_k_m.gguf'));
    const voskBn = await checkBundledLocalOnly('/models/vosk-bn/conf/model.conf');
    const voskEn = await checkBundledLocalOnly('/models/vosk-en/conf/model.conf');

    const out: OfflineWorkerResponse = {
      id: msg.id,
      type: 'probe_result',
      localGgufPresent: bundledGguf,
      localVoskBnPresent: voskBn,
      localVoskEnPresent: voskEn,
      reasonBn: bundledGguf
        ? 'লোকাল কোয়ান্টাইজড GGUF মডেল পাওয়া গেছে।'
        : 'লোকাল LLM ওজন (.gguf) ডিভাইসে লোড নেই — সীমিত অফলাইন ডায়ালগ মোড চলছে।',
    };
    self.postMessage(out);
  }
};
