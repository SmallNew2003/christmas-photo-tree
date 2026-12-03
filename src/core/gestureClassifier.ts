import type { GestureClassification, GestureKind, HandLandmark } from '@/types/scene';

const WRIST = 0;
const THUMB_IP = 3;
const THUMB_TIP = 4;
const INDEX_MCP = 5;
const INDEX_PIP = 6;
const INDEX_TIP = 8;
const MIDDLE_MCP = 9;
const MIDDLE_PIP = 10;
const MIDDLE_TIP = 12;
const RING_MCP = 13;
const RING_PIP = 14;
const RING_TIP = 16;
const PINKY_MCP = 17;
const PINKY_PIP = 18;
const PINKY_TIP = 20;

const MAIN_FINGERS: Array<{ mcp: number; pip: number; tip: number }> = [
  { mcp: INDEX_MCP, pip: INDEX_PIP, tip: INDEX_TIP },
  { mcp: MIDDLE_MCP, pip: MIDDLE_PIP, tip: MIDDLE_TIP },
  { mcp: RING_MCP, pip: RING_PIP, tip: RING_TIP },
  { mcp: PINKY_MCP, pip: PINKY_PIP, tip: PINKY_TIP },
];

export const SWIPE_SPEED_THRESHOLD = 1.55;
export const PINCH_RAW_THRESHOLD = 0.32;

export function distance3D(a: HandLandmark, b: HandLandmark): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = (a.z ?? 0) - (b.z ?? 0);
  return Math.hypot(dx, dy, dz);
}

export function distance2D(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/**
 * 基于 MediaPipe 21 个手部关键点进行尺度无关的几何手势分类
 */
export function classifyHandFrame(
  landmarks: HandLandmark[],
  prevWrist: { x: number; y: number } | null,
  dtSec: number,
): GestureClassification {
  if (landmarks.length < 21) {
    return {
      kind: 'none',
      pinchRatio: 1,
      palmCenter: { x: 0.5, y: 0.5 },
      pinchPoint: { x: 0.5, y: 0.5 },
      wristSpeed: 0,
      extendedCount: 0,
      curledMainCount: 0,
    };
  }

  const wrist = landmarks[WRIST];
  const middleMcp = landmarks[MIDDLE_MCP];
  const palmScale = Math.max(0.02, distance3D(wrist, middleMcp));

  let extendedMainCount = 0;
  let curledMainCount = 0;

  for (const finger of MAIN_FINGERS) {
    const tip = landmarks[finger.tip];
    const pip = landmarks[finger.pip];
    const mcp = landmarks[finger.mcp];

    const tipToWrist = distance3D(tip, wrist);
    const pipToWrist = distance3D(pip, wrist);
    const tipToMcp = distance3D(tip, mcp);
    const tipToPalm = distance3D(tip, middleMcp);

    const isExtended = tipToWrist > pipToWrist * 1.12 && tipToMcp > palmScale * 0.52;
    const isCurled = tipToWrist < pipToWrist * 1.04 || tipToPalm < palmScale * 0.68;

    if (isExtended) {
      extendedMainCount += 1;
    } else if (isCurled) {
      curledMainCount += 1;
    }
  }

  // 拇指伸展判定（对比拇指尖与拇指关节到小指根部距离）
  const thumbTipToPinky = distance3D(landmarks[THUMB_TIP], landmarks[PINKY_MCP]);
  const thumbIpToPinky = distance3D(landmarks[THUMB_IP], landmarks[PINKY_MCP]);
  const thumbTipToIndexMcp = distance3D(landmarks[THUMB_TIP], landmarks[INDEX_MCP]);
  const isThumbExtended =
    thumbTipToPinky > thumbIpToPinky * 1.06 && thumbTipToIndexMcp > palmScale * 0.42;

  const extendedCount = extendedMainCount + (isThumbExtended ? 1 : 0);

  // 捏合距离按手掌尺度归一化，确保手离摄像头远近一致
  const pinchDist = distance2D(landmarks[THUMB_TIP], landmarks[INDEX_TIP]);
  const pinchRatio = pinchDist / palmScale;

  // 掌心中心（五个稳定关键点均值）
  const palmIndices = [WRIST, INDEX_MCP, MIDDLE_MCP, RING_MCP, PINKY_MCP];
  let sumX = 0;
  let sumY = 0;
  for (const idx of palmIndices) {
    sumX += landmarks[idx].x;
    sumY += landmarks[idx].y;
  }
  const palmCenter = {
    x: sumX / palmIndices.length,
    y: sumY / palmIndices.length,
  };

  const pinchPoint = {
    x: (landmarks[THUMB_TIP].x + landmarks[INDEX_TIP].x) * 0.5,
    y: (landmarks[THUMB_TIP].y + landmarks[INDEX_TIP].y) * 0.5,
  };

  let wristSpeed = 0;
  if (prevWrist && dtSec > 0.005 && dtSec < 0.5) {
    wristSpeed = distance2D(wrist, prevWrist) / dtSec;
  }

  // 优先级：挥手挥散 > 捏合（非握拳） > 握拳 > 张掌
  let kind: GestureKind = 'none';

  if (wristSpeed >= SWIPE_SPEED_THRESHOLD && extendedCount >= 3) {
    kind = 'swipe_scatter';
  } else if (pinchRatio < PINCH_RAW_THRESHOLD && curledMainCount < 4) {
    kind = 'pinch';
  } else if (curledMainCount === 4 && extendedMainCount === 0) {
    kind = 'fist';
  } else if (extendedMainCount === 4 && extendedCount >= 4) {
    kind = 'open_palm';
  }

  return {
    kind,
    pinchRatio,
    palmCenter,
    pinchPoint,
    wristSpeed,
    extendedCount,
    curledMainCount,
  };
}
