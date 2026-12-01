import { create } from 'zustand';
import type { MascotFrameId } from '../components/CelraMascot/mascotAssets';

export type MascotAnimationState =
  | 'IDLE'
  | 'GREETING'
  | 'THINKING'
  | 'RESPONDING'
  | 'HIDDEN';

export interface MascotSafeArea {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

interface MascotState {
  safeArea: MascotSafeArea;
  setSafeArea: (safeArea: MascotSafeArea) => void;
  mascotState: MascotAnimationState;
  stateRunId: number;
  chatFrame: MascotFrameId;
  setChatFrame: (frame: MascotFrameId, expectedRunId: number) => void;
  onChatOpened: () => void;
  onChatClosed: () => void;
  onQuestionSent: () => void;
  onResponseReceived: () => void;
  triggerInsideIdleGreeting: () => void;
  completeMascotCycle: (expectedState: MascotAnimationState, expectedRunId: number) => void;
}

// Mặc định an toàn cho các trang không có Sidebar (Home, Login, ...).
const DEFAULT_SAFE_AREA: MascotSafeArea = {
  top: 84,
  right: 16,
  bottom: 16,
  left: 16,
};

/**
 * Quản lý vùng an toàn và máy trạng thái animation mascot CELRA theo sự kiện người dùng:
 * Mở chat -> GREETING -> IDLE
 * Gửi câu hỏi -> THINKING -> AI trả lời -> RESPONDING -> IDLE
 * Đóng chat -> HIDDEN (hủy mọi animation đang chạy)
 */
export const useMascotStore = create<MascotState>((set) => ({
  safeArea: DEFAULT_SAFE_AREA,
  setSafeArea: (safeArea) => set({ safeArea }),
  mascotState: 'IDLE',
  stateRunId: 0,
  chatFrame: 3,
  setChatFrame: (frame, expectedRunId) =>
    set((s) => (s.stateRunId === expectedRunId ? { chatFrame: frame } : s)),
  onChatOpened: () =>
    set((s) => ({
      mascotState: 'GREETING',
      chatFrame: 11,
      stateRunId: s.stateRunId + 1,
    })),
  onChatClosed: () =>
    set((s) => ({
      mascotState: 'HIDDEN',
      chatFrame: 3,
      stateRunId: s.stateRunId + 1,
    })),
  onQuestionSent: () =>
    set((s) => ({
      mascotState: 'THINKING',
      chatFrame: 10,
      stateRunId: s.stateRunId + 1,
    })),
  onResponseReceived: () =>
    set((s) => {
      if (s.mascotState === 'HIDDEN') {
        return s;
      }
      return {
        mascotState: 'RESPONDING',
        chatFrame: 6,
        stateRunId: s.stateRunId + 1,
      };
    }),
  triggerInsideIdleGreeting: () =>
    set((s) => {
      if (s.mascotState !== 'IDLE') {
        return s;
      }
      return {
        mascotState: 'GREETING',
        chatFrame: 11,
        stateRunId: s.stateRunId + 1,
      };
    }),
  completeMascotCycle: (expectedState, expectedRunId) =>
    set((s) => {
      if (s.mascotState !== expectedState || s.stateRunId !== expectedRunId) {
        return s;
      }
      return {
        mascotState: 'IDLE',
        chatFrame: 3,
        stateRunId: s.stateRunId + 1,
      };
    }),
}));
