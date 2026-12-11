import type { DoorDef, HazardDef, PlatformDef } from './types';

export const STREAM_CHUNK_WIDTH = 640;
export const CHUNK_PRELOAD_LOOKAHEAD = 2; // Pre-activate 2 neighbor chunks (~1280px) ahead/behind

export interface ManagedPlatformBounds {
  id: string;
  kind: PlatformDef['kind'];
  x: number;
  y: number;
  w: number;
  h: number;
  origX: number;
  origY: number;
  vx?: number;
  vy?: number;
  dx?: number;
  dy?: number;
  pivotX?: number;
  pivotY?: number;
  orbitRadiusX?: number;
  broken: boolean;
  active: boolean;
  isPhasedOut?: boolean;
  revealed: boolean;
  activateOnTriggerId?: string;
  appearOnTriggerId?: string;
  chunkMin: number;
  chunkMax: number;
  essential?: boolean;
}

export interface ManagedHazardBounds {
  id: string;
  kind: HazardDef['kind'];
  x: number;
  y: number;
  w: number;
  h: number;
  origX: number;
  origY: number;
  moveRangeX?: number;
  minX?: number;
  maxX?: number;
  chunkMin: number;
  chunkMax: number;
}

export interface WorldVisibilityWindow {
  minActiveChunk: number;
  maxActiveChunk: number;
  cameraMinChunk: number;
  cameraMaxChunk: number;
  playerChunk: number;
  essentialActiveCount: number;
}

export type IntegritySeverity = 'warn' | 'recovered' | 'critical';

export interface WorldIntegrityEvent {
  timestampMs: number;
  elapsedSec: number;
  code:
    | 'NAN_COORDINATE_RECOVERY'
    | 'CAMERA_OUT_OF_BOUNDS'
    | 'MISSING_ESSENTIAL_PLATFORM'
    | 'DUPLICATE_ENTITY_PRUNED'
    | 'RENDER_FRAME_RECOVERY'
    | 'EMPTY_VIEWPORT_GUARD'
    | 'CHUNK_RELOAD_RECOVERED';
  severity: IntegritySeverity;
  cause: string;
  action: string;
}

export interface SafeGroundedPoint {
  x: number;
  y: number;
}

export function isFiniteNumber(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n);
}

export function sanitizeFinite(n: unknown, fallback: number): number {
  return typeof n === 'number' && Number.isFinite(n) ? n : fallback;
}

export function computePlatformChunkSpan(p: {
  x: number;
  w: number;
  origX?: number;
  dx?: number;
  kind: PlatformDef['kind'];
  pivotX?: number;
  orbitRadiusX?: number;
}): { chunkMin: number; chunkMax: number } {
  const baseOrigX = sanitizeFinite(p.origX, p.x);
  const curX = sanitizeFinite(p.x, baseOrigX);
  const width = Math.max(8, sanitizeFinite(p.w, 64));

  let spanMinX = Math.min(curX, baseOrigX, baseOrigX + sanitizeFinite(p.dx, 0));
  let spanMaxX = Math.max(
    curX + width,
    baseOrigX + width,
    baseOrigX + width + sanitizeFinite(p.dx, 0)
  );

  if (p.kind === 'rotating') {
    const pivot = sanitizeFinite(p.pivotX, baseOrigX);
    const rx = Math.abs(sanitizeFinite(p.orbitRadiusX, 75));
    spanMinX = Math.min(spanMinX, pivot - rx - width);
    spanMaxX = Math.max(spanMaxX, pivot + rx + width);
  }

  return {
    chunkMin: Math.floor(spanMinX / STREAM_CHUNK_WIDTH),
    chunkMax: Math.floor(spanMaxX / STREAM_CHUNK_WIDTH),
  };
}

export function computeHazardChunkSpan(h: {
  x: number;
  w: number;
  origX?: number;
  moveRangeX?: number;
  minX?: number;
  maxX?: number;
}): { chunkMin: number; chunkMax: number } {
  const baseX = sanitizeFinite(h.origX, h.x);
  const curX = sanitizeFinite(h.x, baseX);
  const w = Math.max(4, sanitizeFinite(h.w, 28));
  const moveRange = sanitizeFinite(h.moveRangeX, 0);
  const minBound = sanitizeFinite(h.minX, baseX);
  const maxBound = sanitizeFinite(h.maxX, baseX + w);

  const spanMinX = Math.min(curX, baseX, baseX + moveRange, minBound);
  const spanMaxX = Math.max(curX + w, baseX + w, baseX + w + moveRange, maxBound);

  return {
    chunkMin: Math.floor(spanMinX / STREAM_CHUNK_WIDTH),
    chunkMax: Math.floor(spanMaxX / STREAM_CHUNK_WIDTH),
  };
}

/**
 * Guarantees essential level geometry stays active, neighboring chunks pre-load
 * smoothly before player entry, and dynamic objects update their chunk bounds
 * so nothing disappears unexpectedly when moving or zooming.
 */
export class WorldMapVisibilityManager {
  private lastWindow: WorldVisibilityWindow = {
    minActiveChunk: -1,
    maxActiveChunk: 3,
    cameraMinChunk: 0,
    cameraMaxChunk: 2,
    playerChunk: 0,
    essentialActiveCount: 0,
  };

  markEssentialPlatforms<T extends ManagedPlatformBounds>(
    platforms: T[],
    spawn: { x: number; y: number },
    doors: Array<Pick<DoorDef, 'x' | 'y' | 'w' | 'h' | 'isFake'>>
  ): void {
    for (const p of platforms) {
      const supportsSpawn =
        p.x <= spawn.x + 80 && p.x + p.w >= spawn.x - 40 && Math.abs(p.y - (spawn.y + 32)) <= 90;
      const supportsDoor = doors.some(
        (d) =>
          p.x <= d.x + d.w + 80 &&
          p.x + p.w >= d.x - 80 &&
          Math.abs(p.y - (d.y + d.h)) <= 80
      );
      const isCoreTerrain = p.kind === 'solid' && !p.activateOnTriggerId && !p.appearOnTriggerId;
      p.essential = isCoreTerrain || supportsSpawn || supportsDoor;
    }
  }

  computeWindow(
    camX: number,
    viewportWidth: number,
    playerX: number,
    worldWidth: number
  ): WorldVisibilityWindow {
    const safeCamX = sanitizeFinite(camX, 0);
    const safePlayerX = sanitizeFinite(playerX, 0);
    const safeWorldW = Math.max(viewportWidth, sanitizeFinite(worldWidth, viewportWidth));

    const cameraMinChunk = Math.floor(Math.max(0, safeCamX) / STREAM_CHUNK_WIDTH);
    const cameraMaxChunk = Math.floor(
      Math.min(safeWorldW, safeCamX + viewportWidth) / STREAM_CHUNK_WIDTH
    );
    const playerChunk = Math.floor(Math.max(0, safePlayerX) / STREAM_CHUNK_WIDTH);

    // Activate union of camera chunks + player chunk + bidirectional preload buffer
    const minActiveChunk = Math.min(cameraMinChunk, playerChunk) - CHUNK_PRELOAD_LOOKAHEAD;
    const maxActiveChunk = Math.max(cameraMaxChunk, playerChunk) + CHUNK_PRELOAD_LOOKAHEAD;

    this.lastWindow = {
      minActiveChunk,
      maxActiveChunk,
      cameraMinChunk,
      cameraMaxChunk,
      playerChunk,
      essentialActiveCount: this.lastWindow.essentialActiveCount,
    };
    return this.lastWindow;
  }

  isEntityInActiveWindow(
    chunkMin: number,
    chunkMax: number,
    win: WorldVisibilityWindow,
    isEssential = false
  ): boolean {
    if (isEssential) {
      // Essential solid terrain within wide neighborhood or active corridor stays locked loaded
      return chunkMax >= win.minActiveChunk - 1 && chunkMin <= win.maxActiveChunk + 1;
    }
    return chunkMax >= win.minActiveChunk && chunkMin <= win.maxActiveChunk;
  }

  syncDynamicChunkBounds<T extends ManagedPlatformBounds>(platforms: T[], hazards: ManagedHazardBounds[]): void {
    let essentialActive = 0;
    for (const p of platforms) {
      if (
        p.kind === 'moving' ||
        p.kind === 'rotating' ||
        p.kind === 'teleport' ||
        p.kind === 'morphing_wall' ||
        p.kind === 'mimic_platform'
      ) {
        const span = computePlatformChunkSpan(p);
        p.chunkMin = span.chunkMin;
        p.chunkMax = span.chunkMax;
      }
      if (p.essential && !p.broken) {
        essentialActive += 1;
      }
    }
    for (const h of hazards) {
      if (h.kind === 'pop_spike' || h.kind === 'moving_spike' || h.kind === 'boss_sweeper') {
        const span = computeHazardChunkSpan(h);
        h.chunkMin = span.chunkMin;
        h.chunkMax = span.chunkMax;
      }
    }
    this.lastWindow.essentialActiveCount = essentialActive;
  }

  getLastWindow(): WorldVisibilityWindow {
    return this.lastWindow;
  }
}

/**
 * Monitors terrain, camera, coordinates, chunk integrity, and render stability.
 * Performs targeted non-destructive recovery without resetting level progress.
 */
export class WorldIntegrityMonitor {
  private events: WorldIntegrityEvent[] = [];
  private maxEvents = 36;
  private consecutiveRenderFailures = 0;
  private emptyViewportFrames = 0;

  private pushEvent(
    elapsedSec: number | undefined,
    code: WorldIntegrityEvent['code'],
    severity: IntegritySeverity,
    cause: string,
    action: string
  ): void {
    const safeSec = isFiniteNumber(elapsedSec) ? elapsedSec : 0;
    // Avoid flooding identical warnings every frame
    const prev = this.events[this.events.length - 1];
    if (prev && prev.code === code && safeSec - prev.elapsedSec < 2.0) {
      return;
    }
    this.events.push({
      timestampMs: Date.now(),
      elapsedSec: Number(safeSec.toFixed(2)),
      code,
      severity,
      cause,
      action,
    });
    if (this.events.length > this.maxEvents) {
      this.events.shift();
    }
  }

  getEvents(): WorldIntegrityEvent[] {
    return this.events;
  }

  clearEvents(): void {
    this.events = [];
    this.consecutiveRenderFailures = 0;
    this.emptyViewportFrames = 0;
  }

  /**
   * Ensures no duplicate entity IDs and no invalid negative/NaN geometry exists.
   */
  sanitizeEntityLists<TPlat extends ManagedPlatformBounds, THaz extends ManagedHazardBounds>(
    platforms: TPlat[],
    hazards: THaz[],
    elapsedSec: number
  ): { platforms: TPlat[]; hazards: THaz[]; prunedDuplicates: number } {
    const seenPlats = new Set<string>();
    const cleanPlats: TPlat[] = [];
    let prunedDuplicates = 0;

    for (const p of platforms) {
      if (seenPlats.has(p.id)) {
        prunedDuplicates += 1;
        continue;
      }
      seenPlats.add(p.id);
      if (!isFiniteNumber(p.x)) p.x = sanitizeFinite(p.origX, 0);
      if (!isFiniteNumber(p.y)) p.y = sanitizeFinite(p.origY, 460);
      if (!isFiniteNumber(p.w) || p.w <= 0) p.w = 64;
      if (!isFiniteNumber(p.h) || p.h <= 0) p.h = 22;
      if (!isFiniteNumber(p.vx)) p.vx = 0;
      if (!isFiniteNumber(p.vy)) p.vy = 0;
      if (p.essential && !p.activateOnTriggerId && !p.appearOnTriggerId && !p.active) {
        p.active = true;
      }
      cleanPlats.push(p);
    }

    const seenHaz = new Set<string>();
    const cleanHaz: THaz[] = [];
    for (const h of hazards) {
      if (seenHaz.has(h.id)) {
        prunedDuplicates += 1;
        continue;
      }
      seenHaz.add(h.id);
      if (!isFiniteNumber(h.x)) h.x = sanitizeFinite(h.origX, 0);
      if (!isFiniteNumber(h.y)) h.y = sanitizeFinite(h.origY, 440);
      if (!isFiniteNumber(h.w) || h.w <= 0) h.w = 28;
      if (!isFiniteNumber(h.h) || h.h <= 0) h.h = 20;
      cleanHaz.push(h);
    }

    if (prunedDuplicates > 0) {
      this.pushEvent(
        elapsedSec,
        'DUPLICATE_ENTITY_PRUNED',
        'warn',
        `Detected ${prunedDuplicates} duplicate entity IDs after transition/stitching`,
        'Deduplicated entity registry while preserving active geometry'
      );
    }

    return { platforms: cleanPlats, hazards: cleanHaz, prunedDuplicates };
  }

  /**
   * Guards camera and player scalars against NaN/Infinity poisoning that causes isInView()
   * to cull 100% of world platforms or break canvas transforms.
   */
  verifyAndRecoverScalars(params: {
    elapsedSec?: number;
    px: number;
    py: number;
    pvx: number;
    pvy: number;
    camX: number;
    camY: number;
    cameraZoom: number;
    targetZoom: number;
    scaleX: number;
    scaleY: number;
    worldWidth: number;
    worldHeight: number;
    viewportWidth: number;
    viewportHeight: number;
    safePoint: SafeGroundedPoint;
  }): {
    px: number;
    py: number;
    pvx: number;
    pvy: number;
    camX: number;
    camY: number;
    cameraZoom: number;
    targetZoom: number;
    scaleX: number;
    scaleY: number;
    recovered: boolean;
  } {
    const maxCamX = Math.max(0, params.worldWidth - params.viewportWidth);
    const maxCamY = Math.max(0, params.worldHeight - params.viewportHeight);
    let recovered = false;

    let px = params.px;
    let py = params.py;
    let pvx = params.pvx;
    let pvy = params.pvy;

    if (!isFiniteNumber(px) || !isFiniteNumber(py) || !isFiniteNumber(pvx) || !isFiniteNumber(pvy)) {
      px = params.safePoint.x;
      py = params.safePoint.y;
      pvx = 0;
      pvy = 0;
      recovered = true;
      this.pushEvent(
        params.elapsedSec,
        'NAN_COORDINATE_RECOVERY',
        'critical',
        'Non-finite player position/velocity detected',
        'Restored player to last verified grounded position'
      );
    }

    let camX = params.camX;
    let camY = params.camY;
    let cameraZoom = params.cameraZoom;
    let targetZoom = params.targetZoom;

    if (
      !isFiniteNumber(camX) ||
      !isFiniteNumber(camY) ||
      camX < -200 ||
      camX > maxCamX + 200 ||
      camY < -200 ||
      camY > maxCamY + 200
    ) {
      camX = Math.max(0, Math.min(maxCamX, px - params.viewportWidth * 0.35));
      camY = Math.max(0, Math.min(maxCamY, py - params.viewportHeight * 0.55));
      recovered = true;
      this.pushEvent(
        params.elapsedSec,
        'CAMERA_OUT_OF_BOUNDS',
        'critical',
        'Camera coordinates drifted out of finite world bounds',
        'Re-anchored camera smoothly inside clamped world viewport'
      );
    } else {
      camX = Math.max(0, Math.min(maxCamX, camX));
      camY = Math.max(0, Math.min(maxCamY, camY));
    }

    if (!isFiniteNumber(cameraZoom) || cameraZoom < 0.5 || cameraZoom > 2.2) {
      cameraZoom = 1;
      recovered = true;
    }
    if (!isFiniteNumber(targetZoom) || targetZoom < 0.5 || targetZoom > 2.2) {
      targetZoom = 1;
    }

    const scaleX = isFiniteNumber(params.scaleX) && params.scaleX > 0.2 ? params.scaleX : 1;
    const scaleY = isFiniteNumber(params.scaleY) && params.scaleY > 0.2 ? params.scaleY : 1;

    return {
      px,
      py,
      pvx,
      pvy,
      camX,
      camY,
      cameraZoom,
      targetZoom,
      scaleX,
      scaleY,
      recovered,
    };
  }

  /**
   * Detects if active playable chunks lost essential solid terrain and recovers missing
   * platforms cleanly from the authoritative level definition without duplicating entities.
   */
  verifyActiveViewportPlatforms<TPlat extends ManagedPlatformBounds>(params: {
    elapsedSec: number;
    camX: number;
    camY: number;
    viewportWidth: number;
    viewportHeight: number;
    playerX: number;
    playerY: number;
    runtimePlatforms: TPlat[];
    authoritativeSource: PlatformDef[];
    createRuntimePlatform: (def: PlatformDef) => TPlat;
  }): boolean {
    const {
      elapsedSec,
      camX,
      camY,
      viewportWidth,
      viewportHeight,
      runtimePlatforms,
      authoritativeSource,
      createRuntimePlatform,
    } = params;

    // Count non-broken visible platforms inside or near the camera viewport
    let visibleCount = 0;
    for (const p of runtimePlatforms) {
      if (p.broken || !p.active) continue;
      if (p.kind === 'invisible_block' && !p.revealed) continue;
      if (
        p.x + p.w >= camX - 180 &&
        p.x <= camX + viewportWidth + 180 &&
        p.y + p.h >= camY - 180 &&
        p.y <= camY + viewportHeight + 180
      ) {
        visibleCount += 1;
      }
    }

    if (visibleCount > 0) {
      this.emptyViewportFrames = 0;
      return false;
    }

    this.emptyViewportFrames += 1;
    if (this.emptyViewportFrames < 3) return false;

    // Attempt targeted non-destructive recovery of missing authoritative platforms in viewport
    const existingIds = new Set(runtimePlatforms.map((p) => p.id));
    let restored = 0;

    for (const src of authoritativeSource) {
      if (
        src.x + src.w >= camX - 320 &&
        src.x <= camX + viewportWidth + 320
      ) {
        const existing = runtimePlatforms.find((r) => r.id === src.id);
        if (!existing && !existingIds.has(src.id)) {
          const rebuilt = createRuntimePlatform(src);
          rebuilt.essential = true;
          runtimePlatforms.push(rebuilt);
          existingIds.add(src.id);
          restored += 1;
        } else if (existing && existing.kind === 'solid' && (!existing.active || existing.broken)) {
          existing.active = true;
          existing.broken = false;
          existing.revealed = true;
          existing.x = existing.origX;
          existing.y = existing.origY;
          restored += 1;
        }
      }
    }

    if (restored > 0) {
      this.emptyViewportFrames = 0;
      this.pushEvent(
        elapsedSec,
        'CHUNK_RELOAD_RECOVERED',
        'recovered',
        'Viewport reported zero visible terrain platforms',
        `Restored ${restored} essential terrain platforms in active viewport`
      );
      return true;
    }

    this.pushEvent(
      elapsedSec,
      'EMPTY_VIEWPORT_GUARD',
      'warn',
      'Camera viewport temporarily empty near open abyss',
      'Preserved world geometry; verified authoritative platform list'
    );
    return false;
  }

  recordRenderFailure(elapsedSec: number, error: unknown): number {
    this.consecutiveRenderFailures += 1;
    const msg = error instanceof Error ? error.message : String(error);
    this.pushEvent(
      elapsedSec,
      'RENDER_FRAME_RECOVERY',
      'critical',
      `Frame render/update exception: ${msg}`,
      'Reset canvas state and kept RAF loop alive'
    );
    return this.consecutiveRenderFailures;
  }

  recordRenderSuccess(): void {
    this.consecutiveRenderFailures = 0;
  }
}

/**
 * Reusable fixed-slot object pool to minimize GC spikes on Android during long play sessions.
 */
export class ReusableSlotPool<T extends { life: number }> {
  readonly items: T[] = [];
  private readonly maxCapacity: number;

  constructor(maxCapacity: number) {
    this.maxCapacity = Math.max(8, maxCapacity);
  }

  push(factoryOrAssign: (slot?: T) => T): void {
    if (this.items.length < this.maxCapacity) {
      this.items.push(factoryOrAssign(undefined));
      return;
    }
    // Overwrite oldest expiring item in-place (zero allocation when full!)
    let oldestIdx = 0;
    let lowestLife = this.items[0].life;
    for (let i = 1; i < this.items.length; i++) {
      if (this.items[i].life < lowestLife) {
        lowestLife = this.items[i].life;
        oldestIdx = i;
      }
    }
    this.items[oldestIdx] = factoryOrAssign(this.items[oldestIdx]);
  }

  swapRemove(index: number): void {
    const last = this.items.length - 1;
    if (index < last) {
      this.items[index] = this.items[last];
    }
    this.items.pop();
  }

  clear(): void {
    this.items.length = 0;
  }
}
