import { Grab, Hand, MousePointerClick, MoveHorizontal, X } from 'lucide-react';

interface GestureGuideModalProps {
  open: boolean;
  onClose: () => void;
}

const GESTURES = [
  {
    icon: Hand,
    title: '张掌 / 挥手',
    detail: '张掌保持 0.35 秒或横向挥手，将圣诞树挥散为飘浮相片云',
  },
  {
    icon: Grab,
    title: '握拳聚拢',
    detail: '飘散状态下握拳保持 0.35 秒，粒子与相片重新汇聚为圣诞树',
  },
  {
    icon: MoveHorizontal,
    title: '移动旋转',
    detail: '手掌左右或上下移动即可环绕视角，移开 1.5 秒后恢复缓慢自转',
  },
  {
    icon: MousePointerClick,
    title: '双指捏合',
    detail: '拇指与食指捏合抓取焦点相片拉近观赏，松开双指平滑归位',
  },
] as const;

export function GestureGuideModal({ open, onClose }: GestureGuideModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#03060f]/60 p-4 backdrop-blur-[3px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="gesture-guide-title"
        className="animate-panel-reveal w-full max-w-[440px] rounded-2xl border border-white/[0.09] bg-[#080e1d]/95 p-6 shadow-[0_24px_64px_rgba(0,0,0,0.6)] backdrop-blur-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2
            id="gesture-guide-title"
            className="text-[15px] font-medium tracking-[0.06em] text-[#f5f2eb]"
          >
            交互方式
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭说明"
            className="flex h-8 w-8 items-center justify-center rounded-full text-[#9aa7bc] transition hover:bg-white/[0.08] hover:text-[#f5f2eb]"
          >
            <X className="h-4 w-4" strokeWidth={1.6} />
          </button>
        </div>

        <div className="mt-4 divide-y divide-white/[0.07]">
          {GESTURES.map(({ icon: Icon, title, detail }) => (
            <div key={title} className="flex items-start gap-3.5 py-3.5 first:pt-2 last:pb-2">
              <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#e6d2ad]/[0.1] text-[#e6d2ad]">
                <Icon className="h-3.5 w-3.5" strokeWidth={1.6} />
              </div>
              <div className="min-w-0">
                <div className="text-[13px] font-medium text-[#f5f2eb]">{title}</div>
                <p className="mt-0.5 text-xs leading-relaxed text-[#9aa7bc]">{detail}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 border-t border-white/[0.08] pt-4 text-[11px] leading-relaxed text-[#9aa7bc]/85">
          鼠标与键盘：拖拽旋转 · 滚轮缩放 · 单击相片特写 ·{' '}
          <kbd className="rounded border border-white/[0.12] bg-white/[0.04] px-1.5 py-0.5 text-[#f5f2eb]">
            Space
          </kbd>{' '}
          挥散 / 聚拢 ·{' '}
          <kbd className="rounded border border-white/[0.12] bg-white/[0.04] px-1.5 py-0.5 text-[#f5f2eb]">
            Esc
          </kbd>{' '}
          退出特写
        </div>
      </div>
    </div>
  );
}
