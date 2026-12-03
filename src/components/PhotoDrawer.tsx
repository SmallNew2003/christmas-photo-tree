import { Eye, FolderOpen, RotateCcw, Trash2, Upload, X } from 'lucide-react';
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
  user: '当前来源：本地导入照片（已持久化至浏览器）',
  static: '当前来源：项目静态目录照片（src/assets/photos）',
  default: '当前来源：内置 16 张冬日示例拍立得',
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
    <div className="fixed inset-0 z-40 flex justify-end bg-slate-950/45 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-md flex-col border-l border-white/12 bg-slate-950/92 shadow-2xl backdrop-blur-2xl">
        {/* 头部 */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-amber-100">相片管理</h2>
            <p className="mt-0.5 text-xs text-slate-400">{SOURCE_LABELS[activeSource]}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 上传区 */}
        <div className="border-b border-white/10 p-4">
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-amber-300/35 bg-amber-400/5 px-4 py-5 text-center transition hover:border-amber-300/65 hover:bg-amber-400/10 disabled:opacity-60"
          >
            <Upload className="h-6 w-6 text-amber-300" />
            <div className="text-sm font-medium text-amber-100">
              {uploading ? '正在压缩并挂上圣诞树...' : '点击选择本地照片（支持多选）'}
            </div>
            <div className="text-xs text-slate-400">
              也可直接把图片拖入主窗口，将自动压缩并保存在本地 IndexedDB
            </div>
          </button>

          {activeSource === 'user' && (
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={onResetDefaults}
                className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-slate-300 transition hover:bg-white/12 hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>清空本地照片并恢复默认</span>
              </button>
            </div>
          )}
        </div>

        {/* 照片列表 */}
        <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
          {photos.map((photo) => {
            const isUserPhoto = photo.sourceType === 'user';
            const isEditing = editingId === photo.id;

            return (
              <div
                key={photo.id}
                className="flex items-center gap-3 rounded-xl border border-white/8 bg-white/4 p-2.5 transition hover:border-white/18"
              >
                <img
                  src={photo.src}
                  alt={photo.title}
                  className="h-14 w-14 shrink-0 rounded-lg object-cover ring-1 ring-white/15"
                />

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
                      className="w-full rounded-md border border-amber-300/50 bg-slate-900 px-2 py-1 text-xs text-white outline-none"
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
                      title={isUserPhoto ? '点击编辑相片底部标题' : photo.title}
                      className={`block max-w-full truncate text-left text-sm font-medium ${
                        isUserPhoto
                          ? 'text-slate-100 hover:text-amber-200'
                          : 'cursor-default text-slate-200'
                      }`}
                    >
                      {photo.title}
                    </button>
                  )}
                  <div className="mt-0.5 text-[11px] text-slate-400">
                    {isUserPhoto
                      ? '点击标题可修改 · 本地保存'
                      : photo.sourceType === 'static'
                        ? '静态目录内置照片'
                        : '示例拍立得'}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      onInspectPhoto(photo.id);
                      onClose();
                    }}
                    title="在 3D 场景中特写查看"
                    className="rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-amber-200"
                  >
                    <Eye className="h-4 w-4" />
                  </button>
                  {isUserPhoto && (
                    <button
                      type="button"
                      onClick={() => void onDeletePhoto(photo.id)}
                      title="删除此照片"
                      className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-500/20 hover:text-rose-300"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* 底部部署提示 */}
        <div className="border-t border-white/10 bg-slate-900/60 px-4 py-3 text-[11px] leading-relaxed text-slate-400">
          <div className="flex items-center gap-1.5 font-medium text-slate-300">
            <FolderOpen className="h-3.5 w-3.5 text-amber-300" />
            <span>静态打包分享小提示</span>
          </div>
          <p className="mt-1">
            将照片直接放入项目目录 <code className="text-amber-200">src/assets/photos/</code> 后执行{' '}
            <code className="text-amber-200">npm run build</code>，即可打包为免导入的专属圣诞相册网页。
          </p>
        </div>
      </div>
    </div>
  );
}
