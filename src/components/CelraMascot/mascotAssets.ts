import frame01 from '../../assets/mascot/frame-01.png';
import frame02 from '../../assets/mascot/frame-02.png';
import frame03 from '../../assets/mascot/frame-03.png';
import frame04 from '../../assets/mascot/frame-04.png';
import frame05 from '../../assets/mascot/frame-05.png';
import frame06 from '../../assets/mascot/frame-06.png';
import frame07 from '../../assets/mascot/frame-07.png';
import frame08 from '../../assets/mascot/frame-08.png';
import frame09 from '../../assets/mascot/frame-09.png';
import frame10 from '../../assets/mascot/frame-10.png';
import frame11 from '../../assets/mascot/frame-11.png';
import frame12 from '../../assets/mascot/frame-12.png';
import frame13 from '../../assets/mascot/frame-13.png';
import frame14 from '../../assets/mascot/frame-14.png';
import frame15 from '../../assets/mascot/frame-15.png';
import frame16 from '../../assets/mascot/frame-16.png';
import frame17 from '../../assets/mascot/frame-17.png';
import frame18 from '../../assets/mascot/frame-18.png';
import frame19 from '../../assets/mascot/frame-19.png';
import frame20 from '../../assets/mascot/frame-20.png';

export type MascotFrameId =
  | 1
  | 2
  | 3
  | 4
  | 5
  | 6
  | 7
  | 8
  | 9
  | 10
  | 11
  | 12
  | 13
  | 14
  | 15
  | 16
  | 17
  | 18
  | 19
  | 20;

export interface MascotFrameStep {
  frame: MascotFrameId;
  durationMs: number;
}

/**
 * 20 frame tách nền đồng nhất kích thước (200x216):
 * - Nhóm A (1–10): Biểu cảm & chớp mắt.
 * - Nhóm B (11–15): Cử chỉ chào thân thiện.
 * - Nhóm bổ sung (16–20): Nhìn trái/phải, nhìn sách và nghiêng đầu.
 */
export const MASCOT_FRAME_ASSETS: Record<MascotFrameId, string> = {
  1: frame01,
  2: frame02,
  3: frame03,
  4: frame04,
  5: frame05,
  6: frame06,
  7: frame07,
  8: frame08,
  9: frame09,
  10: frame10,
  11: frame11,
  12: frame12,
  13: frame13,
  14: frame14,
  15: frame15,
  16: frame16,
  17: frame17,
  18: frame18,
  19: frame19,
  20: frame20,
};

export const MASCOT_IDLE_BASE_FRAME: MascotFrameId = 3;
export const MASCOT_THINKING_BASE_FRAME: MascotFrameId = 10;

// Chuỗi chớp mắt tự nhiên (Nhóm A) dùng cho IDLE: chớp 2 mắt hoặc nháy nhẹ rồi về frame 3
export const MASCOT_BLINK_VARIANTS: MascotFrameStep[][] = [
  [
    { frame: 9, durationMs: 70 },
    { frame: 8, durationMs: 110 },
    { frame: 9, durationMs: 70 },
    { frame: 3, durationMs: 0 },
  ],
  [
    { frame: 4, durationMs: 75 },
    { frame: 5, durationMs: 115 },
    { frame: 2, durationMs: 85 },
    { frame: 3, durationMs: 0 },
  ],
  [
    { frame: 7, durationMs: 95 },
    { frame: 8, durationMs: 95 },
    { frame: 3, durationMs: 0 },
  ],
];

// Chuỗi chào 1 lần khi mở khung chat hoặc đủ 60s trong IDLE (Nhóm B): vẫy cánh 2–3 nhịp, kết hợp cười chào rồi hạ về IDLE
export const MASCOT_GREETING_SEQUENCE: MascotFrameStep[] = [
  { frame: 11, durationMs: 240 },
  { frame: 13, durationMs: 240 },
  { frame: 14, durationMs: 290 },
  { frame: 13, durationMs: 230 },
  { frame: 15, durationMs: 250 },
  { frame: 13, durationMs: 230 },
  { frame: 11, durationMs: 220 },
  { frame: 12, durationMs: 290 },
];

// Chuỗi chớp mắt tập trung rất nhẹ khi THINKING (Nhóm A: giữ ổn định tại frame 10)
export const MASCOT_THINKING_BLINK_SEQUENCE: MascotFrameStep[] = [
  { frame: 9, durationMs: 75 },
  { frame: 8, durationMs: 105 },
  { frame: 9, durationMs: 75 },
  { frame: 10, durationMs: 0 },
];

// Chuỗi phản hồi vui vẻ thân thiện khi AI trả lời xong (kết hợp Nhóm A & 12 thân thiện)
export const MASCOT_RESPONDING_SEQUENCE: MascotFrameStep[] = [
  { frame: 6, durationMs: 220 },
  { frame: 8, durationMs: 300 },
  { frame: 12, durationMs: 380 },
  { frame: 2, durationMs: 260 },
  { frame: 6, durationMs: 200 },
];

// =====================================================================
// BỘ ANIMATION ĐỘC LẬP KHI Ở NGOÀI KHUNG CHAT (KHÔNG ẢNH HƯỞNG BÊN TRONG CHAT)
// =====================================================================

// Chào tự động mỗi 60 giây bên ngoài khung chat (Nhóm B: 11–15, kết thúc hạ tay về 3)
export const MASCOT_OUTSIDE_GREETING_SEQUENCE: MascotFrameStep[] = [
  { frame: 11, durationMs: 260 },
  { frame: 13, durationMs: 260 },
  { frame: 14, durationMs: 320 },
  { frame: 13, durationMs: 250 },
  { frame: 15, durationMs: 260 },
  { frame: 11, durationMs: 240 },
  { frame: 12, durationMs: 320 },
  { frame: 3, durationMs: 0 },
];

// Các tổ hợp biểu cảm tự nhiên ngoài khung chat (chớp mắt, nháy mắt, cười, nhìn 2 bên, nhìn sách, nghiêng đầu)
export const MASCOT_OUTSIDE_EXPRESSION_POOL: Array<{
  weight: number;
  steps: MascotFrameStep[];
}> = [
  // Chớp hai mắt tự nhiên
  {
    weight: 28,
    steps: [
      { frame: 9, durationMs: 70 },
      { frame: 8, durationMs: 115 },
      { frame: 9, durationMs: 70 },
      { frame: 3, durationMs: 0 },
    ],
  },
  // Chớp mắt nhẹ nhàng biến thể
  {
    weight: 14,
    steps: [
      { frame: 4, durationMs: 75 },
      { frame: 5, durationMs: 115 },
      { frame: 2, durationMs: 85 },
      { frame: 3, durationMs: 0 },
    ],
  },
  // Nháy một mắt thân thiện
  {
    weight: 12,
    steps: [
      { frame: 1, durationMs: 260 },
      { frame: 3, durationMs: 0 },
    ],
  },
  {
    weight: 8,
    steps: [
      { frame: 7, durationMs: 260 },
      { frame: 3, durationMs: 0 },
    ],
  },
  // Nhắm hai mắt cười nhẹ
  {
    weight: 12,
    steps: [
      { frame: 8, durationMs: 380 },
      { frame: 2, durationMs: 260 },
      { frame: 3, durationMs: 0 },
    ],
  },
  // Đưa mắt nhìn sang hai bên (trái -> chính diện -> phải -> chính diện)
  {
    weight: 18,
    steps: [
      { frame: 16, durationMs: 650 },
      { frame: 3, durationMs: 240 },
      { frame: 17, durationMs: 650 },
      { frame: 3, durationMs: 0 },
    ],
  },
  // Nhìn xuống quyển sách rồi nhìn lên
  {
    weight: 16,
    steps: [
      { frame: 18, durationMs: 920 },
      { frame: 3, durationMs: 0 },
    ],
  },
  // Nghiêng đầu nhẹ sang trái và phải (frame đầu tách riêng, chân và thân giữ nguyên)
  {
    weight: 14,
    steps: [
      { frame: 19, durationMs: 680 },
      { frame: 3, durationMs: 240 },
      { frame: 20, durationMs: 680 },
      { frame: 3, durationMs: 0 },
    ],
  },
  // Cử động đầu & cơ thể nhẹ nhàng giữa các tư thế đứng cầm sách
  {
    weight: 10,
    steps: [
      { frame: 6, durationMs: 420 },
      { frame: 10, durationMs: 420 },
      { frame: 6, durationMs: 360 },
      { frame: 3, durationMs: 0 },
    ],
  },
];

export function pickRandomOutsideExpression(): MascotFrameStep[] {
  const totalWeight = MASCOT_OUTSIDE_EXPRESSION_POOL.reduce((acc, item) => acc + item.weight, 0);
  let r = Math.random() * totalWeight;
  for (const item of MASCOT_OUTSIDE_EXPRESSION_POOL) {
    r -= item.weight;
    if (r <= 0) return item.steps;
  }
  return MASCOT_OUTSIDE_EXPRESSION_POOL[0].steps;
}

export function pickRandomOutsideExpressionExcluding(
  excludedIndex: number | null,
): { index: number; steps: MascotFrameStep[] } {
  const totalWeight = MASCOT_OUTSIDE_EXPRESSION_POOL.reduce((acc, item) => acc + item.weight, 0);

  for (let attempt = 0; attempt < MASCOT_OUTSIDE_EXPRESSION_POOL.length; attempt += 1) {
    let r = Math.random() * totalWeight;
    for (let index = 0; index < MASCOT_OUTSIDE_EXPRESSION_POOL.length; index += 1) {
      const item = MASCOT_OUTSIDE_EXPRESSION_POOL[index];
      r -= item.weight;
      if (r <= 0) {
        if (index !== excludedIndex) {
          return { index, steps: item.steps };
        }
        break;
      }
    }
  }

  const fallbackIndex = MASCOT_OUTSIDE_EXPRESSION_POOL.findIndex((_, index) => index !== excludedIndex);
  return {
    index: fallbackIndex,
    steps: MASCOT_OUTSIDE_EXPRESSION_POOL[fallbackIndex].steps,
  };
}

let preloadStarted = false;
const preloadedImages: HTMLImageElement[] = [];

/**
 * Tải trước toàn bộ frame mascot để tránh nhấp nháy khi chuyển trạng thái.
 */
export function preloadMascotAssets(): void {
  if (preloadStarted || typeof window === 'undefined' || typeof Image === 'undefined') {
    return;
  }
  preloadStarted = true;
  const frameIds = Object.keys(MASCOT_FRAME_ASSETS) as unknown as MascotFrameId[];
  for (const id of frameIds) {
    const img = new Image();
    img.decoding = 'async';
    img.src = MASCOT_FRAME_ASSETS[id];
    preloadedImages.push(img);
  }
}
