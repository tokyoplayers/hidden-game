/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { resolve } from 'node:path';

// GitHub Pages などサブパス配信時は BASE_PATH=/repo-name/ を指定する
const base = process.env.BASE_PATH ?? '/';

export default defineConfig({
  base,
  server: { host: true, port: 5173 },
  build: {
    target: 'safari15',
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        editor: resolve(import.meta.dirname, 'editor.html'),
      },
    },
  },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/*.png'],
      manifest: {
        name: 'かくれんぼ館 — アイテム探し',
        short_name: 'かくれんぼ館',
        lang: 'ja',
        start_url: base,
        scope: base,
        display: 'standalone',
        orientation: 'landscape',
        background_color: '#1b1410',
        theme_color: '#1b1410',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // プロトタイプ段階ではステージ素材もすべて事前キャッシュ（オフライン即プレイ）
        globPatterns: ['**/*.{js,css,html,png,webp,json,mp3,m4a}'],
        globIgnores: ['editor.html', '**/editor-*.js', '**/eruda-*.js'],
        maximumFileSizeToCacheInBytes: 12 * 1024 * 1024,
        navigateFallback: `${base}index.html`,
        navigateFallbackDenylist: [/editor/],
      },
    }),
  ],
  test: { include: ['tests/**/*.test.ts'] },
});
