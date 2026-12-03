import type { GestureKind, HandLandmark } from '@/types/scene';

const HAND_CONNECTIONS: Array<[number, number]> = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [0, 5],
  [5, 6],
  [6, 7],
  [7, 8],
  [5, 9],
  [9, 10],
  [10, 11],
  [11, 12],
  [9, 13],
  [13, 14],
  [14, 15],
  [15, 16],
  [13, 17],
  [17, 18],
  [18, 19],
  [19, 20],
  [0, 17],
];

const GESTURE_STROKE: Record<GestureKind, string> = {
  none: 'rgba(148, 210, 255, 0.85)',
  open_palm: 'rgba(255, 214, 102, 0.95)',
  swipe_scatter: 'rgba(255, 168, 76, 1)',
  fist: 'rgba(110, 231, 183, 0.95)',
  pinch: 'rgba(244, 114, 182, 0.98)',
};

/**
 * 将 21 个手部关键点与骨骼连线镜像绘制到摄像头画中画 Canvas
 */
export function drawHandSkeleton(
  canvas: HTMLCanvasElement,
  landmarks: HandLandmark[] | null,
  gesture: GestureKind,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const { width, height } = canvas;
  ctx.clearRect(0, 0, width, height);

  if (!landmarks || landmarks.length < 21) return;

  const strokeColor = GESTURE_STROKE[gesture] ?? GESTURE_STROKE.none;

  ctx.lineWidth = 2;
  ctx.strokeStyle = strokeColor;
  ctx.lineCap = 'round';

  for (const [startIdx, endIdx] of HAND_CONNECTIONS) {
    const a = landmarks[startIdx];
    const b = landmarks[endIdx];
    ctx.beginPath();
    ctx.moveTo((1 - a.x) * width, a.y * height);
    ctx.lineTo((1 - b.x) * width, b.y * height);
    ctx.stroke();
  }

  for (let i = 0; i < landmarks.length; i++) {
    const pt = landmarks[i];
    const x = (1 - pt.x) * width;
    const y = pt.y * height;
    const isTip = i === 4 || i === 8 || i === 12 || i === 16 || i === 20;
    const isPinchTip = gesture === 'pinch' && (i === 4 || i === 8);

    ctx.beginPath();
    ctx.arc(x, y, isPinchTip ? 5.5 : isTip ? 3.8 : 2.6, 0, Math.PI * 2);
    ctx.fillStyle = isPinchTip ? '#fef08a' : '#ffffff';
    ctx.fill();
  }
}
