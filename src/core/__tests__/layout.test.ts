import { describe, expect, it } from 'vitest';
import {
  computePhotoScatterSlots,
  computePhotoTreeSlots,
  generateBaubleSlots,
  generateTreeParticles,
  getTreeRadiusAtHeight,
  TREE_METRICS,
} from '@/core/layout';

describe('3D 布局算法 (layout.ts)', () => {
  it('圣诞树半径随高度上升整体收敛并始终为正', () => {
    const rBottom = getTreeRadiusAtHeight(0.05);
    const rMid = getTreeRadiusAtHeight(0.5);
    const rTop = getTreeRadiusAtHeight(0.95);

    expect(rBottom).toBeGreaterThan(rMid);
    expect(rMid).toBeGreaterThan(rTop);
    expect(rTop).toBeGreaterThan(0);
  });

  it('生成粒子缓冲数据长度完整且无 NaN，树态呈圆锥、散开态呈空间星云', () => {
    const data = generateTreeParticles(3000, 12345);

    expect(data.treePositions.length).toBe(3000 * 3);
    expect(data.scatterPositions.length).toBe(3000 * 3);
    expect(data.colors.length).toBe(3000 * 3);
    expect(data.sizes.length).toBe(3000);

    let lowSumR = 0;
    let lowCount = 0;
    let highSumR = 0;
    let highCount = 0;
    let scatterSumR = 0;

    for (let i = 0; i < data.count; i++) {
      const tx = data.treePositions[i * 3];
      const ty = data.treePositions[i * 3 + 1];
      const tz = data.treePositions[i * 3 + 2];
      const sx = data.scatterPositions[i * 3];
      const sy = data.scatterPositions[i * 3 + 1];
      const sz = data.scatterPositions[i * 3 + 2];

      expect(Number.isFinite(tx)).toBe(true);
      expect(Number.isFinite(ty)).toBe(true);
      expect(Number.isFinite(tz)).toBe(true);
      expect(Number.isFinite(sx)).toBe(true);
      expect(Number.isFinite(sy)).toBe(true);
      expect(Number.isFinite(sz)).toBe(true);

      const radial = Math.hypot(tx, tz);
      if (ty < TREE_METRICS.bottomY + 2.0) {
        lowSumR += radial;
        lowCount += 1;
      } else if (ty > TREE_METRICS.topY - 2.0) {
        highSumR += radial;
        highCount += 1;
      }
      scatterSumR += Math.hypot(sx, sy, sz);
    }

    expect(lowSumR / lowCount).toBeGreaterThan((highSumR / highCount) * 1.8);
    expect(scatterSumR / data.count).toBeGreaterThan(5.0);
  });

  it('树面照片槽位位于圆锥树外侧且互不严重重叠', () => {
    expect(computePhotoTreeSlots(0)).toEqual([]);

    const slots = computePhotoTreeSlots(18);
    expect(slots).toHaveLength(18);

    for (const slot of slots) {
      const hNorm = (slot.position.y - TREE_METRICS.bottomY) / TREE_METRICS.height;
      const treeR = getTreeRadiusAtHeight(hNorm);
      const photoR = Math.hypot(slot.position.x, slot.position.z);
      expect(photoR).toBeGreaterThan(treeR);
    }

    for (let i = 0; i < slots.length; i++) {
      for (let j = i + 1; j < slots.length; j++) {
        const a = slots[i].position;
        const b = slots[j].position;
        const dist = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
        expect(dist).toBeGreaterThan(0.75);
      }
    }
  });

  it('挥散态照片槽位分布在环绕空间中且高度位于视野带内', () => {
    expect(computePhotoScatterSlots(0)).toEqual([]);

    const slots = computePhotoScatterSlots(24, 999);
    expect(slots).toHaveLength(24);

    for (const slot of slots) {
      const r = Math.hypot(slot.position.x, slot.position.z);
      expect(r).toBeGreaterThan(2.0);
      expect(slot.position.y).toBeGreaterThan(-3.5);
      expect(slot.position.y).toBeLessThan(3.5);
    }
  });

  it('3D 装饰球槽位数量与坐标均有效且覆盖树体及挥散空间', () => {
    const baubles = generateBaubleSlots(88);
    expect(baubles).toHaveLength(88);
    for (const b of baubles) {
      expect(Number.isFinite(b.treePosition.x)).toBe(true);
      expect(Number.isFinite(b.scatterPosition.z)).toBe(true);
      expect(b.radius).toBeGreaterThan(0.05);
      expect(Math.hypot(b.scatterPosition.x, b.scatterPosition.z)).toBeGreaterThan(4.5);
    }
  });
});
