import { Assets, Container, Sprite, Texture } from 'pixi.js';
import type { StageDef } from '../core/types';

/**
 * 描画レイヤー構成：
 *   world
 *    ├ background  … 背景タイル（最初は低解像度プレビュー → 高解像度タイルに差し替え）
 *    ├ items       … 探すアイテム・ダミー（zIndexで描画順序を制御）
 *    ├ foreground  … 前景・遮蔽レイヤー
 *    └ fx          … 粒子・タップ演出
 */
export class StageScene {
  readonly world = new Container();
  readonly background = new Container();
  readonly items = new Container({ sortableChildren: true });
  readonly foreground = new Container({ sortableChildren: true });
  readonly fx = new Container();

  constructor(readonly def: StageDef, private readonly baseUrl: string) {
    this.world.addChild(this.background, this.items, this.foreground, this.fx);
  }

  private url(rel: string) {
    return new URL(rel, this.baseUrl).href;
  }

  /** プレビューを表示した時点で resolve する。高解像度タイルは裏で読み込み続ける */
  async load(onProgress?: (p: number) => void): Promise<{ full: Promise<void> }> {
    const { def } = this;
    let preview: Sprite | null = null;
    if (def.background.preview) {
      const tex = await loadTex(this.url(def.background.preview));
      preview = new Sprite(tex);
      preview.width = def.size.w;
      preview.height = def.size.h;
      this.background.addChild(preview);
    }

    const full = (async () => {
      let done = 0;
      const tiles = await Promise.all(def.background.tiles.map(async (t) => {
        const tex = await loadTex(this.url(t.src));
        onProgress?.(++done / def.background.tiles.length);
        const s = new Sprite(tex);
        s.position.set(t.x, t.y);
        s.width = t.w; s.height = t.h;
        return s;
      }));
      this.background.addChild(...tiles);
      if (preview) {
        this.background.removeChild(preview);
        preview.destroy();
      }
      for (const fg of def.foreground) {
        const s = new Sprite(await loadTex(this.url(fg.src)));
        s.position.set(fg.x, fg.y);
        s.zIndex = fg.z;
        s.label = fg.id;
        this.foreground.addChild(s);
      }
    })();

    if (!preview) await full;
    return { full };
  }
}

async function loadTex(src: string): Promise<Texture> {
  // 縮小表示時のちらつき防止にミップマップを生成する
  return Assets.load<Texture>({ src, data: { autoGenerateMipmaps: true, scaleMode: 'linear' } });
}
