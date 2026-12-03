import { describe, expect, it } from 'vitest';
import { buildMockHand } from '@/core/__tests__/handFixtures';
import { classifyHandFrame } from '@/core/gestureClassifier';

describe('手势几何分类器 (gestureClassifier.ts)', () => {
  it('准确识别张开手掌', () => {
    const hand = buildMockHand('open_palm');
    const res = classifyHandFrame(hand, null, 0.033);
    expect(res.kind).toBe('open_palm');
    expect(res.extendedCount).toBeGreaterThanOrEqual(4);
  });

  it('准确识别握拳，且不会误判为捏合', () => {
    const hand = buildMockHand('fist');
    const res = classifyHandFrame(hand, null, 0.033);
    expect(res.kind).toBe('fist');
    expect(res.curledMainCount).toBe(4);
  });

  it('双指捏合在不同手部距离尺度下保持一致识别', () => {
    const nearHand = buildMockHand('pinch', { scale: 1.4, pinchGap: 0.02 });
    const farHand = buildMockHand('pinch', { scale: 0.55, pinchGap: 0.02 });

    const nearRes = classifyHandFrame(nearHand, null, 0.033);
    const farRes = classifyHandFrame(farHand, null, 0.033);

    expect(nearRes.kind).toBe('pinch');
    expect(farRes.kind).toBe('pinch');
    expect(Math.abs(nearRes.pinchRatio - farRes.pinchRatio)).toBeLessThan(0.02);
  });

  it('张掌状态下快速横向挥动判定为 swipe_scatter，握拳快速移动不误触发', () => {
    const openMoved = buildMockHand('open_palm', { offsetX: 0.65 });
    const openRes = classifyHandFrame(openMoved, { x: 0.5, y: 0.65 }, 0.05);
    expect(openRes.kind).toBe('swipe_scatter');
    expect(openRes.wristSpeed).toBeGreaterThan(2.0);

    const fistMoved = buildMockHand('fist', { offsetX: 0.65 });
    const fistRes = classifyHandFrame(fistMoved, { x: 0.5, y: 0.65 }, 0.05);
    expect(fistRes.kind).toBe('fist');
  });
});
