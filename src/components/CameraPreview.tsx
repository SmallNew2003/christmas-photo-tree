import { AlertCircle, ChevronDown, ChevronUp, RefreshCw } from 'lucide-react';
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
  none: '跟踪中',
  open_palm: '张掌',
  swipe_scatter: '挥散',
  fist: '握拳',
  pinch: '捏合',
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
    <div className="fixed bottom-24 right-5 z-30 sm:bottom-7 sm:right-7">
      {/* 始终保留隐藏 video 元素，保证点击开启摄像头时 DOM 引用就绪 */}
      <div
        className={
          showPreviewBox
            ? 'w-48 overflow-hidden rounded-xl border border-white/[0.09] bg-[#070c18]/82 shadow-[0_16px_40px_rgba(0,0,0,0.5)] backdrop-blur-xl sm:w-52'
            : 'pointer-events-none fixed -left-[9999px] h-1 w-1 opacity-0'
        }
      >
        {showPreviewBox && (
          <div className="flex items-center justify-between px-3 py-2 text-[11px]">
            <div className="flex items-center gap-1.5 text-[#f5f2eb]/85">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  status === 'active' ? 'bg-[#e6d2ad]' : 'bg-[#9aa7bc]/60'
                }`}
              />
              <span>
                {status === 'initializing'
                  ? '启动镜头...'
                  : gestureDetected
                    ? SHORT_GESTURE[rawGesture]
                    : '等待手势'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              aria-label={collapsed ? '展开镜头画面' : '折叠镜头画面'}
              className="text-[#9aa7bc] transition hover:text-[#f5f2eb]"
            >
              {collapsed ? (
                <ChevronUp className="h-3.5 w-3.5" strokeWidth={1.6} />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.6} />
              )}
            </button>
          </div>
        )}

        <div
          className={`relative aspect-[4/3] w-full bg-[#060a14] ${
            collapsed && showPreviewBox ? 'hidden' : 'block'
          }`}
        >
          <video
            ref={videoRef}
            playsInline
            muted
            className="h-full w-full -scale-x-100 object-cover opacity-80"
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
        <div className="animate-panel-reveal w-72 rounded-2xl border border-white/[0.1] bg-[#080e1d]/94 p-4 text-xs text-[#f5f2eb] shadow-[0_18px_48px_rgba(0,0,0,0.55)] backdrop-blur-2xl">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#e6d2ad]" strokeWidth={1.6} />
            <div className="space-y-2.5">
              <div className="font-medium text-[#f5f2eb]">手势镜头未开启</div>
              <p className="leading-relaxed text-[#9aa7bc]">{error.message}</p>
              <div className="flex items-center gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={onRetry}
                  className="flex items-center gap-1 rounded-full bg-[#e6d2ad]/[0.16] px-3 py-1.5 text-[11px] font-medium text-[#f5ece0] transition hover:bg-[#e6d2ad]/[0.24]"
                >
                  <RefreshCw className="h-3 w-3" strokeWidth={1.7} />
                  <span>重试</span>
                </button>
                <button
                  type="button"
                  onClick={onDismissError}
                  className="rounded-full px-3 py-1.5 text-[11px] text-[#9aa7bc] transition hover:bg-white/[0.07] hover:text-[#f5f2eb]"
                >
                  继续用鼠标
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
