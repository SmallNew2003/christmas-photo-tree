import type { HandLandmark } from '@/types/scene';

export function buildMockHand(
  pose: 'open_palm' | 'fist' | 'pinch',
  options: { offsetX?: number; offsetY?: number; scale?: number; pinchGap?: number } = {},
): HandLandmark[] {
  const ox = options.offsetX ?? 0.5;
  const oy = options.offsetY ?? 0.65;
  const s = options.scale ?? 1;

  const pt = (dx: number, dy: number, dz = 0): HandLandmark => ({
    x: ox + dx * s,
    y: oy + dy * s,
    z: dz * s,
  });

  const landmarks: HandLandmark[] = Array.from({ length: 21 }, () => pt(0, 0));

  // 掌根与掌骨基座（palmScale = dist(0, 9) = 0.16 * s）
  landmarks[0] = pt(0, 0);
  landmarks[1] = pt(-0.04, -0.04);
  landmarks[2] = pt(-0.07, -0.08);
  landmarks[5] = pt(-0.05, -0.15);
  landmarks[9] = pt(0, -0.16);
  landmarks[13] = pt(0.05, -0.15);
  landmarks[17] = pt(0.09, -0.13);

  if (pose === 'open_palm') {
    landmarks[3] = pt(-0.11, -0.12);
    landmarks[4] = pt(-0.16, -0.16);

    const xs = [-0.06, 0, 0.06, 0.11];
    const bases = [5, 9, 13, 17];
    bases.forEach((b, idx) => {
      const x = xs[idx];
      landmarks[b + 1] = pt(x, -0.22);
      landmarks[b + 2] = pt(x, -0.27);
      landmarks[b + 3] = pt(x, -0.32);
    });
  } else if (pose === 'fist') {
    landmarks[3] = pt(-0.03, -0.11);
    landmarks[4] = pt(0.01, -0.13);

    const xs = [-0.04, 0, 0.04, 0.07];
    const bases = [5, 9, 13, 17];
    bases.forEach((b, idx) => {
      const x = xs[idx];
      landmarks[b + 1] = pt(x, -0.19);
      landmarks[b + 2] = pt(x, -0.14);
      landmarks[b + 3] = pt(x, -0.11);
    });
  } else {
    const gap = options.pinchGap ?? 0.025;
    landmarks[3] = pt(-0.08, -0.15);
    landmarks[4] = pt(-0.05 - gap * 0.5, -0.24);

    landmarks[6] = pt(-0.05, -0.21);
    landmarks[7] = pt(-0.05, -0.23);
    landmarks[8] = pt(-0.05 + gap * 0.5, -0.24);

    const xs = [0.01, 0.06, 0.11];
    const bases = [9, 13, 17];
    bases.forEach((b, idx) => {
      const x = xs[idx];
      landmarks[b + 1] = pt(x, -0.22);
      landmarks[b + 2] = pt(x, -0.27);
      landmarks[b + 3] = pt(x, -0.32);
    });
  }

  return landmarks;
}
