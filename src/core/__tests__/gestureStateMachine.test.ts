import { describe, expect, it } from 'vitest';
import { buildMockHand } from '@/core/__tests__/handFixtures';
import { GestureStateMachine } from '@/core/gestureStateMachine';

describe('手势防抖与滞回状态机 (gestureStateMachine.ts)', () => {
  it('张开手掌需持续 350ms 才触发挥散，并进入冷却期防止立即回弹', () => {
    const fsm = new GestureStateMachine({ holdDurationMs: 350, cooldownMs: 600 });
    const openHand = buildMockHand('open_palm');

    const t0 = fsm.update(openHand, 1000, 'tree');
    expect(t0.triggeredMode).toBeNull();
    expect(t0.holdProgress).toBe(0);

    const t1 = fsm.update(openHand, 1200, 'tree');
    expect(t1.triggeredMode).toBeNull();
    expect(t1.holdProgress).toBeGreaterThan(0.5);

    const t2 = fsm.update(openHand, 1360, 'tree');
    expect(t2.triggeredMode).toBe('scattered');
    expect(t2.burstImpulse).toBeGreaterThan(0.5);

    // 冷却期内即使握拳也不应触发聚拢
    const fistHand = buildMockHand('fist');
    fsm.update(fistHand, 1500, 'scattered');
    const duringCooldown = fsm.update(fistHand, 1900, 'scattered');
    expect(duringCooldown.triggeredMode).toBeNull();

    // 冷却期结束后握拳保持 350ms 触发聚拢还原
    fsm.update(fistHand, 2000, 'scattered');
    const assembled = fsm.update(fistHand, 2360, 'scattered');
    expect(assembled.triggeredMode).toBe('tree');
  });

  it('快速挥手在圣诞树常态下立即触发带强冲量的挥散', () => {
    const fsm = new GestureStateMachine();
    fsm.update(buildMockHand('open_palm', { offsetX: 0.4 }), 1000, 'tree');
    const burst = fsm.update(buildMockHand('open_palm', { offsetX: 0.62 }), 1050, 'tree');

    expect(burst.triggeredMode).toBe('scattered');
    expect(burst.burstImpulse).toBeGreaterThan(1.0);
  });

  it('双指捏合具备滞回区间，防止临界点闪烁', () => {
    const fsm = new GestureStateMachine({
      pinchHoldMs: 150,
      pinchEnterRatio: 0.32,
      pinchExitRatio: 0.52,
    });

    // palmScale = 0.16, pinchGap = 0.03 => ratio = 0.1875 < 0.32
    const tightPinch = buildMockHand('pinch', { pinchGap: 0.03 });
    expect(fsm.update(tightPinch, 1000, 'scattered').isPinching).toBe(false);
    expect(fsm.update(tightPinch, 1160, 'scattered').isPinching).toBe(true);

    // 稍微放松至 ratio = 0.425（介于 0.32 与 0.52 之间），应保持捏合不断开
    const midPinch = buildMockHand('pinch', { pinchGap: 0.068 });
    expect(fsm.update(midPinch, 1220, 'scattered').isPinching).toBe(true);

    // 完全松开至 ratio = 0.625 > 0.52，退出捏合
    const released = buildMockHand('pinch', { pinchGap: 0.1 });
    expect(fsm.update(released, 1280, 'scattered').isPinching).toBe(false);
  });

  it('手部丢失超过超时时间后自动重置捏合与视角旋转速度', () => {
    const fsm = new GestureStateMachine({ lostHandTimeoutMs: 1500, pinchHoldMs: 100 });
    const hand = buildMockHand('pinch', { offsetX: 0.85, pinchGap: 0.025 });

    fsm.update(hand, 1000, 'scattered');
    expect(fsm.update(hand, 1120, 'scattered').isPinching).toBe(true);

    // 丢失短暂时间内保持防抖
    const briefLoss = fsm.update(null, 1500, 'scattered');
    expect(briefLoss.detected).toBe(false);
    expect(briefLoss.isPinching).toBe(true);

    // 超过 1500ms 彻底归零
    const fullLoss = fsm.update(null, 2700, 'scattered');
    expect(fullLoss.isPinching).toBe(false);
    expect(fullLoss.orbitVelocity).toEqual({ yaw: 0, pitch: 0 });
  });
});
