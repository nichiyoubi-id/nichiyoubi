export type Rect = { x: number; y: number; w: number; h: number };
export type Shot = { src: string; top?: string; topH: number; w: number; h: number; bg: string; rects: Record<string, Rect> };
export type Screen =
  | { type: 'site'; shot: string }
  | { type: 'image'; shot: string }
  | { type: 'video'; src: string; from?: number; fit?: 'cover' | 'contain' }
  | { type: 'ui'; component: string; props: any };
export type Move =
  | { do: 'scroll'; at: number; rect: Rect }
  | { do: 'zoom'; at: number; rect: Rect; scale: number }
  | { do: 'highlight'; at: number; until: number; rect: Rect }
  | { do: 'click'; at: number; rect: Rect; after?: string }
  | { do: 'popup'; at: number; until: number; title: string; value?: string; note?: string; tone?: Tone; side?: 'kiri' | 'kanan' | 'tengah' }
  | { do: 'badge'; at: number; until: number; text: string; tone?: Tone }
  | { do: 'reset'; at: number };
export type Tone = 'cyan' | 'hijau' | 'merah' | 'kuning';
export type Scene = { id: string; start: number; end: number; label: string; screen: Screen; moves: Move[] };
export type Caption = { s: number; e: number; words: { w: string; s: number; e: number }[] };
export type Face = { w: number; h: number; cropW: number; keys: { t: number; x: number; y: number; cut?: 1 }[] };
export type Props = { fps: number; duration: number; video: string; brand: string; scenes: Scene[]; captions: Caption[]; face: Face; shots: Record<string, Shot> };
