import type { Container } from 'pixi.js';

export interface TapEvent {
  screenX: number; screenY: number;
  worldX: number; worldY: number;
}

export interface CameraStats {
  /** 最小倍率に対する最大到達倍率 */
  maxZoomRatio: number;
  /** 拡大状態（最小倍率の1.15倍以上）だった累計ミリ秒 */
  zoomedMs: number;
  pinchCount: number;
}

interface Tween {
  from: { x: number; y: number; s: number };
  to: { x: number; y: number; s: number };
  t: number; dur: number;
}

const TAP_MOVE_PX = 12;
const TAP_MAX_MS = 400;
const FRICTION_MS = 325; // iOSのスクロール慣性に近い減衰
const MAX_ZOOM = 4;      // 最小倍率（画面いっぱい）の何倍まで拡大できるか

/**
 * ピンチ・ドラッグ・慣性・タップ判定を担うカメラ。
 * Pixiのイベントではなく DOM の Pointer Events を直接使う（マルチタッチが安定し、オーバーヘッドも少ない）。
 */
export class Camera {
  x = 0; y = 0; scale = 1;
  minScale = 1; maxScale = MAX_ZOOM;
  onTap: ((e: TapEvent) => void) | null = null;
  /** カメラが動いたフレームで true。描画側の最適化に使う */
  changed = true;

  readonly stats: CameraStats = { maxZoomRatio: 1, zoomedMs: 0, pinchCount: 0 };

  private viewW = 1; private viewH = 1;
  private pointers = new Map<number, { x: number; y: number }>();
  private tapCandidate: { id: number; x: number; y: number; t: number } | null = null;
  private vx = 0; private vy = 0;
  private lastMoveT = 0;
  private pinching = false;
  private tween: Tween | null = null;

  constructor(
    private readonly world: Container,
    private readonly worldW: number,
    private readonly worldH: number,
    private readonly el: HTMLElement,
  ) {
    el.addEventListener('pointerdown', this.onDown);
    el.addEventListener('pointermove', this.onMove);
    el.addEventListener('pointerup', this.onUp);
    el.addEventListener('pointercancel', this.onUp);
    el.addEventListener('pointerleave', this.onUp);
    el.addEventListener('wheel', this.onWheel, { passive: false });
  }

  destroy() {
    this.el.removeEventListener('pointerdown', this.onDown);
    this.el.removeEventListener('pointermove', this.onMove);
    this.el.removeEventListener('pointerup', this.onUp);
    this.el.removeEventListener('pointercancel', this.onUp);
    this.el.removeEventListener('pointerleave', this.onUp);
    this.el.removeEventListener('wheel', this.onWheel);
  }

  setView(w: number, h: number) {
    const first = this.viewW === 1 && this.viewH === 1;
    // 画面中央にあったワールド座標を保つ
    const cx = (this.viewW / 2 - this.x) / this.scale;
    const cy = (this.viewH / 2 - this.y) / this.scale;
    const ratio = this.scale / this.minScale;
    this.viewW = w; this.viewH = h;
    this.minScale = Math.max(w / this.worldW, h / this.worldH); // cover: 余白を出さない
    this.maxScale = this.minScale * MAX_ZOOM;
    if (first) {
      this.scale = this.minScale;
      this.x = (w - this.worldW * this.scale) / 2;
      this.y = (h - this.worldH * this.scale) / 2;
    } else {
      this.scale = this.clampScale(this.minScale * ratio);
      this.x = w / 2 - cx * this.scale;
      this.y = h / 2 - cy * this.scale;
    }
    this.clamp();
    this.apply();
  }

  screenToWorld(sx: number, sy: number) {
    return { x: (sx - this.x) / this.scale, y: (sy - this.y) / this.scale };
  }

  /** ヒント演出などで使うアニメーション付き移動 */
  zoomTo(worldX: number, worldY: number, zoomRatio: number, durMs = 600) {
    const s = this.clampScale(this.minScale * zoomRatio);
    const to = { s, x: this.viewW / 2 - worldX * s, y: this.viewH / 2 - worldY * s };
    const clamped = this.clampPos(to.x, to.y, s);
    this.tween = { from: { x: this.x, y: this.y, s: this.scale }, to: { ...clamped, s }, t: 0, dur: durMs };
    this.vx = this.vy = 0;
  }

  update(dtMs: number) {
    if (this.tween) {
      const tw = this.tween;
      tw.t = Math.min(tw.dur, tw.t + dtMs);
      const k = easeInOut(tw.t / tw.dur);
      this.scale = tw.from.s + (tw.to.s - tw.from.s) * k;
      this.x = tw.from.x + (tw.to.x - tw.from.x) * k;
      this.y = tw.from.y + (tw.to.y - tw.from.y) * k;
      if (tw.t >= tw.dur) this.tween = null;
      this.apply();
    } else if (this.pointers.size === 0 && (Math.abs(this.vx) > 0.01 || Math.abs(this.vy) > 0.01)) {
      this.x += this.vx * dtMs;
      this.y += this.vy * dtMs;
      const decay = Math.exp(-dtMs / FRICTION_MS);
      this.vx *= decay; this.vy *= decay;
      const bx = this.x, by = this.y;
      this.clamp();
      if (this.x !== bx) this.vx = 0;
      if (this.y !== by) this.vy = 0;
      this.apply();
    }
    if (this.scale > this.minScale * 1.15) this.stats.zoomedMs += dtMs;
  }

  // ---- 入力 ----

  private onDown = (e: PointerEvent) => {
    this.el.setPointerCapture?.(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
    this.vx = this.vy = 0;
    this.tween = null;
    if (this.pointers.size === 1) {
      this.tapCandidate = { id: e.pointerId, x: e.offsetX, y: e.offsetY, t: performance.now() };
    } else {
      this.tapCandidate = null; // 2本指になったらタップではない
      if (!this.pinching) { this.pinching = true; this.stats.pinchCount++; }
    }
  };

  private onMove = (e: PointerEvent) => {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    const nx = e.offsetX, ny = e.offsetY;

    if (this.tapCandidate?.id === e.pointerId &&
        Math.hypot(nx - this.tapCandidate.x, ny - this.tapCandidate.y) > TAP_MOVE_PX) {
      this.tapCandidate = null;
    }

    if (this.pointers.size === 1) {
      const dx = nx - p.x, dy = ny - p.y;
      p.x = nx; p.y = ny;
      if (this.tapCandidate) return; // 微小な動きではまだパンしない
      this.x += dx; this.y += dy;
      const now = performance.now();
      const dt = Math.max(1, now - this.lastMoveT);
      this.lastMoveT = now;
      // 速度は指数平滑化（ブレを抑える）
      this.vx = this.vx * 0.6 + (dx / dt) * 0.4;
      this.vy = this.vy * 0.6 + (dy / dt) * 0.4;
    } else {
      const [a, b] = [...this.pointers.values()];
      const oldMid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const oldDist = Math.hypot(a.x - b.x, a.y - b.y);
      p.x = nx; p.y = ny;
      const newMid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const newDist = Math.hypot(a.x - b.x, a.y - b.y);
      if (oldDist > 0) {
        const w = this.screenToWorld(oldMid.x, oldMid.y);
        this.scale = this.clampScale(this.scale * (newDist / oldDist));
        this.x = newMid.x - w.x * this.scale;
        this.y = newMid.y - w.y * this.scale;
      }
    }
    this.clamp();
    this.apply();
  };

  private onUp = (e: PointerEvent) => {
    if (!this.pointers.has(e.pointerId)) return;
    this.pointers.delete(e.pointerId);
    const tc = this.tapCandidate;
    if (tc && tc.id === e.pointerId && e.type === 'pointerup' && performance.now() - tc.t < TAP_MAX_MS) {
      const w = this.screenToWorld(tc.x, tc.y);
      this.onTap?.({ screenX: tc.x, screenY: tc.y, worldX: w.x, worldY: w.y });
    }
    this.tapCandidate = null;
    if (this.pointers.size === 0) {
      this.pinching = false;
      // 指を止めてから離した場合は慣性をつけない
      if (performance.now() - this.lastMoveT > 80) this.vx = this.vy = 0;
    } else {
      this.vx = this.vy = 0;
    }
  };

  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const w = this.screenToWorld(e.offsetX, e.offsetY);
    this.scale = this.clampScale(this.scale * Math.exp(-e.deltaY * 0.0015));
    this.x = e.offsetX - w.x * this.scale;
    this.y = e.offsetY - w.y * this.scale;
    this.clamp();
    this.apply();
  };

  // ---- 補助 ----

  private clampScale(s: number) {
    return Math.min(this.maxScale, Math.max(this.minScale, s));
  }

  private clampPos(x: number, y: number, s: number) {
    const ww = this.worldW * s, wh = this.worldH * s;
    return {
      x: ww <= this.viewW ? (this.viewW - ww) / 2 : Math.min(0, Math.max(this.viewW - ww, x)),
      y: wh <= this.viewH ? (this.viewH - wh) / 2 : Math.min(0, Math.max(this.viewH - wh, y)),
    };
  }

  private clamp() {
    const c = this.clampPos(this.x, this.y, this.scale);
    this.x = c.x; this.y = c.y;
  }

  private apply() {
    this.world.position.set(this.x, this.y);
    this.world.scale.set(this.scale);
    this.changed = true;
    const r = this.scale / this.minScale;
    if (r > this.stats.maxZoomRatio) this.stats.maxZoomRatio = r;
  }
}

function easeInOut(t: number) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}
