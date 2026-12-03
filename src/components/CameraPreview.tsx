import { AlertTriangle, ChevronDown, ChevronUp, RefreshCw, Video } from 'lucide-react';
import type { RefObject } from 'react';
import { useState } from 'react';
import type { CameraErrorInfo, CameraStatus, GestureKind } from '@/types/scene';

interface CameraPreviewProps {
  videoRef: RefObject<HTMLVideoElement>;
  canvasRef: RefObject<HTMLCanvasElement>;
  status: CameraStatus;
  error: CameraErrorInfo | null;
  gestureDetected: boolean;
  rawGesture: GestureKind;
  onRetry: () => void;
  onDismissError: () => void;
}

const SHORT_GESTURE: Record<GestureKind, string> = {
  none: '自然手势',
  open_palm: '张开手掌',
  swipe_scatter: '挥手挥散',
  fist: '握拳聚拢',
  pinch: '双指捏合',
};

export function CameraPreview({
  videoRef,
  canvasRef,
  status,
  error,
  gestureDetected,
  rawGesture,
  onRetry,
  onDismissError,
}: CameraPreviewProps) {
  const [collapsed, setCollapsed] = useState(false);

  const showPreviewBox = status === 'active' || status === 'initializing';

  return (
    <div className="fixed bottom-24 right-4 z-30 sm:bottom-6 sm:right-6">
      {/* 始终保留隐藏 video 元素，保证点击开启摄像头时 DOM 引用就绪 */}
      <div
        className={
          showPreviewBox
            ? 'w-52 overflow-hidden rounded-2xl border border-white/15 bg-slate-950/80 shadow-2xl backdrop-blur-xl sm:w-60'
            : 'pointer-events-none fixed -left-[9999px] h-1 w-1 opacity-0'
        }
      >
        {showPreviewBox && (
          <div className="flex items-center justify-between border-b border-white/10 px-3 py-1.5 text-xs">
            <div className="flex items-center gap-1.5 text-slate-200">
              <Video className="h-3.5 w-3.5 text-emerald-400" />
              <span>{status === 'initializing' ? '加载手势引擎...' : '手势镜头'}</span>
            </div>
            <div className="flex items-center gap-2">
              {status === 'active' && (
                <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-amber-200">
                  {gestureDetected ? SHORT_GESTURE[rawGesture] : '未检测到手'}
                </span>
              )}
              <button
                type="button"
                onClick={() => setCollapsed((v) => !v)}
                className="text-slate-400 transition hover:text-white"
                title={collapsed ? '展开画面' : '折叠画面'}
              >
                {collapsed ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>
        )}

        <div className={`relative aspect-[4/3] w-full bg-slate-900 ${collapsed && showPreviewBox ? 'hidden' : 'block'}`}>
          <video
            ref={videoRef}
            playsInline
            muted
            className="h-full w-full -scale-x-100 object-cover opacity-85"
          />
          <canvas
            ref={canvasRef}
            width={320}
            height={240}
            className="pointer-events-none absolute inset-0 h-full w-full"
          />
        </div>
      </div>

      {status === 'error' && error && (
        <div className="w-72 rounded-2xl border border-amber-400/35 bg-slate-950/90 p-4 text-xs text-slate-200 shadow-2xl backdrop-blur-xl">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            <div className="space-y-2">
              <div className="font-medium text-amber-200">摄像头手势未启用</div>
              <p className="leading-relaxed text-slate-300">{error.message}</p>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={onRetry}
                  className="flex items-center gap-1 rounded-lg bg-amber-400/20 px-2.5 py-1 text-amber-100 transition hover:bg-amber-400/30"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>重试</span>
                </button>
                <button
                  type="button"
                  onClick={onDismissError}
                  className="rounded-lg bg-white/8 px-2.5 py-1 text-slate-300 transition hover:bg-white/15"
                >
                  仅用鼠标操作
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
