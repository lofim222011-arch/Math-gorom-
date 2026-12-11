package com.mathagorom.game.offline;

import android.content.Context;
import android.content.res.AssetManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * OfflineAIPlugin — Capacitor bridge for local quantized GGUF inference (llama.cpp JNI).
 * Zero network calls, off-UI single-threaded executor, and explicit context release.
 */
@CapacitorPlugin(name = "OfflineAI")
public class OfflineAIPlugin extends Plugin {
    private static final String MODEL_ASSET_SUBDIR = "models";
    private final ExecutorService aiExecutor = Executors.newSingleThreadExecutor();
    private volatile boolean modelLoaded = false;
    private volatile String activeModelName = "";
    private volatile long nativeCtxPtr = 0L;

    @PluginMethod
    public void getStatus(PluginCall call) {
        aiExecutor.execute(() -> {
            Context ctx = getContext();
            boolean voskBnReady = assetOrFileExists(ctx, "models/vosk-model-small-bn");
            boolean voskEnReady = assetOrFileExists(ctx, "models/vosk-model-small-en");
            File ggufFile = findBundledGguf(ctx);

            JSObject ret = new JSObject();
            ret.put("loaded", modelLoaded && nativeCtxPtr != 0L);
            ret.put("modelName", activeModelName);
            ret.put("voskBnReady", voskBnReady);
            ret.put("voskEnReady", voskEnReady);
            ret.put("ggufFound", ggufFile != null && ggufFile.exists());
            call.resolve(ret);
        });
    }

    @PluginMethod
    public void generateText(PluginCall call) {
        final String prompt = call.getString("prompt", "");
        final int maxTokens = call.getInt("maxTokens", 64);
        final float temperature = call.getFloat("temperature", 0.76f);

        if (!modelLoaded || nativeCtxPtr == 0L) {
            JSObject ret = new JSObject();
            ret.put("text", "");
            ret.put("error", "local_model_not_loaded");
            call.resolve(ret);
            return;
        }

        aiExecutor.execute(() -> {
            try {
                String output = nativeGenerate(nativeCtxPtr, prompt, maxTokens, temperature);
                JSObject ret = new JSObject();
                ret.put("text", output != null ? output.trim() : "");
                call.resolve(ret);
            } catch (Throwable t) {
                JSObject ret = new JSObject();
                ret.put("text", "");
                ret.put("error", "inference_failed");
                call.resolve(ret);
            }
        });
    }

    @PluginMethod
    public void releaseTempMemory(PluginCall call) {
        aiExecutor.execute(() -> {
            if (nativeCtxPtr != 0L) {
                try {
                    nativeClearKvCache(nativeCtxPtr);
                } catch (Throwable ignored) {
                }
            }
            call.resolve();
        });
    }

    private File findBundledGguf(Context ctx) {
        File modelDir = new File(ctx.getFilesDir(), MODEL_ASSET_SUBDIR);
        if (!modelDir.exists()) {
            modelDir.mkdirs();
        }
        String[] candidates = new String[] {
            "qwen2.5-0.5b-instruct-q4_k_m.gguf",
            "smollm2-135m-instruct-q4_k_m.gguf",
            "matha-gorom-local-q4.gguf"
        };
        for (String name : candidates) {
            File f = new File(modelDir, name);
            if (f.exists() && f.length() > 1024 * 1024) {
                return f;
            }
            if (copyAssetIfPresent(ctx.getAssets(), MODEL_ASSET_SUBDIR + "/" + name, f)) {
                return f;
            }
        }
        return null;
    }

    private boolean assetOrFileExists(Context ctx, String relPath) {
        File local = new File(ctx.getFilesDir(), relPath);
        if (local.exists()) return true;
        try {
            String[] list = ctx.getAssets().list(relPath);
            return list != null && list.length > 0;
        } catch (Exception e) {
            return false;
        }
    }

    private boolean copyAssetIfPresent(AssetManager am, String assetPath, File outFile) {
        try (InputStream in = am.open(assetPath);
             FileOutputStream out = new FileOutputStream(outFile)) {
            byte[] buf = new byte[16384];
            int n;
            while ((n = in.read(buf)) > 0) {
                out.write(buf, 0, n);
            }
            return outFile.exists();
        } catch (Exception e) {
            return false;
        }
    }

    // Native JNI stubs implemented when libllama_jni.so is packaged under jniLibs/
    private static native long nativeInitModel(String modelPath, int nThreads, int ctxSize);
    private static native String nativeGenerate(long ctxPtr, String prompt, int maxTokens, float temp);
    private static native void nativeClearKvCache(long ctxPtr);
}
