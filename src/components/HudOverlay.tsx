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
  none: '移动手掌旋转视角',
  open_palm: '张掌保持以挥散',
  swipe_scatter: '已挥散',
  fist: '握拳保持以聚拢',
  pinch: '捏合特写中',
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
    ? '相片特写'
    : mode === 'tree'
      ? '圣诞树'
      : '星云飘散';

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-5 sm:p-7">
      {/* 手势空间准星 */}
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
                ? 'h-8 w-8 border-[#e6d2ad] bg-[#e6d2ad]/18'
                : 'h-5 w-5 border-[#e6d2ad]/65 bg-[#e6d2ad]/5'
            }`}
          >
            <div className="h-1 w-1 rounded-full bg-[#f5f2eb]" />
          </div>
        </div>
      )}

      {/* 顶部极简字标与无框状态 */}
      <header className="flex items-start justify-between gap-6">
        <div className="select-none">
          <h1 className="text-[15px] font-medium tracking-[0.14em] text-[#f5f2eb]/92">
            星光圣诞树
          </h1>
          <p className="mt-0.5 text-[11px] tracking-[0.16em] text-[#9aa7bc]/65 uppercase">
            Winter Photo Gallery
          </p>
        </div>

        <div className="flex flex-col items-end gap-2">
          <div className="flex items-center gap-2 text-xs tracking-[0.06em] text-[#f5f2eb]/80">
            <span
              className={`h-1.5 w-1.5 rounded-full transition-colors duration-300 ${
                mode === 'scattered' ? 'bg-[#e6d2ad]' : 'bg-[#f5f2eb]/70'
              }`}
            />
            <span>{modeLabel}</span>
          </div>

          {cameraStatus === 'active' && (
            <div className="flex flex-col items-end gap-1.5 text-[11px] text-[#9aa7bc]">
              <span>{gestureDetected ? GESTURE_LABEL[rawGesture] : '抬起手掌开始手势控制'}</span>
              {holdProgress > 0.02 && holdTargetMode && (
                <div className="h-[2px] w-32 overflow-hidden rounded-full bg-white/12">
                  <div
                    className="h-full bg-[#e6d2ad] transition-all duration-75"
                    style={{ width: `${Math.round(holdProgress * 100)}%` }}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      {/* 底部区域：特写铭牌 + 单层悬浮控制胶囊 */}
      <div className="flex flex-col items-center gap-3.5">
        {inspectingPhoto && (
          <div className="animate-panel-reveal pointer-events-auto flex items-center gap-4 rounded-full border border-white/[0.1] bg-[#070c18]/78 py-2 pl-5 pr-2.5 shadow-[0_12px_36px_rgba(0,0,0,0.45)] backdrop-blur-xl">
            <div className="flex items-baseline gap-2.5">
              <span className="text-sm font-medium tracking-wide text-[#f5f2eb]">
                {inspectingPhoto.title}
              </span>
              {inspectingPhoto.subtitle && (
                <span className="text-xs text-[#9aa7bc]/80">{inspectingPhoto.subtitle}</span>
              )}
            </div>
            <button
              type="button"
              onClick={onCloseInspect}
              aria-label="退出特写"
              className="flex h-7 w-7 items-center justify-center rounded-full text-[#9aa7bc] transition hover:bg-white/[0.08] hover:text-[#f5f2eb]"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          </div>
        )}

        <nav
          aria-label="场景控制栏"
          className="pointer-events-auto flex items-center gap-1 rounded-full border border-white/[0.09] bg-[#070c18]/70 p-1.5 shadow-[0_16px_44px_rgba(0,0,0,0.48)] backdrop-blur-xl"
        >
          {/* 主操作：摄像头手势 */}
          <button
            type="button"
            onClick={onToggleCamera}
            disabled={cameraStatus === 'initializing'}
            className={`flex items-center gap-2 rounded-full px-4 py-2 text-[13px] font-medium tracking-wide transition duration-200 disabled:opacity-55 ${
              cameraStatus === 'active'
                ? 'bg-[#e6d2ad] text-[#090f1d] hover:bg-[#efe0c4]'
                : 'bg-[#e6d2ad]/[0.14] text-[#f5ece0] hover:bg-[#e6d2ad]/[0.22]'
            }`}
          >
            {cameraStatus === 'initializing' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.75} />
            ) : cameraStatus === 'active' ? (
              <CameraOff className="h-3.5 w-3.5" strokeWidth={1.75} />
            ) : (
              <Camera className="h-3.5 w-3.5" strokeWidth={1.75} />
            )}
            <span>
              {cameraStatus === 'initializing'
                ? '启动中'
                : cameraStatus === 'active'
                  ? '关闭手势'
                  : '手势控制'}
            </span>
          </button>

          {/* 核心状态切换：挥散 / 聚拢 */}
          <button
            type="button"
            onClick={onToggleMode}
            className="flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] text-[#f5f2eb]/88 transition duration-200 hover:bg-white/[0.07] hover:text-[#f5f2eb]"
          >
            {mode === 'tree' ? (
              <>
                <Wind className="h-3.5 w-3.5 text-[#e6d2ad]/85" strokeWidth={1.6} />
                <span>挥散</span>
              </>
            ) : (
              <>
                <Trees className="h-3.5 w-3.5 text-[#e6d2ad]/85" strokeWidth={1.6} />
                <span>聚拢</span>
              </>
            )}
          </button>

          {/* 相册入口 */}
          <button
            type="button"
            onClick={onOpenPhotos}
            className="flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] text-[#f5f2eb]/88 transition duration-200 hover:bg-white/[0.07] hover:text-[#f5f2eb]"
          >
            <Images className="h-3.5 w-3.5 text-[#e6d2ad]/85" strokeWidth={1.6} />
            <span>相册</span>
            <span className="tabular-nums text-[11px] text-[#9aa7bc]">{photoCount}</span>
          </button>

          <span className="mx-1 h-4 w-px bg-white/[0.1]" aria-hidden="true" />

          {/* 辅助图标按钮：画质与帮助 */}
          <button
            type="button"
            onClick={onToggleQuality}
            aria-label={quality === 'high' ? '当前为星光画质，点击切换流畅模式' : '当前为流畅模式，点击切换星光画质'}
            title={quality === 'high' ? '星光画质（点击切换流畅模式）' : '流畅模式（点击切换星光画质）'}
            className={`flex h-8 w-8 items-center justify-center rounded-full transition duration-200 ${
              quality === 'high'
                ? 'text-[#e6d2ad] hover:bg-white/[0.08]'
                : 'text-[#9aa7bc]/75 hover:bg-white/[0.08] hover:text-[#f5f2eb]'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" strokeWidth={1.6} />
          </button>

          <button
            type="button"
            onClick={onOpenGuide}
            aria-label="手势与快捷键说明"
            title="手势与快捷键说明"
            className="flex h-8 w-8 items-center justify-center rounded-full text-[#9aa7bc] transition duration-200 hover:bg-white/[0.08] hover:text-[#f5f2eb]"
          >
            <HelpCircle className="h-3.5 w-3.5" strokeWidth={1.6} />
          </button>
        </nav>
      </div>
    </div>
  );
}
