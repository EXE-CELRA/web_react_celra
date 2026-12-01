import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { message as antMessage } from 'antd';
import { useAuthStore } from '../../store/useAuthStore';
import { useOrgStore } from '../../store/useOrgStore';
import { useAIChatStore } from '../../store/useAIChatStore';
import { useMascotStore, type MascotAnimationState } from '../../store/useMascotStore';
import { usePermissionStore } from '../../pages/OrganizationRoles/usePermissionStore';
import {
  ROUTE_PERMISSION_REQUIREMENTS,
  hasAnyPermission,
} from '../layout/PermissionRoute';
import {
  MASCOT_BLINK_VARIANTS,
  MASCOT_FRAME_ASSETS,
  MASCOT_GREETING_SEQUENCE,
  MASCOT_IDLE_BASE_FRAME,
  MASCOT_OUTSIDE_GREETING_SEQUENCE,
  MASCOT_RESPONDING_SEQUENCE,
  MASCOT_THINKING_BASE_FRAME,
  MASCOT_THINKING_BLINK_SEQUENCE,
  pickRandomOutsideExpressionExcluding,
  preloadMascotAssets,
  type MascotFrameId,
  type MascotFrameStep,
} from './mascotAssets';
import './CelraMascot.css';

interface BubbleMessage {
  kind: 'greeting' | 'reminder';
  text: string;
}

const GREETING_TEXT =
  'Xin chào! Tôi là CELRA Assistant. Tôi có thể giúp gì cho doanh nghiệp của bạn?';
const REMINDERS = [
  'Bạn đã kiểm tra các nghĩa vụ thuế của doanh nghiệp chưa?',
  'Có công việc tuân thủ nào đang chờ xử lý không?',
  'Đừng quên cập nhật hồ sơ và bằng chứng tuân thủ nhé!',
];

const BUBBLE_MS = 10000;
const REMINDER_GAP_MS = 75000;
const QUIET_MS = 8000;
const DRAG_THRESHOLD_PX = 5;
const VIEWPORT_MARGIN_PX = 8;
const GREET_SESSION_KEY = 'celra_mascot_greeted';
const NOTIFY_STORAGE_KEY = 'celra_mascot_notifications';
const POSITION_STORAGE_KEY = 'celra_mascot_pos_bottom_left';
const OUTSIDE_GREETING_INTERVAL_MS = 60_000;
const OUTSIDE_ACTIVITY_GAP_MS = 2_000;

interface MascotPosition {
  x: number;
  y: number;
}

const clampPosition = (x: number, y: number, width: number, height: number): MascotPosition => {
  if (typeof window === 'undefined') return { x, y };
  const maxX = Math.max(VIEWPORT_MARGIN_PX, window.innerWidth - width - VIEWPORT_MARGIN_PX);
  const maxY = Math.max(VIEWPORT_MARGIN_PX, window.innerHeight - height - VIEWPORT_MARGIN_PX);
  return {
    x: Math.min(Math.max(VIEWPORT_MARGIN_PX, x), maxX),
    y: Math.min(Math.max(VIEWPORT_MARGIN_PX, y), maxY),
  };
};

const readStoredPosition = (): MascotPosition | null => {
  try {
    const raw = localStorage.getItem(POSITION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<MascotPosition>;
    if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
      return clampPosition(parsed.x, parsed.y, 82, 92);
    }
    return null;
  } catch {
    return null;
  }
};

const writeStoredPosition = (pos: MascotPosition) => {
  try {
    localStorage.setItem(POSITION_STORAGE_KEY, JSON.stringify(pos));
  } catch {
    // Storage không khả dụng — bỏ qua
  }
};

const readStoredFlag = (key: string, fallback: boolean) => {
  try {
    const value = localStorage.getItem(key);
    return value === null ? fallback : value === '1';
  } catch {
    return fallback;
  }
};

const writeStoredFlag = (key: string, value: boolean) => {
  try {
    localStorage.setItem(key, value ? '1' : '0');
  } catch {
    // Storage không khả dụng — bỏ qua
  }
};

const BASE_FRAME_BY_STATE: Record<MascotAnimationState, MascotFrameId> = {
  IDLE: MASCOT_IDLE_BASE_FRAME,
  GREETING: 11,
  THINKING: MASCOT_THINKING_BASE_FRAME,
  RESPONDING: 6,
  HIDDEN: MASCOT_IDLE_BASE_FRAME,
};

const STATE_CLASS_MAP: Record<MascotAnimationState, string> = {
  IDLE: 'is-state-idle',
  GREETING: 'is-state-greeting',
  THINKING: 'is-state-thinking',
  RESPONDING: 'is-state-responding',
  HIDDEN: 'is-state-hidden',
};

/**
 * CelraMascotFigure — Trình phát animation mascot CELRA theo từng trạng thái sự kiện
 * (IDLE, GREETING, THINKING, RESPONDING, HIDDEN) sử dụng bộ frame tách nền.
 * Đảm bảo chỉ chạy duy nhất 1 chuỗi animation tại một thời điểm và hủy sạch timer khi chuyển trạng thái/đóng chat.
 */
export const CelraMascotFigure: React.FC<{
  className?: string;
  mode?: 'floating' | 'chat';
  passive?: boolean;
}> = ({ className, mode = 'floating', passive = false }) => {
  const mascotState = useMascotStore((s) => s.mascotState);
  const stateRunId = useMascotStore((s) => s.stateRunId);
  const sharedChatFrame = useMascotStore((s) => s.chatFrame);
  const setChatFrame = useMascotStore((s) => s.setChatFrame);
  const triggerInsideIdleGreeting = useMascotStore((s) => s.triggerInsideIdleGreeting);
  const completeMascotCycle = useMascotStore((s) => s.completeMascotCycle);
  const chatOpen = useAIChatStore((s) => s.isOpen);

  // Ngoài trang web (chat đã đóng), mascot nổi luôn duy trì IDLE (tránh kẹt ở HIDDEN sau khi đóng chat)
  const effectiveState: MascotAnimationState =
    mode === 'floating' ? (chatOpen ? 'HIDDEN' : 'IDLE') : chatOpen ? mascotState : 'HIDDEN';
  const effectiveRunId = mode === 'floating' ? 0 : stateRunId;

  const [stepFrame, setStepFrame] = useState<{
    state: MascotAnimationState;
    runId: number;
    frame: MascotFrameId;
  } | null>(null);

  useEffect(() => {
    preloadMascotAssets();
  }, []);

  // Chào định kỳ mỗi 60 giây khi đang ở trạng thái IDLE bên trong khung chat (chỉ chạy ở controller chính)
  useEffect(() => {
    if (passive || mode !== 'chat' || !chatOpen || effectiveState !== 'IDLE') {
      return undefined;
    }

    const idleGreetTimer = window.setTimeout(() => {
      triggerInsideIdleGreeting();
    }, OUTSIDE_GREETING_INTERVAL_MS);

    return () => {
      window.clearTimeout(idleGreetTimer);
    };
  }, [passive, mode, chatOpen, effectiveState, effectiveRunId, triggerInsideIdleGreeting]);

  useEffect(() => {
    if (passive || effectiveState === 'HIDDEN') {
      return undefined;
    }

    let cancelled = false;
    const timers: number[] = [];

    const schedule = (delayMs: number, fn: () => void) => {
      const id = window.setTimeout(() => {
        if (!cancelled) fn();
      }, delayMs);
      timers.push(id);
    };

    const runSequence = (steps: MascotFrameStep[], onDone?: () => void) => {
      let elapsed = 0;
      steps.forEach((step) => {
        schedule(elapsed, () => {
          setStepFrame({ state: effectiveState, runId: effectiveRunId, frame: step.frame });
          if (mode === 'chat') {
            setChatFrame(step.frame, effectiveRunId);
          }
        });
        elapsed += step.durationMs;
      });
      if (onDone) {
        schedule(elapsed, onDone);
      }
    };

    if (effectiveState === 'IDLE') {
      const scheduleNextBlink = () => {
        // Khoảng nghỉ ngẫu nhiên 3–6 giây giúp chớp mắt tự nhiên, không máy móc
        const waitMs = 3000 + Math.floor(Math.random() * 3000);
        schedule(waitMs, () => {
          const variant =
            MASCOT_BLINK_VARIANTS[Math.floor(Math.random() * MASCOT_BLINK_VARIANTS.length)];
          runSequence(variant, scheduleNextBlink);
        });
      };
      scheduleNextBlink();
    } else if (effectiveState === 'GREETING') {
      runSequence(MASCOT_GREETING_SEQUENCE, () => {
        completeMascotCycle('GREETING', effectiveRunId);
      });
    } else if (effectiveState === 'THINKING') {
      const scheduleThinkingBlink = () => {
        const waitMs = 2800 + Math.floor(Math.random() * 1400);
        schedule(waitMs, () => {
          runSequence(MASCOT_THINKING_BLINK_SEQUENCE, scheduleThinkingBlink);
        });
      };
      scheduleThinkingBlink();
    } else if (effectiveState === 'RESPONDING') {
      runSequence(MASCOT_RESPONDING_SEQUENCE, () => {
        completeMascotCycle('RESPONDING', effectiveRunId);
      });
    }

    return () => {
      cancelled = true;
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [passive, mode, effectiveState, effectiveRunId, setChatFrame, completeMascotCycle]);

  if (mode === 'chat' && effectiveState === 'HIDDEN') {
    return null;
  }

  const currentFrame = passive
    ? sharedChatFrame
    : stepFrame && stepFrame.state === effectiveState && stepFrame.runId === effectiveRunId
      ? stepFrame.frame
      : BASE_FRAME_BY_STATE[effectiveState];

  return (
    <span
      className={['celra-mascot__stage', STATE_CLASS_MAP[effectiveState], className]
        .filter(Boolean)
        .join(' ')}
      data-mascot-state={effectiveState}
      data-mascot-frame={currentFrame}
      role="img"
      aria-label="Trợ lý Mascot CELRA"
    >
      <span className="celra-mascot__breath">
        <span className="celra-mascot__tilt">
          <img
            src={MASCOT_FRAME_ASSETS[currentFrame]}
            alt="Mascot CELRA"
            className="celra-mascot__frame-img"
            draggable={false}
          />
        </span>
      </span>
    </span>
  );
};

type OutsideMascotPhase = 'EXPRESSION' | 'GREETING';

/**
 * CelraOutsideMascotFigure — Hệ thống animation ĐỘC LẬP cho mascot bên ngoài khung chat.
 * - Hoàn toàn tách biệt với logic animation bên trong AIChatDrawer.
 * - Gồm 2 vòng đời nối tiếp không xung đột:
 *   1) EXPRESSION: chớp mắt 3–6s ngẫu nhiên, nháy 1 mắt, cười, nhìn 2 bên, nhìn quyển sách, nghiêng đầu nhẹ.
 *   2) GREETING: chào nhẹ lần đầu, sau đó mỗi 60 giây giơ cánh vẫy chào 1 lần (Nhóm B 11–15).
 * - Khi người dùng mở khung chat (chatOpen = true): hủy toàn bộ timer và bàn giao cho hệ thống mascot trong chat.
 */
export const CelraOutsideMascotFigure: React.FC<{ className?: string }> = ({ className }) => {
  const chatOpen = useAIChatStore((s) => s.isOpen);
  const [phase, setPhase] = useState<OutsideMascotPhase>('GREETING');
  const [runId, setRunId] = useState(0);
  const lastExpressionIndexRef = useRef<number | null>(null);
  const greetingDueRef = useRef(false);
  const [stepFrame, setStepFrame] = useState<{
    phase: OutsideMascotPhase;
    runId: number;
    frame: MascotFrameId;
  } | null>(null);

  useEffect(() => {
    preloadMascotAssets();
  }, []);

  // Vòng lặp đếm 60 giây cho bộ chào riêng bên ngoài khung chat (tự dừng ngay khi mở chat)
  useEffect(() => {
    if (chatOpen || phase !== 'EXPRESSION') {
      return undefined;
    }

    const greetTimer = window.setTimeout(() => {
      greetingDueRef.current = true;
    }, OUTSIDE_GREETING_INTERVAL_MS);

    return () => {
      window.clearTimeout(greetTimer);
    };
  }, [chatOpen, phase]);

  // Bộ điều khiển chuyển động độc lập: hoặc EXPRESSION, hoặc GREETING (không bao giờ chạy song song)
  useEffect(() => {
    if (chatOpen) {
      greetingDueRef.current = false;
      return undefined;
    }

    let cancelled = false;
    const timers: number[] = [];

    const schedule = (delayMs: number, fn: () => void) => {
      const id = window.setTimeout(() => {
        if (!cancelled) fn();
      }, delayMs);
      timers.push(id);
    };

    const runSteps = (steps: MascotFrameStep[], activePhase: OutsideMascotPhase, onDone?: () => void) => {
      let elapsed = 0;
      steps.forEach((step) => {
        schedule(elapsed, () => {
          setStepFrame({ phase: activePhase, runId, frame: step.frame });
        });
        elapsed += step.durationMs;
      });
      if (onDone) {
        schedule(elapsed, onDone);
      }
    };

    if (phase === 'GREETING') {
      runSteps(MASCOT_OUTSIDE_GREETING_SEQUENCE, 'GREETING', () => {
        greetingDueRef.current = false;
        setPhase('EXPRESSION');
        setRunId((r) => r + 1);
      });
    } else {
      const scheduleNextExpression = () => {
        const waitMs =
          OUTSIDE_ACTIVITY_GAP_MS + Math.floor(Math.random() * OUTSIDE_ACTIVITY_GAP_MS);
        schedule(waitMs, () => {
          if (greetingDueRef.current) {
            greetingDueRef.current = false;
            setPhase('GREETING');
            setRunId((r) => r + 1);
            return;
          }
          const expression = pickRandomOutsideExpressionExcluding(lastExpressionIndexRef.current);
          lastExpressionIndexRef.current = expression.index;
          runSteps(expression.steps, 'EXPRESSION', scheduleNextExpression);
        });
      };
      scheduleNextExpression();
    }

    return () => {
      cancelled = true;
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [chatOpen, phase, runId]);

  if (chatOpen) {
    return null;
  }

  const baseFrame: MascotFrameId = phase === 'GREETING' ? 11 : MASCOT_IDLE_BASE_FRAME;
  const currentFrame =
    stepFrame && stepFrame.phase === phase && stepFrame.runId === runId
      ? stepFrame.frame
      : baseFrame;

  return (
    <span
      className={[
        'celra-mascot__stage',
        'is-outside-mode',
        phase === 'GREETING' ? 'is-outside-greeting' : 'is-outside-expression',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      data-mascot-outside-phase={phase}
      data-mascot-frame={currentFrame}
      role="img"
      aria-label="Trợ lý Mascot CELRA"
    >
      <span className="celra-mascot__breath">
        <span className="celra-mascot__tilt">
          <img
            src={MASCOT_FRAME_ASSETS[currentFrame]}
            alt="Mascot CELRA"
            className="celra-mascot__frame-img"
            draggable={false}
          />
        </span>
      </span>
    </span>
  );
};

/**
 * CELRA Mascot — Mascot đứng cố định ở góc trái phía dưới màn hình khi chưa mở khung chat.
 * - Desktop: 76px (left: 20px, bottom: 20px); Mobile: 56px / 48px.
 * - Hoạt động bằng hệ thống animation bên ngoài độc lập (chớp mắt, nhìn xung quanh, nhìn sách, nghiêng đầu, chào mỗi 60s).
 * - Khi mở khung chat (chatOpen = true): ẩn mascot ngoài và bàn giao hoàn toàn cho hệ thống mascot trong chat.
 */
export const CelraMascot: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const isAuthPage = ['/login', '/register', '/forgot-password'].includes(location.pathname);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const activeOrg = useOrgStore((state) => state.activeOrg);
  const { isOwner, permissions, hasLoaded } = usePermissionStore();
  const canUseAIChat =
    !isAuthenticated ||
    !activeOrg ||
    !hasLoaded ||
    hasAnyPermission(isOwner, permissions, ROUTE_PERMISSION_REQUIREMENTS.AI_CHAT);
  const chatOpen = useAIChatStore((state) => state.isOpen);
  const openChat = useAIChatStore((state) => state.open);
  const closeChat = useAIChatStore((state) => state.close);

  // 🛡️ BẢO VỆ MÀN HÌNH ĐĂNG NHẬP: Đóng ngay chatbox nếu đang mở khi vào trang đăng nhập/xác thực
  useEffect(() => {
    if (isAuthPage && chatOpen) {
      closeChat();
    }
  }, [isAuthPage, chatOpen, closeChat]);

  const [bubble, setBubble] = useState<BubbleMessage | null>(null);
  const [notificationsEnabled, setNotificationsEnabled] = useState(() =>
    readStoredFlag(NOTIFY_STORAGE_KEY, true),
  );
  const [pulsing, setPulsing] = useState(false);
  const [position, setPosition] = useState<MascotPosition | null>(() => readStoredPosition());
  const [isDragging, setIsDragging] = useState(false);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    originX: number;
    originY: number;
    width: number;
    height: number;
    didDrag: boolean;
  } | null>(null);
  const suppressNextClickRef = useRef(false);

  const lastActivityRef = useRef(0);
  const reminderIndexRef = useRef(0);
  const pulseTimerRef = useRef<number | null>(null);

  // Kẹp lại vị trí mascot khi thay đổi kích thước cửa sổ
  useEffect(() => {
    const handleResize = () => {
      setPosition((prev) => {
        if (!prev) return prev;
        const rect = rootRef.current?.getBoundingClientRect();
        const w = rect?.width || 82;
        const h = rect?.height || 92;
        return clampPosition(prev.x, prev.y, w, h);
      });
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Ghi nhận thao tác của người dùng để tạm hoãn lời nhắc khi đang thao tác trên website
  useEffect(() => {
    lastActivityRef.current = Date.now();
    const markActivity = () => {
      lastActivityRef.current = Date.now();
    };
    const events: Array<keyof WindowEventMap> = [
      'pointerdown',
      'keydown',
      'scroll',
      'wheel',
    ];
    events.forEach((event) =>
      window.addEventListener(event, markActivity, { passive: true }),
    );
    return () => {
      events.forEach((event) => window.removeEventListener(event, markActivity));
    };
  }, []);

  // Lời chào: chỉ 1 lần mỗi phiên làm việc (session), có thể tắt
  useEffect(() => {
    if (isAuthPage) return;
    let alreadyGreeted = false;
    try {
      alreadyGreeted = sessionStorage.getItem(GREET_SESSION_KEY) === '1';
    } catch {
      // ignore
    }
    if (alreadyGreeted || !notificationsEnabled) return;

    const timer = window.setTimeout(() => {
      try {
        sessionStorage.setItem(GREET_SESSION_KEY, '1');
      } catch {
        // ignore
      }
      setBubble({ kind: 'greeting', text: GREETING_TEXT });
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [isAuthPage, notificationsEnabled]);

  // Tự động ẩn bong bóng sau khoảng thời gian hiển thị
  useEffect(() => {
    if (!bubble) return;
    const timer = window.setTimeout(() => setBubble(null), BUBBLE_MS);
    return () => window.clearTimeout(timer);
  }, [bubble]);

  // Lời nhắc nghiệp vụ: định kỳ khi người dùng rảnh
  useEffect(() => {
    if (!notificationsEnabled || isAuthPage) return;
    const timer = window.setInterval(() => {
      if (chatOpen || bubble || document.hidden) return;
      if (Date.now() - lastActivityRef.current < QUIET_MS) return;
      const text = REMINDERS[reminderIndexRef.current % REMINDERS.length];
      reminderIndexRef.current += 1;
      setBubble({ kind: 'reminder', text });
    }, REMINDER_GAP_MS);
    return () => window.clearInterval(timer);
  }, [notificationsEnabled, isAuthPage, chatOpen, bubble]);

  // Dọn timer hiệu ứng khi unmount
  useEffect(() => {
    return () => {
      if (pulseTimerRef.current !== null) {
        window.clearTimeout(pulseTimerRef.current);
      }
    };
  }, []);

  const handleOpenChat = useCallback(() => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }

    // 🛡️ Ở màn hình login, register, forgot-password: Tuyệt đối không cho phép mở chatbox
    if (isAuthPage) {
      antMessage.warning('Vui lòng đăng nhập để sử dụng Trợ lý Pháp lý AI.');
      return;
    }

    setBubble(null);
    setPulsing(true);
    if (pulseTimerRef.current !== null) {
      window.clearTimeout(pulseTimerRef.current);
    }
    pulseTimerRef.current = window.setTimeout(() => setPulsing(false), 600);

    if (isAuthenticated) {
      if (!canUseAIChat) {
        antMessage.warning('Vai trò của bạn chưa được cấp quyền sử dụng Trợ lý AI Thuế TNDN.');
        return;
      }
      openChat();
    } else {
      antMessage.warning('Vui lòng đăng nhập để sử dụng Trợ lý Pháp lý AI.');
      navigate('/login');
    }
  }, [canUseAIChat, isAuthPage, isAuthenticated, navigate, openChat]);

  const handleDisableNotifications = useCallback(() => {
    setNotificationsEnabled(false);
    writeStoredFlag(NOTIFY_STORAGE_KEY, false);
    setBubble(null);
  }, []);

  const handlePointerDown = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const rect = rootRef.current?.getBoundingClientRect();
    if (!rect) return;

    dragStateRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originX: rect.left,
      originY: rect.top,
      width: rect.width,
      height: rect.height,
      didDrag: false,
    };

    const handlePointerMove = (moveEv: PointerEvent) => {
      const state = dragStateRef.current;
      if (!state || moveEv.pointerId !== state.pointerId) return;

      const dx = moveEv.clientX - state.startClientX;
      const dy = moveEv.clientY - state.startClientY;

      if (!state.didDrag && Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) {
        return;
      }

      if (!state.didDrag) {
        state.didDrag = true;
        setIsDragging(true);
      }

      const nextPos = clampPosition(
        state.originX + dx,
        state.originY + dy,
        state.width,
        state.height,
      );
      setPosition(nextPos);
    };

    const handlePointerUp = (upEv: PointerEvent) => {
      const state = dragStateRef.current;
      if (!state || upEv.pointerId !== state.pointerId) return;

      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);

      if (state.didDrag) {
        const dx = upEv.clientX - state.startClientX;
        const dy = upEv.clientY - state.startClientY;
        const finalPos = clampPosition(
          state.originX + dx,
          state.originY + dy,
          state.width,
          state.height,
        );
        setPosition(finalPos);
        writeStoredPosition(finalPos);
        suppressNextClickRef.current = true;
        // Phòng hờ trường hợp trình duyệt không bắn sự kiện click sau drag
        window.setTimeout(() => {
          suppressNextClickRef.current = false;
        }, 120);
      }

      setIsDragging(false);
      dragStateRef.current = null;
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
  }, []);

  // 🛡️ Khi khung chatbox đang mở hoặc user không có quyền AI trong workspace: Ẩn mascot
  if (chatOpen || (isAuthenticated && !isAuthPage && activeOrg && hasLoaded && !canUseAIChat)) {
    return null;
  }

  const isOnLeftHalf =
    position === null || (typeof window !== 'undefined' && position.x < window.innerWidth / 2);
  const isNearTop = position !== null && position.y < 190;

  const rootClassName = [
    'celra-mascot',
    pulsing ? 'is-pulsing' : '',
    isDragging ? 'is-dragging' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const rootStyle: React.CSSProperties | undefined = position
    ? {
        left: position.x,
        top: position.y,
        right: 'auto',
        bottom: 'auto',
      }
    : undefined;

  return (
    <div ref={rootRef} className={rootClassName} style={rootStyle}>
      {/* Bong bóng hội thoại / nhắc nhở nổi phía trên (hoặc dưới nếu gần mép trên) */}
      {bubble && (
        <div
          className={[
            'celra-mascot__bubble',
            isOnLeftHalf ? 'is-align-left' : '',
            isNearTop ? 'is-below' : '',
          ]
            .filter(Boolean)
            .join(' ')}
          role="status"
          aria-live="polite"
        >
          <button
            type="button"
            className="celra-mascot__bubble-main"
            onClick={handleOpenChat}
          >
            <span className="celra-mascot__bubble-text">{bubble.text}</span>
            <span className="celra-mascot__bubble-cta">Hỏi trợ lý CELRA →</span>
          </button>
          <div className="celra-mascot__bubble-actions">
            <button
              type="button"
              className="celra-mascot__bubble-action"
              onClick={handleDisableNotifications}
            >
              Tắt nhắc nhở
            </button>
            <button
              type="button"
              className="celra-mascot__bubble-close"
              onClick={() => setBubble(null)}
              aria-label="Đóng thông báo"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {/* Nút mascot có thể kéo thả di chuyển tự do trên màn hình */}
      <button
        type="button"
        className={`celra-mascot__button ${isAuthPage ? 'is-disabled' : ''}`}
        onPointerDown={handlePointerDown}
        onClick={handleOpenChat}
        aria-label="Mở trợ lý CELRA"
        aria-expanded={chatOpen}
        title={
          isAuthPage
            ? 'Vui lòng đăng nhập để sử dụng Trợ lý CELRA (kéo để di chuyển)'
            : 'Trợ lý CELRA — Nhấn để trò chuyện, kéo để di chuyển'
        }
        style={isAuthPage ? { cursor: isDragging ? 'grabbing' : 'grab' } : undefined}
      >
        <CelraOutsideMascotFigure className="celra-mascot__figure" />
        <span className="celra-mascot__status" aria-hidden="true" title="Trực tuyến" />
      </button>
    </div>
  );
};

export default CelraMascot;
