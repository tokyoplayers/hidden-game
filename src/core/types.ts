// データ形式の唯一の定義元。ゲーム・編集ツール・ビルドツールで共有する。

export interface Size { w: number; h: number }

export interface BackgroundTile {
  /** stage.json からの相対パス */
  src: string;
  x: number; y: number; w: number; h: number;
}

export interface ForegroundLayer {
  id: string;
  src: string;
  x: number; y: number;
  z: number;
}

export interface Slot {
  id: string;
  x: number; y: number;
  categories: string[];
  scale: [number, number];
  rotation: [number, number];
  z: number;
  occluder?: string;
  baseDifficulty: number;
  tint?: string;
  shadow?: 'none' | 'contact';
}

export interface StageDef {
  id: string;
  version: number;
  name: string;
  size: Size;
  /** 光源の方向（正規化ベクトル、影の向きに使う） */
  lightDir: [number, number];
  background: {
    tiles: BackgroundTile[];
    /** 全体を縮小した低解像度版（先行表示用） */
    preview?: string;
  };
  foreground: ForegroundLayer[];
  slots: Slot[];
}

export interface ItemDef {
  id: string;
  name: string;
  categories: string[];
  src: string;
  hitmap?: string;
  /** ステージ座標系での基準サイズ */
  baseSize: Size;
  similarGroup?: string;
}

export type DifficultyLevel = 'beginner' | 'intermediate' | 'advanced' | 'expert';
