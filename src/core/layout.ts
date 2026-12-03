import type { PhotoSlot, TreeParticleBuffers } from '@/types/scene';

export const TREE_METRICS = {
  height: 7.4,
  baseRadius: 2.85,
  bottomY: -3.5,
  topY: 3.9,
  boughTiers: 7,
} as const;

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
 * 计算给定归一化高度 hNorm in [0, 1] 处的圣诞树外轮廓半径（含松枝分层起伏）
 */
export function getTreeRadiusAtHeight(hNorm: number): number {
  const clamped = Math.max(0, Math.min(1, hNorm));
  const linearTaper = Math.pow(1 - clamped, 0.92);
  const tierProgress = (clamped * TREE_METRICS.boughTiers) % 1;
  // 每层松枝底部略宽、顶部微收，形成经典圣诞树层次感
  const tierFlare = 1 + 0.16 * Math.sin((1 - tierProgress) * Math.PI * 0.85) * (1 - clamped * 0.55);
  return Math.max(0.08, TREE_METRICS.baseRadius * linearTaper * tierFlare);
}

/**
 * 生成圣诞树 3D 粒子缓冲数据：同时包含树形坐标与挥散后的星云坐标
 */
export function generateTreeParticles(
  count = 15000,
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
    [1.0, 0.84, 0.38], // 暖金色
    [0.98, 0.28, 0.34], // 浆果红
    [0.42, 0.82, 1.0], // 冰蓝星光
    [1.0, 0.95, 0.86], // 珍珠暖白
  ];

  for (let i = 0; i < count; i++) {
    const idx3 = i * 3;
    const u = rand();
    let kind = 0; // 0 = 松针主体, 1 = 金色螺旋光带, 2 = 彩灯装饰
    if (u > 0.92) {
      kind = 2;
    } else if (u > 0.8) {
      kind = 1;
    }
    kinds[i] = kind;
    phases[i] = rand() * Math.PI * 2;

    let tx = 0;
    let ty = 0;
    let tz = 0;

    if (kind === 0) {
      // 底部更茂密、顶部略疏，符合圆锥表面积分布
      const hNorm = 1 - Math.sqrt(rand() * 0.985 + 0.015);
      const maxR = getTreeRadiusAtHeight(hNorm);
      // 偏向外层树冠，内部保留柔和体积感
      const radialFactor = 0.28 + 0.72 * Math.pow(rand(), 0.42);
      const r = maxR * radialFactor;
      const angle = rand() * Math.PI * 2;
      tx = Math.cos(angle) * r;
      tz = Math.sin(angle) * r;
      ty = TREE_METRICS.bottomY + hNorm * TREE_METRICS.height + (rand() - 0.5) * 0.14;

      // 翠绿到深松绿渐变，外缘略带冬霜微亮
      const edgeHighlight = radialFactor > 0.85 ? 0.18 : 0;
      colors[idx3] = 0.08 + hNorm * 0.12 + edgeHighlight * 0.8;
      colors[idx3 + 1] = 0.42 + hNorm * 0.34 + rand() * 0.14;
      colors[idx3 + 2] = 0.22 + hNorm * 0.18 + edgeHighlight;
      sizes[i] = 0.75 + rand() * 1.15;
    } else if (kind === 1) {
      // 三股金色星尘丝带螺旋盘绕
      const strand = i % 3;
      const hNorm = rand();
      const turns = 4.6;
      const angle = hNorm * Math.PI * 2 * turns + (strand * Math.PI * 2) / 3 + (rand() - 0.5) * 0.18;
      const r = getTreeRadiusAtHeight(hNorm) + 0.06 + (rand() - 0.5) * 0.08;
      tx = Math.cos(angle) * r;
      tz = Math.sin(angle) * r;
      ty = TREE_METRICS.bottomY + hNorm * TREE_METRICS.height + (rand() - 0.5) * 0.08;

      colors[idx3] = 1.0;
      colors[idx3 + 1] = 0.84 + rand() * 0.12;
      colors[idx3 + 2] = 0.44 + rand() * 0.26;
      sizes[i] = 1.15 + rand() * 1.3;
    } else {
      // 彩色节日灯珠，挂于树冠外表面
      const hNorm = 0.06 + (1 - Math.sqrt(rand())) * 0.88;
      const angle = rand() * Math.PI * 2;
      const r = getTreeRadiusAtHeight(hNorm) + 0.05 + rand() * 0.08;
      tx = Math.cos(angle) * r;
      tz = Math.sin(angle) * r;
      ty = TREE_METRICS.bottomY + hNorm * TREE_METRICS.height;

      const palette = ornamentPalette[Math.floor(rand() * ornamentPalette.length)];
      colors[idx3] = palette[0];
      colors[idx3 + 1] = palette[1];
      colors[idx3 + 2] = palette[2];
      sizes[i] = 1.85 + rand() * 1.65;
    }

    treePositions[idx3] = tx;
    treePositions[idx3 + 1] = ty;
    treePositions[idx3 + 2] = tz;

    // 挥散后的 3D 星云坐标：双层环绕星海（中心适度通透，便于观赏悬浮相片）
    const theta = rand() * Math.PI * 2;
    const cosPhi = rand() * 2 - 1;
    const sinPhi = Math.sqrt(Math.max(0, 1 - cosPhi * cosPhi));
    const shellRadius = 4.6 + Math.pow(rand(), 0.72) * 9.4;
    // 略微压扁形成银河盘面层次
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
 * 计算照片在圣诞树表面的螺旋悬挂位姿（基于黄金角与面积加权高度分布，避免重叠）
 */
export function computePhotoTreeSlots(count: number): PhotoSlot[] {
  if (count <= 0) return [];
  const slots: PhotoSlot[] = [];

  const minH = 0.13;
  const maxH = 0.84;

  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) / count;
    // 树底部周长更大，分配更密；顶部较窄，分配略疏
    const weighted = 1 - Math.pow(1 - u, 0.76);
    const hNorm = minH + weighted * (maxH - minH);
    const y = TREE_METRICS.bottomY + hNorm * TREE_METRICS.height;
    const radius = getTreeRadiusAtHeight(hNorm) + 0.36;
    const angle = i * GOLDEN_ANGLE + 0.4;

    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;

    // 朝向树外法线，带轻微贴合圆锥坡度的上仰角和自然挂绳歪斜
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
    // 在竖直视野带 [-2.4, 2.9] 内均匀分布
    const yNorm = u * 2 - 1;
    const y = yNorm * 2.55 + (rand() - 0.5) * 0.45;
    // 半径在 [4.0, 7.6] 之间交错排布，营造丰富景深
    const ringBias = Math.sqrt(Math.max(0.25, 1 - yNorm * yNorm * 0.45));
    const radius = (4.2 + (i % 3) * 1.15 + rand() * 0.9) * ringBias;

    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;

    // 飘散状态下整体朝向圆心/观者方向，便于环绕浏览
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
