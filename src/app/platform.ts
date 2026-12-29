// iPad Safari / ホーム画面アプリ向けの環境設定

/** Safari標準のピンチ拡大・ダブルタップ拡大・引っ張りスクロールを止める */
export function suppressBrowserGestures() {
  const prevent = (e: Event) => e.preventDefault();
  document.addEventListener('gesturestart', prevent);
  document.addEventListener('gesturechange', prevent);
  document.addEventListener('gestureend', prevent);
  document.addEventListener('dblclick', prevent);
  document.addEventListener('touchmove', prevent, { passive: false });
  document.addEventListener('contextmenu', prevent);
}

export function isStandalone(): boolean {
  return matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

/** 保存データ（プレイ履歴）をSafariに消されにくくする */
export async function requestPersistentStorage() {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) {
      await navigator.storage.persist();
    }
  } catch { /* 非対応環境では無視 */ }
}

export const debugEnabled =
  new URLSearchParams(location.search).has('debug') || localStorage.getItem('debug') === '1';

export async function setupDebug() {
  if (!debugEnabled) return;
  const { default: eruda } = await import('eruda');
  eruda.init();
}
