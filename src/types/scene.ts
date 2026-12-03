export type SceneMode = 'tree' | 'scattered';

export type GestureKind =
  | 'none'
  | 'open_palm'
  | 'fist'
  | 'pinch'
  | 'swipe_scatter';

export type RenderQuality = 'high' | 'balanced';

export type CameraStatus = 'idle' | 'initializing' | 'active' | 'error';

export type CameraErrorCode =
  | 'permission_denied'
  | 'no_camera'
  | 'insecure_context'
  | 'model_load_failed'
  | 'unknown';

export interface CameraErrorInfo {
  code: CameraErrorCode;
  message: string;
}

export interface PhotoItem {
  id: string;
  title: string;
  subtitle?: string;
  src: string;
  sourceType: 'default' | 'static' | 'user';
  aspectRatio: number;
  createdAt: number;
}

export interface Point3D {
  x: number;
  y: number;
  z: number;
}

export interface PhotoSlot {
  position: Point3D;
  rotation: Point3D;
  floatPhase: number;
  floatSpeed: number;
  floatAmplitude: number;
}

export interface TreeParticleBuffers {
  count: number;
  treePositions: Float32Array;
  scatterPositions: Float32Array;
  colors: Float32Array;
  sizes: Float32Array;
  phases: Float32Array;
  kinds: Float32Array;
}

export interface HandLandmark {
  x: number;
  y: number;
  z: number;
}

export interface GestureClassification {
  kind: GestureKind;
  pinchRatio: number;
  palmCenter: { x: number; y: number };
  pinchPoint: { x: number; y: number };
  wristSpeed: number;
  extendedCount: number;
  curledMainCount: number;
}

export interface GestureOutput {
  detected: boolean;
  rawGesture: GestureKind;
  triggeredMode: SceneMode | null;
  burstImpulse: number;
  isPinching: boolean;
  pointerNdc: { x: number; y: number } | null;
  orbitVelocity: { yaw: number; pitch: number };
  holdProgress: number;
  holdTargetMode: SceneMode | null;
}

export interface SceneSnapshot {
  mode: SceneMode;
  inspectingPhotoId: string | null;
  quality: RenderQuality;
}
