import './style.css';
// eval禁止の環境（厳しいセキュリティ設定のページ内など）でも動くようにする
import 'pixi.js/unsafe-eval';
import { Application } from 'pixi.js';
import { registerSW } from 'virtual:pwa-register';
import type { StageDef } from '../core/types';
import { Camera } from '../render/camera';
import { StageScene } from '../render/scene';
import { TapRipples } from '../render/effects/tapRipple';
import { debugEnabled, requestPersistentStorage, setupDebug, suppressBrowserGestures } from './platform';

const STAGE_ID = 'antique_shop';

async function boot() {
  suppressBrowserGestures();
  void setupDebug();
  void requestPersistentStorage();
  // 埋め込み環境（アーティファクト等）ではService Workerが使えないので、失敗しても続行する
  try { registerSW({ immediate: true }); } catch { /* オフライン機能なしで動作 */ }

  const stageEl = document.getElementById('stage')!;
  const app = new Application();
  await app.init({
    width: stageEl.clientWidth,
    height: stageEl.clientHeight,
    resolution: Math.min(window.devicePixelRatio || 1, 2),
    autoDensity: true,
    antialias: false,
    backgroundColor: 0x1b1410,
    preference: 'webgl',
    powerPreference: 'high-performance',
  });
  stageEl.appendChild(app.canvas);

  const stageBase = new URL(`${import.meta.env.BASE_URL}stages/${STAGE_ID}/`, location.href).href;
  const def: StageDef = await (await fetch(new URL('stage.json', stageBase))).json();

  const scene = new StageScene(def, stageBase);
  app.stage.addChild(scene.world);

  const camera = new Camera(scene.world, def.size.w, def.size.h, app.canvas);
  const ripples = new TapRipples(scene.fx);
  camera.onTap = (e) => ripples.spawn(e.worldX, e.worldY, camera.scale);

  const resize = () => {
    const w = stageEl.clientWidth, h = stageEl.clientHeight;
    app.renderer.resize(w, h);
    camera.setView(w, h);
  };
  new ResizeObserver(resize).observe(stageEl);
  resize();

  const { full } = await scene.load();
  document.getElementById('loading')!.classList.add('done');
  full.catch((err) => console.error('高解像度タイルの読み込みに失敗', err));

  document.getElementById('bar')!.innerHTML =
    '<span class="placeholder">ここに探すアイテムが並びます（プロトタイプ P1：背景表示・ピンチ／ドラッグ確認）</span>';

  const fpsEl = document.getElementById('fps')!;
  fpsEl.hidden = !debugEnabled;
  let acc = 0, frames = 0;
  app.ticker.add((t) => {
    camera.update(t.deltaMS);
    ripples.update(t.deltaMS, camera.scale);
    if (debugEnabled) {
      acc += t.deltaMS; frames++;
      if (acc >= 500) {
        fpsEl.textContent =
          `${Math.round((frames * 1000) / acc)} fps\n` +
          `zoom ×${(camera.scale / camera.minScale).toFixed(2)}\n` +
          `dpr ${app.renderer.resolution}`;
        acc = 0; frames = 0;
      }
    }
  });
}

boot().catch((err) => {
  console.error(err);
  const el = document.getElementById('loading');
  if (el) el.innerHTML = `<p>起動に失敗しました</p><pre style="white-space:pre-wrap;font-size:12px">${String(err)}</pre>`;
});
