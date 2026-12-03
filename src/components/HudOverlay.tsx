import {
  Camera,
  CameraOff,
  HelpCircle,
  Images,
  Loader2,
  Sparkles,
  Trees,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import type {
  CameraStatus,
  GestureKind,
  PhotoItem,
  RenderQuality,
  SceneMode,
} from '@/types/scene';

interface HudOverlayProps {
  mode: SceneMode;
  quality: RenderQuality;
  cameraStatus: CameraStatus;
  photoCount: number;
  inspectingPhoto: PhotoItem | null;
  gestureDetected: boolean;
  rawGesture: GestureKind;
  holdProgress: number;
  holdTargetMode: SceneMode | null;
  pointerNdc: { x: number; y: number } | null;
  isPinching: boolean;
  onToggleCamera: () => void;
  onToggleMode: () => void;
  onOpenPhotos: () => void;
  onToggleQuality: () => void;
  onOpenGuide: () => void;
  onCloseInspect: () => void;
}

const GESTURE_LABEL: Record<GestureKind, string> = {
  none: '手掌移动控制视角',
  open_palm: '张开手掌 - 准备挥散',
  swipe_scatter: '挥手挥散圣诞树',
  fist: '握拳 - 准备聚拢还原',
  pinch: '双指捏合 - 特写抓取中',
};

export function HudOverlay({
  mode,
  quality,
  cameraStatus,
  photoCount,
  inspectingPhoto,
  gestureDetected,
  rawGesture,
  holdProgress,
  holdTargetMode,
  pointerNdc,
  isPinching,
  onToggleCamera,
  onToggleMode,
  onOpenPhotos,
  onToggleQuality,
  onOpenGuide,
  onCloseInspect,
}: HudOverlayProps) {
  const modeLabel = inspectingPhoto
    ? '相片特写模式'
    : mode === 'tree'
      ? '圣诞树常态'
      : '空中飘散相片云';

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-6">
      {/* 手势准星反馈 */}
      {cameraStatus === 'active' && gestureDetected && pointerNdc && (
        <div
          className="pointer-events-none fixed z-10 -translate-x-1/2 -translate-y-1/2 transition-transform duration-75"
          style={{
            left: `${((pointerNdc.x + 1) * 0.5) * 100}%`,
            top: `${((1 - pointerNdc.y) * 0.5) * 100}%`,
          }}
        >
          <div
            className={`flex items-center justify-center rounded-full border transition-all duration-150 ${
              isPinching
                ? 'h-9 w-9 border-amber-300 bg-amber-300/25 shadow-[0_0_24px_rgba(251,191,36,0.75)]'
                : 'h-6 w-6 border-amber-200/70 bg-amber-200/10 shadow-[0_0_12px_rgba(251,191,36,0.35)]'
            }`}
          >
            <div className="h-1.5 w-1.5 rounded-full bg-amber-200" />
          </div>
        </div>
      )}

      {/* 顶部栏 */}
      <div className="flex items-start justify-between gap-4">
        <div className="pointer-events-auto rounded-2xl border border-white/10 bg-slate-950/55 px-4 py-2.5 backdrop-blur-md">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-amber-300" />
            <h1 className="text-sm font-semibold tracking-wide text-amber-100 sm:text-base">
              星光圣诞树相册
            </h1>
          </div>
          <p className="mt-0.5 text-xs text-slate-400">
            拖拽本地照片即可挂上树身 · 空格键可快速挥散或聚拢
          </p>
        </div>

        <div className="flex flex-col items-end gap-2">
          <div className="flex items-center gap-2 rounded-full border border-amber-300/25 bg-slate-950/65 px-3.5 py-1.5 text-xs font-medium text-amber-100 backdrop-blur-md">
            <span
              className={`h-2 w-2 rounded-full ${
                mode === 'scattered' ? 'bg-sky-400' : 'bg-emerald-400'
              }`}
            />
            <span>{modeLabel}</span>
          </div>

          {cameraStatus === 'active' && (
            <div className="w-56 rounded-xl border border-white/10 bg-slate-950/65 px-3 py-2 text-xs backdrop-blur-md">
              <div className="flex items-center justify-between text-slate-200">
                <span>{gestureDetected ? GESTURE_LABEL[rawGesture] : '请在镜头前抬起手掌'}</span>
              </div>
              {holdProgress > 0.02 && holdTargetMode && (
                <div className="mt-1.5">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-300 to-yellow-200 transition-all duration-75"
                      style={{ width: `${Math.round(holdProgress * 100)}%` }}
                    />
                  </div>
                  <div className="mt-1 text-[11px] text-amber-200/80">
                    {holdTargetMode === 'scattered' ? '继续保持以挥散圣诞树' : '继续保持以聚拢还原'}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 底部区域：特写标题卡片 + 操作工具条 */}
      <div className="flex flex-col items-center gap-3">
        {inspectingPhoto && (
          <div className="pointer-events-auto flex items-center gap-4 rounded-2xl border border-amber-200/25 bg-slate-950/75 px-5 py-2.5 backdrop-blur-md">
            <div>
              <div className="text-sm font-medium text-amber-100">{inspectingPhoto.title}</div>
              {inspectingPhoto.subtitle && (
                <div className="text-xs text-slate-400">{inspectingPhoto.subtitle}</div>
              )}
            </div>
            <button
              type="button"
              onClick={onCloseInspect}
              className="flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs text-slate-200 transition hover:bg-white/15"
            >
              <X className="h-3.5 w-3.5" />
              <span>退出特写</span>
            </button>
          </div>
        )}

        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-white/12 bg-slate-950/65 p-2 shadow-2xl backdrop-blur-xl">
          <button
            type="button"
            onClick={onToggleCamera}
            disabled={cameraStatus === 'initializing'}
            className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-medium transition sm:text-sm ${
              cameraStatus === 'active'
                ? 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/40 hover:bg-emerald-500/30'
                : 'bg-amber-400/20 text-amber-100 ring-1 ring-amber-300/40 hover:bg-amber-400/30'
            } disabled:opacity-60`}
          >
            {cameraStatus === 'initializing' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : cameraStatus === 'active' ? (
              <CameraOff className="h-4 w-4" />
            ) : (
              <Camera className="h-4 w-4" />
            )}
            <span>
              {cameraStatus === 'initializing'
                ? '启动手势识别中...'
                : cameraStatus === 'active'
                  ? '关闭摄像头手势'
                  : '开启摄像头手势'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleMode}
            className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/8 px-3.5 py-2 text-xs font-medium text-slate-100 transition hover:bg-white/15 sm:text-sm"
          >
            {mode === 'tree' ? (
              <>
                <Wind className="h-4 w-4 text-sky-300" />
                <span>挥散圣诞树</span>
              </>
            ) : (
              <>
                <Trees className="h-4 w-4 text-emerald-300" />
                <span>聚拢还原圣诞树</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenPhotos}
            className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/8 px-3.5 py-2 text-xs font-medium text-slate-100 transition hover:bg-white/15 sm:text-sm"
          >
            <Images className="h-4 w-4 text-amber-300" />
            <span>照片管理 ({photoCount})</span>
          </button>

          <button
            type="button"
            onClick={onToggleQuality}
            title="切换星光泛光画质或低耗流畅模式"
            className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-slate-300 transition hover:bg-white/12 hover:text-white"
          >
            <Zap className="h-3.5 w-3.5 text-amber-300" />
            <span>{quality === 'high' ? '星光画质' : '流畅模式'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenGuide}
            title="查看手势与快捷键说明"
            className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-slate-300 transition hover:bg-white/12 hover:text-white"
          >
            <HelpCircle className="h-3.5 w-3.5" />
            <span>手势指南</span>
          </button>
        </div>
      </div>
    </div>
  );
}
