import type { PhotoSlot, Point3D, TreeParticleBuffers } from '@/types/scene';

export const TREE_METRICS = {
  height: 7.55,
  baseRadius: 3.12,
  bottomY: -3.55,
  topY: 4.0,
  boughTiers: 8,
} as const;

export interface BaubleSlot {
  treePosition: Point3D;
  scatterPosition: Point3D;
  radius: number;
  color: [number, number, number];
  phase: number;
}

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

export function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 计算给定归一化高度 hNorm in [0, 1] 处的圣诞树外轮廓半径（含 8 层丰满松枝起伏）
 */
export function getTreeRadiusAtHeight(hNorm: number): number {
  const clamped = Math.max(0, Math.min(1, hNorm));
  // 轻微外凸的饱满圆锥曲线，底部与中段更有体积感
  const fullnessTaper = Math.pow(1 - clamped, 0.84);
  const tierProgress = (clamped * TREE_METRICS.boughTiers) % 1;
  const tierFlare =
    1 + 0.18 * Math.sin((1 - tierProgress) * Math.PI * 0.88) * (1 - clamped * 0.48);
  return Math.max(0.09, TREE_METRICS.baseRadius * fullnessTaper * tierFlare);
}

/**
 * 生成圣诞树 3D 粒子缓冲数据：同时包含丰盈树形坐标与挥散后的银河星云坐标
 */
export function generateTreeParticles(
  count = 28000,
  seed = 20261225,
): TreeParticleBuffers {
  const rand = createSeededRandom(seed);
  const treePositions = new Float32Array(count * 3);
  const scatterPositions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const kinds = new Float32Array(count);

  const ornamentPalette: Array<[number, number, number]> = [
    [1.0, 0.22, 0.34], // 宝石红
    [1.0, 0.82, 0.28], // 璀璨暖金
    [1.0, 0.54, 0.2], // 暖橘琥珀
    [0.28, 0.82, 1.0], // 冰晶宝蓝
    [1.0, 0.56, 0.78], // 玫瑰粉金
    [0.32, 0.98, 0.68], // 翡翠星芒
    [1.0, 0.96, 0.86], // 暖白灯珠
  ];

  for (let i = 0; i < count; i++) {
    const idx3 = i * 3;
    const u = rand();
    let kind = 0; // 0 = 丰盈松针主体, 1 = 金色/玫瑰金流动螺旋光带, 2 = 绚烂节日彩灯
    if (u > 0.88) {
      kind = 2;
    } else if (u > 0.72) {
      kind = 1;
    }
    kinds[i] = kind;
    phases[i] = rand() * Math.PI * 2;

    let tx = 0;
    let ty = 0;
    let tz = 0;

    if (kind === 0) {
      const hNorm = 1 - Math.sqrt(rand() * 0.988 + 0.012);
      const maxR = getTreeRadiusAtHeight(hNorm);
      // 兼顾厚实内部体量与丰满外缘松枝绒感
      const radialFactor = 0.22 + 0.78 * Math.pow(rand(), 0.38);
      const r = maxR * radialFactor;
      const angle = rand() * Math.PI * 2;
      // 轻微松枝下垂弧度
      const branchDroop = radialFactor * 0.16 * (1 - hNorm * 0.6);
      tx = Math.cos(angle) * r;
      tz = Math.sin(angle) * r;
      ty =
        TREE_METRICS.bottomY +
        hNorm * TREE_METRICS.height -
        branchDroop +
        (rand() - 0.5) * 0.15;

      // 保持高饱和深翠绿与冷杉青绿，外缘点缀柔亮霜绿与微金，避免叠加成灰白
      const isOuterTip = radialFactor > 0.86;
      const frostSpark = isOuterTip && rand() > 0.72 ? 0.22 : 0;
      colors[idx3] = 0.04 + hNorm * 0.07 + frostSpark * 0.9;
      colors[idx3 + 1] = 0.36 + hNorm * 0.36 + radialFactor * 0.16 + rand() * 0.1;
      colors[idx3 + 2] = 0.16 + hNorm * 0.18 + frostSpark * 0.85;
      sizes[i] = 0.92 + rand() * 1.25;
    } else if (kind === 1) {
      // 四股交织的香槟金与玫瑰金流光彩带
      const strand = i % 4;
      const hNorm = rand();
      const turns = 5.4;
      const angle =
        hNorm * Math.PI * 2 * turns + (strand * Math.PI * 2) / 4 + (rand() - 0.5) * 0.22;
      const r = getTreeRadiusAtHeight(hNorm) + 0.07 + (rand() - 0.5) * 0.12;
      tx = Math.cos(angle) * r;
      tz = Math.sin(angle) * r;
      ty = TREE_METRICS.bottomY + hNorm * TREE_METRICS.height + (rand() - 0.5) * 0.09;

      const isRoseGold = strand === 3;
      if (isRoseGold) {
        colors[idx3] = 1.0;
        colors[idx3 + 1] = 0.68 + rand() * 0.14;
        colors[idx3 + 2] = 0.62 + rand() * 0.18;
      } else {
        colors[idx3] = 1.0;
        colors[idx3 + 1] = 0.82 + rand() * 0.14;
        colors[idx3 + 2] = 0.34 + rand() * 0.24;
      }
      sizes[i] = 1.28 + rand() * 1.45;
    } else {
      // 绚烂节日彩灯，分布于整棵树冠外层及各枝梢
      const hNorm = 0.04 + (1 - Math.sqrt(rand())) * 0.91;
      const angle = rand() * Math.PI * 2;
      const r = getTreeRadiusAtHeight(hNorm) + 0.04 + rand() * 0.14;
      tx = Math.cos(angle) * r;
      tz = Math.sin(angle) * r;
      ty = TREE_METRICS.bottomY + hNorm * TREE_METRICS.height + (rand() - 0.5) * 0.1;

      const palette = ornamentPalette[Math.floor(rand() * ornamentPalette.length)];
      colors[idx3] = palette[0];
      colors[idx3 + 1] = palette[1];
      colors[idx3 + 2] = palette[2];
      sizes[i] = 2.0 + rand() * 1.9;
    }

    treePositions[idx3] = tx;
    treePositions[idx3 + 1] = ty;
    treePositions[idx3 + 2] = tz;

    // 挥散后的 3D 星云坐标：双层绚烂环绕星海
    const theta = rand() * Math.PI * 2;
    const cosPhi = rand() * 2 - 1;
    const sinPhi = Math.sqrt(Math.max(0, 1 - cosPhi * cosPhi));
    const shellRadius = 4.6 + Math.pow(rand(), 0.72) * 9.8;
    const sx = Math.cos(theta) * sinPhi * shellRadius;
    const sy = cosPhi * shellRadius * 0.58 + 0.25;
    const sz = Math.sin(theta) * sinPhi * shellRadius;

    scatterPositions[idx3] = sx;
    scatterPositions[idx3 + 1] = sy;
    scatterPositions[idx3 + 2] = sz;
  }

  return {
    count,
    treePositions,
    scatterPositions,
    colors,
    sizes,
    phases,
    kinds,
  };
}

/**
 * 生成挂在树冠外层的 3D 金属质感装饰球（挥散时同步飘散到星云空间）
 */
export function generateBaubleSlots(count = 88, seed = 20261224): BaubleSlot[] {
  const rand = createSeededRandom(seed);
  const slots: BaubleSlot[] = [];

  const baubleColors: Array<[number, number, number]> = [
    [0.92, 0.16, 0.24], // 圣诞红
    [0.96, 0.76, 0.34], // 香槟金
    [0.94, 0.52, 0.62], // 玫瑰金
    [0.24, 0.68, 0.94], // 冰蓝
    [0.96, 0.92, 0.84], // 珍珠白
  ];

  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) / count;
    const hNorm = 0.06 + (1 - Math.pow(1 - u, 0.78)) * 0.86;
    const angle = i * GOLDEN_ANGLE * 1.618 + (rand() - 0.5) * 0.35;
    const r = getTreeRadiusAtHeight(hNorm) * (0.86 + rand() * 0.18);
    const y = TREE_METRICS.bottomY + hNorm * TREE_METRICS.height;

    const tx = Math.cos(angle) * r;
    const tz = Math.sin(angle) * r;

    const sTheta = rand() * Math.PI * 2;
    const sRadius = 5.2 + rand() * 6.8;
    const sx = Math.cos(sTheta) * sRadius;
    const sy = (rand() - 0.45) * 6.4;
    const sz = Math.sin(sTheta) * sRadius;

    slots.push({
      treePosition: { x: tx, y, z: tz },
      scatterPosition: { x: sx, y: sy, z: sz },
      radius: 0.085 + rand() * 0.065,
      color: baubleColors[i % baubleColors.length],
      phase: rand() * Math.PI * 2,
    });
  }

  return slots;
}

/**
 * 计算照片在圣诞树表面的螺旋悬挂位姿（基于黄金角与面积加权高度分布，避免重叠）
 */
export function computePhotoTreeSlots(count: number): PhotoSlot[] {
  if (count <= 0) return [];
  const slots: PhotoSlot[] = [];

  const minH = 0.13;
  const maxH = 0.83;

  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) / count;
    const weighted = 1 - Math.pow(1 - u, 0.76);
    const hNorm = minH + weighted * (maxH - minH);
    const y = TREE_METRICS.bottomY + hNorm * TREE_METRICS.height;
    const radius = getTreeRadiusAtHeight(hNorm) + 0.36;
    const angle = i * GOLDEN_ANGLE + 0.4;

    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;

    const rotY = Math.atan2(x, z);
    const rotX = -0.14;
    const rotZ = Math.sin(i * 2.13) * 0.08;

    slots.push({
      position: { x, y, z },
      rotation: { x: rotX, y: rotY, z: rotZ },
      floatPhase: i * 0.73,
      floatSpeed: 0.75 + (i % 5) * 0.12,
      floatAmplitude: 0.045,
    });
  }

  return slots;
}

/**
 * 计算圣诞树挥散后照片在空中飘散的 3D 环绕空间位姿
 */
export function computePhotoScatterSlots(count: number, seed = 20260101): PhotoSlot[] {
  if (count <= 0) return [];
  const rand = createSeededRandom(seed);
  const slots: PhotoSlot[] = [];

  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) / count;
    const angle = i * GOLDEN_ANGLE + (rand() - 0.5) * 0.22;
    const yNorm = u * 2 - 1;
    const y = yNorm * 2.55 + (rand() - 0.5) * 0.45;
    const ringBias = Math.sqrt(Math.max(0.25, 1 - yNorm * yNorm * 0.45));
    const radius = (4.2 + (i % 3) * 1.15 + rand() * 0.9) * ringBias;

    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;

    const faceCenterYaw = Math.atan2(-x, -z);
    const rotX = (rand() - 0.5) * 0.24;
    const rotZ = (rand() - 0.5) * 0.2;

    slots.push({
      position: { x, y, z },
      rotation: { x: rotX, y: faceCenterYaw, z: rotZ },
      floatPhase: rand() * Math.PI * 2,
      floatSpeed: 0.55 + rand() * 0.55,
      floatAmplitude: 0.22 + rand() * 0.18,
    });
  }

  return slots;
}
