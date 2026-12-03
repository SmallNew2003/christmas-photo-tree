import { Eye, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import type { ChangeEvent } from 'react';
import { useRef, useState } from 'react';
import type { PhotoItem } from '@/types/scene';

interface PhotoDrawerProps {
  open: boolean;
  photos: PhotoItem[];
  activeSource: 'user' | 'static' | 'default';
  uploading: boolean;
  onClose: () => void;
  onUploadFiles: (files: File[]) => Promise<void>;
  onUpdateTitle: (id: string, title: string) => Promise<void>;
  onDeletePhoto: (id: string) => Promise<void>;
  onResetDefaults: () => Promise<void>;
  onInspectPhoto: (id: string) => void;
}

const SOURCE_LABELS: Record<'user' | 'static' | 'default', string> = {
  user: '我的照片',
  static: '预置相册',
  default: '冬日示例',
};

export function PhotoDrawer({
  open,
  photos,
  activeSource,
  uploading,
  onClose,
  onUploadFiles,
  onUpdateTitle,
  onDeletePhoto,
  onResetDefaults,
  onInspectPhoto,
}: PhotoDrawerProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');

  if (!open) return null;

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = '';
    if (fileList.length > 0) {
      await onUploadFiles(fileList);
    }
  };

  const commitEdit = async (id: string) => {
    setEditingId(null);
    await onUpdateTitle(id, editingText);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-[#03060f]/50 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <aside
        aria-label="相册管理"
        className="animate-drawer-reveal flex h-full w-full max-w-[360px] flex-col border-l border-white/[0.08] bg-[#080d1a]/92 shadow-[-20px_0_50px_rgba(0,0,0,0.5)] backdrop-blur-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 头部 */}
        <div className="flex items-center justify-between border-b border-white/[0.07] px-6 py-5">
          <div className="flex items-baseline gap-2.5">
            <h2 className="text-[15px] font-medium tracking-[0.06em] text-[#f5f2eb]">相册</h2>
            <span className="tabular-nums text-xs text-[#9aa7bc]">
              {SOURCE_LABELS[activeSource]} · {photos.length} 张
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭相册"
            className="flex h-8 w-8 items-center justify-center rounded-full text-[#9aa7bc] transition hover:bg-white/[0.07] hover:text-[#f5f2eb]"
          >
            <X className="h-4 w-4" strokeWidth={1.6} />
          </button>
        </div>

        {/* 导入操作栏 */}
        <div className="border-b border-white/[0.07] px-6 py-4">
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handleFileChange}
            className="hidden"
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
              className="flex flex-1 items-center justify-center gap-2 rounded-full bg-[#e6d2ad]/[0.14] px-4 py-2.5 text-[13px] font-medium text-[#f5ece0] transition hover:bg-[#e6d2ad]/[0.22] disabled:opacity-55"
            >
              <Plus className="h-4 w-4" strokeWidth={1.75} />
              <span>{uploading ? '导入中...' : '导入本地照片'}</span>
            </button>

            {activeSource === 'user' && (
              <button
                type="button"
                onClick={onResetDefaults}
                title="清空已导入照片并恢复默认示例"
                className="flex items-center gap-1.5 rounded-full border border-white/[0.09] px-3.5 py-2.5 text-xs text-[#9aa7bc] transition hover:bg-white/[0.06] hover:text-[#f5f2eb]"
              >
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.6} />
                <span>恢复默认</span>
              </button>
            )}
          </div>
          <p className="mt-2.5 text-center text-[11px] text-[#9aa7bc]/70">
            也可直接将多张图片拖入画面，保存于当前浏览器
          </p>
        </div>

        {/* 扁平细分割线相片列表 */}
        <div className="flex-1 divide-y divide-white/[0.06] overflow-y-auto px-6">
          {photos.map((photo) => {
            const isUserPhoto = photo.sourceType === 'user';
            const isEditing = editingId === photo.id;

            return (
              <div
                key={photo.id}
                className="group flex items-center gap-3.5 py-3 transition"
              >
                <button
                  type="button"
                  onClick={() => {
                    onInspectPhoto(photo.id);
                    onClose();
                  }}
                  aria-label={`特写查看 ${photo.title}`}
                  className="h-12 w-12 shrink-0 overflow-hidden rounded-lg ring-1 ring-white/[0.1] transition group-hover:ring-[#e6d2ad]/40"
                >
                  <img
                    src={photo.src}
                    alt={photo.title}
                    className="h-full w-full object-cover"
                  />
                </button>

                <div className="min-w-0 flex-1">
                  {isEditing ? (
                    <input
                      autoFocus
                      value={editingText}
                      onChange={(e) => setEditingText(e.target.value)}
                      onBlur={() => void commitEdit(photo.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') void commitEdit(photo.id);
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                      className="w-full rounded-md border border-[#e6d2ad]/45 bg-[#0e172a] px-2 py-1 text-xs text-[#f5f2eb] outline-none"
                    />
                  ) : (
                    <button
                      type="button"
                      disabled={!isUserPhoto}
                      onClick={() => {
                        if (!isUserPhoto) return;
                        setEditingId(photo.id);
                        setEditingText(photo.title);
                      }}
                      title={isUserPhoto ? '点击修改相片标题' : photo.title}
                      className={`block max-w-full truncate text-left text-[13px] font-medium ${
                        isUserPhoto
                          ? 'text-[#f5f2eb] hover:text-[#e6d2ad]'
                          : 'cursor-default text-[#f5f2eb]/90'
                      }`}
                    >
                      {photo.title}
                    </button>
                  )}
                  <div className="mt-0.5 text-[11px] text-[#9aa7bc]/70">
                    {photo.subtitle || (isUserPhoto ? '点击标题可编辑' : SOURCE_LABELS[activeSource])}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      onInspectPhoto(photo.id);
                      onClose();
                    }}
                    title="在 3D 场景中特写查看"
                    aria-label={`特写查看 ${photo.title}`}
                    className="flex h-8 w-8 items-center justify-center rounded-full text-[#9aa7bc] transition hover:bg-white/[0.08] hover:text-[#e6d2ad]"
                  >
                    <Eye className="h-3.5 w-3.5" strokeWidth={1.6} />
                  </button>
                  {isUserPhoto && (
                    <button
                      type="button"
                      onClick={() => void onDeletePhoto(photo.id)}
                      title="删除照片"
                      aria-label={`删除 ${photo.title}`}
                      className="flex h-8 w-8 items-center justify-center rounded-full text-[#9aa7bc]/80 transition hover:bg-white/[0.08] hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.6} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </aside>
    </div>
  );
}
