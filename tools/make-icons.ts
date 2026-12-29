// ホーム画面用アイコン（仮）を生成する
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const OUT = join(import.meta.dirname, '..', 'public', 'icons');

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs>
    <radialGradient id="bg" cx=".3" cy=".25" r=".9">
      <stop offset="0" stop-color="#6b4529"/><stop offset="1" stop-color="#1b1410"/>
    </radialGradient>
  </defs>
  <rect width="512" height="512" fill="url(#bg)"/>
  <circle cx="225" cy="220" r="110" fill="#fff3d6" fill-opacity=".15" stroke="#e0b25a" stroke-width="30"/>
  <path d="M305 300 L400 395" stroke="#e0b25a" stroke-width="44" stroke-linecap="round"/>
  <path d="M185 180 q25 -30 60 -20" stroke="#fff" stroke-width="14" stroke-linecap="round" fill="none" opacity=".7"/>
  <circle cx="380" cy="130" r="10" fill="#ffe7a8"/><circle cx="410" cy="175" r="6" fill="#ffe7a8"/>
  <circle cx="125" cy="380" r="7" fill="#ffe7a8"/>
</svg>`;

async function main() {
  mkdirSync(OUT, { recursive: true });
  const buf = Buffer.from(svg);
  await sharp(buf).resize(512, 512).png().toFile(join(OUT, 'icon-512.png'));
  await sharp(buf).resize(192, 192).png().toFile(join(OUT, 'icon-192.png'));
  await sharp(buf).resize(180, 180).png().toFile(join(OUT, 'apple-touch-icon.png'));
  console.log('アイコンを生成しました');
}

main().catch((e) => { console.error(e); process.exit(1); });
