import { Grab, Hand, MousePointerClick, MoveHorizontal, Sparkles, X } from 'lucide-react';

interface GestureGuideModalProps {
  open: boolean;
  onClose: () => void;
}

export function GestureGuideModal({ open, onClose }: GestureGuideModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-3xl border border-white/15 bg-slate-950/95 p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-amber-300" />
            <h2 className="text-lg font-semibold text-amber-100">手势与交互指南</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5">
            <div className="flex items-center gap-2 text-sm font-medium text-amber-200">
              <Hand className="h-4 w-4" />
              <span>张开手掌 / 快速挥手</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              在圣诞树常态下张掌保持约 0.35 秒，或直接横向挥手，将整棵圣诞树挥散为满空飘浮的星云与相片海。
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5">
            <div className="flex items-center gap-2 text-sm font-medium text-emerald-300">
              <Grab className="h-4 w-4" />
              <span>握拳聚拢</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              在空中飘散态下握紧拳头保持约 0.35 秒，所有粒子与相片会沿柔和轨迹重新汇聚成圣诞树。
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5">
            <div className="flex items-center gap-2 text-sm font-medium text-sky-300">
              <MoveHorizontal className="h-4 w-4" />
              <span>手掌移动旋转</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              手掌在画面左右或上下移动时，3D 镜头会跟随平滑环绕旋转；放下手 1.5 秒后恢复自动悠闲旋转。
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5">
            <div className="flex items-center gap-2 text-sm font-medium text-pink-300">
              <MousePointerClick className="h-4 w-4" />
              <span>双指捏合特写</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              将金色准星对准相片，拇指与食指捏合即可将相片拉至眼前放大观赏，松开双指平滑归位。
            </p>
          </div>
        </div>

        <div className="mt-4 rounded-2xl border border-amber-300/15 bg-amber-300/5 px-4 py-3 text-xs text-slate-300">
          <span className="font-medium text-amber-200">鼠标与键盘兜底：</span>
          拖拽旋转视角 · 滚轮缩放距离 · 单击任意相片特写 · 按 <kbd className="rounded bg-white/10 px-1.5 py-0.5 text-amber-100">Space</kbd> 切换挥散与聚拢 · 按 <kbd className="rounded bg-white/10 px-1.5 py-0.5 text-amber-100">Esc</kbd> 退出特写。
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-amber-400/20 px-5 py-2 text-sm font-medium text-amber-100 ring-1 ring-amber-300/40 transition hover:bg-amber-400/30"
          >
            知道了
          </button>
        </div>
      </div>
    </div>
  );
}
