import { Container, Graphics } from 'pixi.js';

interface Ripple { g: Graphics; t: number }

/** タップ位置に出る波紋（画面上の大きさはズーム倍率に関係なく一定） */
export class TapRipples {
  private list: Ripple[] = [];
  constructor(private readonly layer: Container) {}

  spawn(worldX: number, worldY: number, cameraScale: number, color = 0xffe7a8) {
    const g = new Graphics().circle(0, 0, 22).stroke({ width: 3, color, alpha: 1 });
    g.position.set(worldX, worldY);
    g.scale.set(1 / cameraScale);
    this.layer.addChild(g);
    this.list.push({ g, t: 0 });
  }

  update(dtMs: number, cameraScale: number) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const r = this.list[i];
      r.t += dtMs;
      const k = r.t / 350;
      if (k >= 1) {
        r.g.destroy();
        this.list.splice(i, 1);
        continue;
      }
      r.g.scale.set((0.6 + k * 0.9) / cameraScale);
      r.g.alpha = 1 - k;
    }
  }
}
