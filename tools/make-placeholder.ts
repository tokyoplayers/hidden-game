// 本番イラストができるまでの仮背景を生成し、タイル分割してステージに配置する。
// 同時に「背景 → タイル分割 → WebP化 → stage.json出力」の加工手順の検証も兼ねる。
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRng } from '../src/core/rng';
import type { BackgroundTile, StageDef } from '../src/core/types';

const W = 4096, H = 3072, TILE = 2048;
const OUT = join(import.meta.dirname, '..', 'public', 'stages', 'antique_shop');
const rng = createRng('placeholder-antique-shop');

const palette = ['#7a3b2e', '#a0643c', '#c79a52', '#556b4a', '#3d5a6c', '#8a6f9e', '#b5884a', '#6e2f2f', '#d8c39a', '#4c6e6a'];
const pick = () => rng.pick(palette);

function wallpaper(): string {
  let s = '';
  for (let y = 0; y < H; y += 160) {
    for (let x = (y / 160) % 2 ? 80 : 0; x < W; x += 160) {
      s += `<path d="M${x} ${y + 40} q20 -40 40 0 q-20 40 -40 0z" fill="#4a3426" opacity=".35"/>`;
    }
  }
  return s;
}

function shelfObjects(y: number, x0: number, x1: number): string {
  let s = '';
  let x = x0 + 20;
  while (x < x1 - 60) {
    const kind = rng.int(0, 6);
    const c = pick();
    if (kind === 0) { // 本の列
      const n = rng.int(3, 9);
      for (let i = 0; i < n && x < x1 - 40; i++) {
        const bw = rng.range(28, 50), bh = rng.range(150, 230);
        s += `<rect x="${x}" y="${y - bh}" width="${bw}" height="${bh}" fill="${pick()}" stroke="#1a110b" stroke-width="3"/>`;
        s += `<rect x="${x + 6}" y="${y - bh + 20}" width="${bw - 12}" height="8" fill="#e8d29a" opacity=".7"/>`;
        x += bw + 2;
      }
    } else if (kind === 1) { // 瓶
      const bw = rng.range(60, 100), bh = rng.range(140, 220);
      s += `<rect x="${x}" y="${y - bh}" width="${bw}" height="${bh}" rx="24" fill="${c}" opacity=".85" stroke="#1a110b" stroke-width="4"/>`;
      s += `<rect x="${x + bw / 2 - 14}" y="${y - bh - 50}" width="28" height="60" fill="${c}" stroke="#1a110b" stroke-width="4"/>`;
      s += `<rect x="${x + 12}" y="${y - bh + 20}" width="12" height="${bh * 0.6}" rx="6" fill="#fff" opacity=".35"/>`;
      x += bw;
    } else if (kind === 2) { // 箱
      const bw = rng.range(120, 220), bh = rng.range(80, 170);
      s += `<rect x="${x}" y="${y - bh}" width="${bw}" height="${bh}" fill="${c}" stroke="#1a110b" stroke-width="4"/>`;
      s += `<rect x="${x}" y="${y - bh}" width="${bw}" height="18" fill="#000" opacity=".2"/>`;
      x += bw;
    } else if (kind === 3) { // 壺
      const r = rng.range(50, 85);
      s += `<ellipse cx="${x + r}" cy="${y - r}" rx="${r}" ry="${r * 0.95}" fill="${c}" stroke="#1a110b" stroke-width="4"/>`;
      s += `<rect x="${x + r * 0.6}" y="${y - r * 2.15}" width="${r * 0.8}" height="${r * 0.4}" fill="${c}" stroke="#1a110b" stroke-width="4"/>`;
      x += r * 2;
    } else if (kind === 4) { // 置時計
      const r = rng.range(55, 80);
      s += `<rect x="${x}" y="${y - r * 2.6}" width="${r * 2}" height="${r * 2.6}" rx="12" fill="#5b3a22" stroke="#1a110b" stroke-width="4"/>`;
      s += `<circle cx="${x + r}" cy="${y - r * 1.6}" r="${r * 0.75}" fill="#efe2c2" stroke="#1a110b" stroke-width="4"/>`;
      s += `<path d="M${x + r} ${y - r * 1.6} l0 -${r * 0.5} M${x + r} ${y - r * 1.6} l${r * 0.35} 0" stroke="#1a110b" stroke-width="5"/>`;
      x += r * 2;
    } else { // 皿
      const r = rng.range(70, 110);
      s += `<ellipse cx="${x + r}" cy="${y - r}" rx="${r}" ry="${r}" fill="#e9dcc0" stroke="#1a110b" stroke-width="4"/>`;
      s += `<ellipse cx="${x + r}" cy="${y - r}" rx="${r * 0.65}" ry="${r * 0.65}" fill="none" stroke="${c}" stroke-width="10"/>`;
      x += r * 2;
    }
    x += rng.range(10, 60);
  }
  return s;
}

function buildSvg(): string {
  const shelfYs = [700, 1180, 1660, 2140];
  let shelves = '';
  for (const y of shelfYs) {
    shelves += shelfObjects(y, 260, 3836);
    shelves += `<rect x="220" y="${y}" width="3656" height="46" fill="#6b4529" stroke="#1a110b" stroke-width="4"/>`;
    shelves += `<rect x="220" y="${y + 46}" width="3656" height="22" fill="#000" opacity=".25"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <radialGradient id="light" cx="0.22" cy="0.12" r="1.05">
      <stop offset="0" stop-color="#ffe2a8" stop-opacity=".55"/>
      <stop offset=".55" stop-color="#ffb860" stop-opacity=".08"/>
      <stop offset="1" stop-color="#000" stop-opacity=".55"/>
    </radialGradient>
    <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#4a2f1d"/><stop offset="1" stop-color="#22150d"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="#3a281c"/>
  ${wallpaper()}
  <rect x="180" y="160" width="3736" height="2060" fill="#2a1b12" stroke="#1a110b" stroke-width="8"/>
  ${shelves}
  <rect x="0" y="2380" width="${W}" height="${H - 2380}" fill="url(#floor)"/>
  <rect x="300" y="2300" width="3500" height="120" fill="#7a5132" stroke="#1a110b" stroke-width="6"/>
  <rect x="340" y="2420" width="3420" height="560" fill="#5a3a22" stroke="#1a110b" stroke-width="6"/>
  ${shelfObjects(2300, 340, 3760)}
  <rect width="${W}" height="${H}" fill="url(#light)"/>
  <text x="${W - 60}" y="${H - 50}" font-size="64" text-anchor="end" fill="#fff" opacity=".35" font-family="sans-serif">PLACEHOLDER</text>
</svg>`;
}

async function main() {
  mkdirSync(join(OUT, 'bg'), { recursive: true });
  const full = await sharp(Buffer.from(buildSvg())).png().toBuffer();

  const tiles: BackgroundTile[] = [];
  for (let ty = 0; ty < H; ty += TILE) {
    for (let tx = 0; tx < W; tx += TILE) {
      const w = Math.min(TILE, W - tx), h = Math.min(TILE, H - ty);
      const name = `bg/tile_${tx / TILE}_${ty / TILE}.webp`;
      await sharp(full).extract({ left: tx, top: ty, width: w, height: h })
        .webp({ quality: 82, effort: 5 }).toFile(join(OUT, name));
      tiles.push({ src: name, x: tx, y: ty, w, h });
    }
  }
  await sharp(full).resize(1024, 768).webp({ quality: 70 }).toFile(join(OUT, 'bg/preview.webp'));

  const stage: StageDef = {
    id: 'antique_shop',
    version: 1,
    name: 'アンティークショップ',
    size: { w: W, h: H },
    lightDir: [0.6, 0.8],
    background: { tiles, preview: 'bg/preview.webp' },
    foreground: [],
    slots: [],
  };
  writeFileSync(join(OUT, 'stage.json'), JSON.stringify(stage, null, 2) + '\n');
  console.log(`仮背景を生成しました: ${tiles.length}タイル → ${OUT}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
