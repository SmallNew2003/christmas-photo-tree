import { classifyHandFrame } from '@/core/gestureClassifier';
import type { GestureKind, GestureOutput, HandLandmark, SceneMode } from '@/types/scene';

export interface GestureStateMachineOptions {
  holdDurationMs?: number;
  pinchHoldMs?: number;
  cooldownMs?: number;
  pinchEnterRatio?: number;
  pinchExitRatio?: number;
  lostHandTimeoutMs?: number;
  emaAlpha?: number;
  orbitDeadzone?: number;
}

const DEFAULT_OPTIONS: Required<GestureStateMachineOptions> = {
  holdDurationMs: 350,
  pinchHoldMs: 150,
  cooldownMs: 600,
  pinchEnterRatio: 0.32,
  pinchExitRatio: 0.52,
  lostHandTimeoutMs: 1500,
  emaAlpha: 0.18,
  orbitDeadzone: 0.08,
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function applyDeadzone(offset: number, deadzone: number): number {
  if (Math.abs(offset) <= deadzone) return 0;
  const sign = Math.sign(offset);
  return sign * ((Math.abs(offset) - deadzone) / (0.5 - deadzone));
}

/**
 * 手势防抖、冷却、滞回与平滑视角控制状态机
 */
export class GestureStateMachine {
  private readonly opts: Required<GestureStateMachineOptions>;

  private prevTimestampMs: number | null = null;
  private prevWrist: { x: number; y: number } | null = null;
  private lastSeenHandMs: number | null = null;
  private cooldownUntilMs = 0;

  private holdingKind: 'open_palm' | 'fist' | null = null;
  private holdStartMs = 0;

  private isPinching = false;
  private pinchCandidateStartMs: number | null = null;

  private emaCenter: { x: number; y: number } | null = null;
  private emaPointer: { x: number; y: number } | null = null;

  constructor(options: GestureStateMachineOptions = {}) {
    this.opts = { ...DEFAULT_OPTIONS, ...options };
  }

  reset(): void {
    this.prevTimestampMs = null;
    this.prevWrist = null;
    this.lastSeenHandMs = null;
    this.cooldownUntilMs = 0;
    this.holdingKind = null;
    this.holdStartMs = 0;
    this.isPinching = false;
    this.pinchCandidateStartMs = null;
    this.emaCenter = null;
    this.emaPointer = null;
  }

  update(
    landmarks: HandLandmark[] | null,
    nowMs: number,
    currentMode: SceneMode,
  ): GestureOutput {
    if (!landmarks || landmarks.length < 21) {
      this.holdingKind = null;
      this.holdStartMs = 0;
      this.pinchCandidateStartMs = null;
      this.prevWrist = null;

      if (
        this.lastSeenHandMs === null ||
        nowMs - this.lastSeenHandMs >= this.opts.lostHandTimeoutMs
      ) {
        this.isPinching = false;
        this.emaCenter = null;
        this.emaPointer = null;
      }

      return {
        detected: false,
        rawGesture: 'none',
        triggeredMode: null,
        burstImpulse: 0,
        isPinching: this.isPinching,
        pointerNdc: null,
        orbitVelocity: { yaw: 0, pitch: 0 },
        holdProgress: 0,
        holdTargetMode: null,
      };
    }

    const dtSec =
      this.prevTimestampMs !== null ? Math.max(0.001, (nowMs - this.prevTimestampMs) / 1000) : 0.033;

    const classification = classifyHandFrame(landmarks, this.prevWrist, dtSec);
    this.prevTimestampMs = nowMs;
    this.lastSeenHandMs = nowMs;
    this.prevWrist = { x: landmarks[0].x, y: landmarks[0].y };

    // 镜像水平坐标（符合照镜子直觉）
    const mirroredCenter = {
      x: 1 - classification.palmCenter.x,
      y: classification.palmCenter.y,
    };
    const mirroredPinch = {
      x: 1 - classification.pinchPoint.x,
      y: classification.pinchPoint.y,
    };

    if (!this.emaCenter) {
      this.emaCenter = mirroredCenter;
    } else {
      const a = this.opts.emaAlpha;
      this.emaCenter = {
        x: this.emaCenter.x + (mirroredCenter.x - this.emaCenter.x) * a,
        y: this.emaCenter.y + (mirroredCenter.y - this.emaCenter.y) * a,
      };
    }

    if (!this.emaPointer) {
      this.emaPointer = mirroredPinch;
    } else {
      const a = 0.28;
      this.emaPointer = {
        x: this.emaPointer.x + (mirroredPinch.x - this.emaPointer.x) * a,
        y: this.emaPointer.y + (mirroredPinch.y - this.emaPointer.y) * a,
      };
    }

    // 1. 捏合状态滞回判断
    if (this.isPinching) {
      if (classification.pinchRatio > this.opts.pinchExitRatio || classification.curledMainCount === 4) {
        this.isPinching = false;
        this.pinchCandidateStartMs = null;
      }
    } else if (
      classification.pinchRatio < this.opts.pinchEnterRatio &&
      classification.curledMainCount < 4
    ) {
      if (this.pinchCandidateStartMs === null) {
        this.pinchCandidateStartMs = nowMs;
      } else if (nowMs - this.pinchCandidateStartMs >= this.opts.pinchHoldMs) {
        this.isPinching = true;
      }
    } else {
      this.pinchCandidateStartMs = null;
    }

    // 2. 挥散与聚拢状态切换判断
    let triggeredMode: SceneMode | null = null;
    let burstImpulse = 0;
    let holdProgress = 0;
    let holdTargetMode: SceneMode | null = null;

    const inCooldown = nowMs < this.cooldownUntilMs;

    if (!inCooldown && !this.isPinching) {
      if (classification.kind === 'swipe_scatter' && currentMode === 'tree') {
        triggeredMode = 'scattered';
        burstImpulse = clamp((classification.wristSpeed - 1.1) * 0.75, 0.65, 1.85);
        this.cooldownUntilMs = nowMs + this.opts.cooldownMs;
        this.holdingKind = null;
        holdProgress = 1;
        holdTargetMode = 'scattered';
      } else if (classification.kind === 'open_palm' && currentMode === 'tree') {
        holdTargetMode = 'scattered';
        if (this.holdingKind !== 'open_palm') {
          this.holdingKind = 'open_palm';
          this.holdStartMs = nowMs;
        }
        const elapsed = nowMs - this.holdStartMs;
        holdProgress = clamp(elapsed / this.opts.holdDurationMs, 0, 1);
        if (elapsed >= this.opts.holdDurationMs) {
          triggeredMode = 'scattered';
          burstImpulse = 0.85;
          this.cooldownUntilMs = nowMs + this.opts.cooldownMs;
          this.holdingKind = null;
        }
      } else if (classification.kind === 'fist' && currentMode === 'scattered') {
        holdTargetMode = 'tree';
        if (this.holdingKind !== 'fist') {
          this.holdingKind = 'fist';
          this.holdStartMs = nowMs;
        }
        const elapsed = nowMs - this.holdStartMs;
        holdProgress = clamp(elapsed / this.opts.holdDurationMs, 0, 1);
        if (elapsed >= this.opts.holdDurationMs) {
          triggeredMode = 'tree';
          this.cooldownUntilMs = nowMs + this.opts.cooldownMs;
          this.holdingKind = null;
        }
      } else {
        this.holdingKind = null;
      }
    } else {
      this.holdingKind = null;
    }

    // 3. 视角旋转速度：非捏合状态下，手掌偏离画面中心即带动 3D 镜头平滑环绕
    let orbitVelocity = { yaw: 0, pitch: 0 };
    if (!this.isPinching) {
      const dx = applyDeadzone(this.emaCenter.x - 0.5, this.opts.orbitDeadzone);
      const dy = applyDeadzone(this.emaCenter.y - 0.5, this.opts.orbitDeadzone);
      orbitVelocity = {
        yaw: clamp(dx, -1, 1) * 1.45,
        pitch: clamp(dy, -1, 1) * 0.65,
      };
    }

    const pointerNdc = {
      x: clamp(this.emaPointer.x * 2 - 1, -1, 1),
      y: clamp(-(this.emaPointer.y * 2 - 1), -1, 1),
    };

    const effectiveKind: GestureKind = this.isPinching ? 'pinch' : classification.kind;

    return {
      detected: true,
      rawGesture: effectiveKind,
      triggeredMode,
      burstImpulse,
      isPinching: this.isPinching,
      pointerNdc,
      orbitVelocity,
      holdProgress,
      holdTargetMode,
    };
  }
}
