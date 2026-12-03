import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import type { CameraErrorInfo, HandLandmark } from '@/types/scene';

const LOCAL_WASM_ROOT = '/mediapipe/wasm';
const FALLBACK_WASM_ROOT =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm';

const LOCAL_MODEL_URL = '/mediapipe/models/hand_landmarker.task';
const FALLBACK_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

const DETECT_INTERVAL_MS = 45; // 约 22fps，保证流畅手势且不抢占 3D 渲染线程

async function isBinaryAssetAvailable(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, { method: 'HEAD' });
    if (!res.ok) return false;
    const contentType = (res.headers.get('content-type') ?? '').toLowerCase();
    // 防止 Vite SPA 回退返回 index.html 被误判为存在
    return !contentType.includes('text/html');
  } catch {
    return false;
  }
}

function mapCameraError(err: unknown): CameraErrorInfo {
  if (err && typeof err === 'object' && 'code' in err && 'message' in err) {
    return err as CameraErrorInfo;
  }

  if (err instanceof DOMException) {
    if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
      return {
        code: 'permission_denied',
        message: '摄像头权限被拒绝，请在浏览器地址栏允许访问摄像头后重试（当前仍可用鼠标/键盘操作）。',
      };
    }
    if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
      return {
        code: 'no_camera',
        message: '未检测到可用摄像头设备，已自动保留鼠标与键盘交互模式。',
      };
    }
    if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
      return {
        code: 'unknown',
        message: '摄像头正被其他应用占用，请关闭占用程序后重试。',
      };
    }
  }

  const msg = err instanceof Error ? err.message : String(err);
  return {
    code: 'unknown',
    message: `摄像头或手势引擎启动失败：${msg}`,
  };
}

export interface HandTrackerCallbacks {
  onFrame: (landmarks: HandLandmark[] | null, timestampMs: number) => void;
  onError: (error: CameraErrorInfo) => void;
}

export class HandTracker {
  private landmarker: HandLandmarker | null = null;
  private stream: MediaStream | null = null;
  private videoEl: HTMLVideoElement | null = null;
  private rafId: number | null = null;
  private lastDetectMs = 0;
  private lastVideoTime = -1;
  private running = false;

  async start(
    videoElement: HTMLVideoElement,
    callbacks: HandTrackerCallbacks,
  ): Promise<void> {
    this.stop();

    if (typeof window !== 'undefined' && !window.isSecureContext) {
      const error: CameraErrorInfo = {
        code: 'insecure_context',
        message: '当前页面非安全上下文，浏览器禁止调用摄像头。请使用 localhost 或 HTTPS 访问。',
      };
      callbacks.onError(error);
      throw error;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      const error: CameraErrorInfo = {
        code: 'no_camera',
        message: '当前浏览器不支持摄像头接口，请更换新版 Chrome / Edge / Safari 浏览器。',
      };
      callbacks.onError(error);
      throw error;
    }

    try {
      // 1. 打开前置摄像头
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: 'user',
        },
        audio: false,
      });

      this.videoEl = videoElement;
      videoElement.srcObject = this.stream;
      videoElement.muted = true;
      videoElement.playsInline = true;
      await videoElement.play();

      // 2. 初始化 MediaPipe HandLandmarker（本地优先 + CDN 回退 + GPU/CPU 降级）
      this.landmarker = await this.createLandmarker();
      this.running = true;
      this.lastDetectMs = 0;
      this.lastVideoTime = -1;

      const loop = (nowMs: number) => {
        if (!this.running || !this.videoEl || !this.landmarker) return;
        this.rafId = requestAnimationFrame(loop);

        if (
          document.hidden ||
          this.videoEl.readyState < HTMLMediaElement.HAVE_CURRENT_DATA ||
          nowMs - this.lastDetectMs < DETECT_INTERVAL_MS
        ) {
          return;
        }

        if (this.videoEl.currentTime === this.lastVideoTime) {
          return;
        }
        this.lastVideoTime = this.videoEl.currentTime;
        this.lastDetectMs = nowMs;

        try {
          const result = this.landmarker.detectForVideo(this.videoEl, nowMs);
          const firstHand = result.landmarks?.[0] ?? null;
          callbacks.onFrame(firstHand, nowMs);
        } catch (detectErr) {
          console.warn('[HandTracker] 单帧识别异常:', detectErr);
        }
      };

      this.rafId = requestAnimationFrame(loop);
    } catch (err) {
      this.stop();
      const mapped = mapCameraError(err);
      callbacks.onError(mapped);
      throw mapped;
    }
  }

  private async createLandmarker(): Promise<HandLandmarker> {
    const localWasmReady = await isBinaryAssetAvailable(`${LOCAL_WASM_ROOT}/vision_wasm_internal.js`);
    const wasmRoot = localWasmReady ? LOCAL_WASM_ROOT : FALLBACK_WASM_ROOT;

    const localModelReady = await isBinaryAssetAvailable(LOCAL_MODEL_URL);
    const modelUrl = localModelReady ? LOCAL_MODEL_URL : FALLBACK_MODEL_URL;

    let vision;
    try {
      vision = await FilesetResolver.forVisionTasks(wasmRoot);
    } catch {
      const error: CameraErrorInfo = {
        code: 'model_load_failed',
        message: 'MediaPipe WASM 运行时加载失败，请先执行 npm run prepare:mediapipe 同步本地资源。',
      };
      throw error;
    }

    const createWithDelegate = (delegate: 'GPU' | 'CPU') =>
      HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: modelUrl,
          delegate,
        },
        runningMode: 'VIDEO',
        numHands: 1,
        minHandDetectionConfidence: 0.55,
        minHandPresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });

    try {
      return await createWithDelegate('GPU');
    } catch {
      try {
        return await createWithDelegate('CPU');
      } catch {
        const error: CameraErrorInfo = {
          code: 'model_load_failed',
          message:
            '手势识别模型加载失败。请运行 npm run prepare:mediapipe 将 hand_landmarker.task 下载到 public/mediapipe/models/ 目录。',
        };
        throw error;
      }
    }
  }

  stop(): void {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        track.stop();
      }
      this.stream = null;
    }
    if (this.videoEl) {
      this.videoEl.srcObject = null;
      this.videoEl = null;
    }
    if (this.landmarker) {
      try {
        this.landmarker.close();
      } catch {
        // ignore cleanup error
      }
      this.landmarker = null;
    }
  }
}
