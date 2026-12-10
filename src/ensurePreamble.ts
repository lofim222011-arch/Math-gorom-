// Guarantees React Fast Refresh globals are initialized before any TSX component module
// evaluates in development, even if index.html came from an older browser or SW cache.
declare global {
  interface Window {
    $RefreshReg$?: (type: unknown, id: string) => void;
    $RefreshSig$?: () => (type: unknown) => unknown;
  }
}

if (import.meta.env.DEV && typeof window !== 'undefined' && !window.$RefreshReg$) {
  const refreshRuntimeUrl = '/@react-refresh';
  const mod = (await import(/* @vite-ignore */ refreshRuntimeUrl)) as {
    injectIntoGlobalHook?: (globalObject: Window) => void;
  };
  mod.injectIntoGlobalHook?.(window);
  window.$RefreshReg$ = () => {};
  window.$RefreshSig$ = () => (type) => type;
}

export {};
