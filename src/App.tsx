import { Upload } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CameraPreview } from '@/components/CameraPreview';
import { GestureGuideModal } from '@/components/GestureGuideModal';
import { HudOverlay } from '@/components/HudOverlay';
import { PhotoDrawer } from '@/components/PhotoDrawer';
import { GestureStateMachine } from '@/core/gestureStateMachine';
import { SceneEngine } from '@/engine/SceneEngine';
import { loadPhotoCollection } from '@/storage/photoLoader';
import {
  addUserPhotosFromFiles,
  clearUserPhotos,
  deleteUserPhoto,
  updateUserPhotoTitle,
} from '@/storage/photoStore';
import type {
  CameraErrorInfo,
  CameraStatus,
  GestureKind,
  PhotoItem,
  RenderQuality,
  SceneMode,
} from '@/types/scene';
import { HandTracker } from '@/vision/handTracker';
import { drawHandSkeleton } from '@/vision/skeletonOverlay';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SceneEngine | null>(null);
  const trackerRef = useRef<HandTracker | null>(null);
  const fsmRef = useRef<GestureStateMachine>(new GestureStateMachine());
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const skeletonCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [activeSource, setActiveSource] = useState<'user' | 'static' | 'default'>('default');
  const [uploading, setUploading] = useState(false);

  const [mode, setMode] = useState<SceneMode>('tree');
  const [quality, setQuality] = useState<RenderQuality>('high');
  const [inspectingPhotoId, setInspectingPhotoId] = useState<string | null>(null);

  const [cameraStatus, setCameraStatus] = useState<CameraStatus>('idle');
  const [cameraError, setCameraError] = useState<CameraErrorInfo | null>(null);

  const [gestureDetected, setGestureDetected] = useState(false);
  const [rawGesture, setRawGesture] = useState<GestureKind>('none');
  const [holdProgress, setHoldProgress] = useState(0);
  const [holdTargetMode, setHoldTargetMode] = useState<SceneMode | null>(null);
  const [pointerNdc, setPointerNdc] = useState<{ x: number; y: number } | null>(null);
  const [isPinching, setIsPinching] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [draggingFiles, setDraggingFiles] = useState(false);

  const refreshPhotos = useCallback(async () => {
    const loaded = await loadPhotoCollection();
    setPhotos(loaded.photos);
    setActiveSource(loaded.activeSource);
    engineRef.current?.setPhotos(loaded.photos);
  }, []);

  // 初始化 3D 场景引擎与照片集合
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new SceneEngine(container, {
      onSnapshotChange: (snapshot) => {
        setMode(snapshot.mode);
        setInspectingPhotoId(snapshot.inspectingPhotoId);
        setQuality(snapshot.quality);
      },
    });
    engineRef.current = engine;
    void refreshPhotos();

    return () => {
      trackerRef.current?.stop();
      trackerRef.current = null;
      engine.dispose();
      engineRef.current = null;
    };
  }, [refreshPhotos]);

  const stopCamera = useCallback(() => {
    trackerRef.current?.stop();
    trackerRef.current = null;
    fsmRef.current.reset();
    engineRef.current?.clearGestureInput();
    if (skeletonCanvasRef.current) {
      drawHandSkeleton(skeletonCanvasRef.current, null, 'none');
    }
    setCameraStatus('idle');
    setGestureDetected(false);
    setRawGesture('none');
    setHoldProgress(0);
    setHoldTargetMode(null);
    setPointerNdc(null);
    setIsPinching(false);
  }, []);

  const startCamera = useCallback(async () => {
    const videoEl = videoRef.current;
    if (!videoEl) return;

    setCameraStatus('initializing');
    setCameraError(null);
    fsmRef.current.reset();

    const tracker = new HandTracker();
    trackerRef.current = tracker;

    try {
      await tracker.start(videoEl, {
        onFrame: (landmarks, timestampMs) => {
          const currentMode = engineRef.current?.getMode() ?? 'tree';
          const output = fsmRef.current.update(landmarks, timestampMs, currentMode);
          engineRef.current?.applyGesture(output);

          if (skeletonCanvasRef.current) {
            drawHandSkeleton(skeletonCanvasRef.current, landmarks, output.rawGesture);
          }

          setGestureDetected(output.detected);
          setRawGesture(output.rawGesture);
          setHoldProgress(output.holdProgress);
          setHoldTargetMode(output.holdTargetMode);
          setPointerNdc(output.pointerNdc);
          setIsPinching(output.isPinching);
        },
        onError: (err) => {
          setCameraError(err);
          setCameraStatus('error');
          engineRef.current?.clearGestureInput();
        },
      });
      setCameraStatus('active');
    } catch {
      // 错误已通过 onError 回调同步到 UI 状态
    }
  }, []);

  const handleToggleCamera = useCallback(() => {
    if (cameraStatus === 'active' || cameraStatus === 'initializing') {
      stopCamera();
    } else {
      void startCamera();
    }
  }, [cameraStatus, startCamera, stopCamera]);

  const handleUploadFiles = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return;
      setUploading(true);
      try {
        await addUserPhotosFromFiles(files);
        await refreshPhotos();
      } finally {
        setUploading(false);
      }
    },
    [refreshPhotos],
  );

  const handleUpdateTitle = useCallback(
    async (id: string, title: string) => {
      await updateUserPhotoTitle(id, title);
      await refreshPhotos();
    },
    [refreshPhotos],
  );

  const handleDeletePhoto = useCallback(
    async (id: string) => {
      await deleteUserPhoto(id);
      await refreshPhotos();
    },
    [refreshPhotos],
  );

  const handleResetDefaults = useCallback(async () => {
    await clearUserPhotos();
    await refreshPhotos();
  }, [refreshPhotos]);

  // 键盘快捷键与整页拖拽导入
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        engineRef.current?.toggleMode();
      } else if (e.code === 'Escape') {
        if (guideOpen) {
          setGuideOpen(false);
        } else if (drawerOpen) {
          setDrawerOpen(false);
        } else {
          engineRef.current?.inspectPhoto(null);
        }
      }
    };

    let dragDepth = 0;
    const onDragEnter = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
      dragDepth += 1;
      setDraggingFiles(true);
    };
    const onDragOver = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
    };
    const onDragLeave = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
      dragDepth = Math.max(0, dragDepth - 1);
      if (dragDepth === 0) setDraggingFiles(false);
    };
    const onDrop = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
      dragDepth = 0;
      setDraggingFiles(false);
      const files = Array.from(e.dataTransfer.files ?? []);
      void handleUploadFiles(files);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, [drawerOpen, guideOpen, handleUploadFiles]);

  const inspectingPhoto = useMemo(
    () => photos.find((p) => p.id === inspectingPhotoId) ?? null,
    [photos, inspectingPhotoId],
  );

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#050814]">
      {/* 3D WebGL 画布容器 */}
      <div ref={mountRef} className="h-full w-full" />

      {/* 极简 HUD 浮层 */}
      <HudOverlay
        mode={mode}
        quality={quality}
        cameraStatus={cameraStatus}
        photoCount={photos.length}
        inspectingPhoto={inspectingPhoto}
        gestureDetected={gestureDetected}
        rawGesture={rawGesture}
        holdProgress={holdProgress}
        holdTargetMode={holdTargetMode}
        pointerNdc={pointerNdc}
        isPinching={isPinching}
        onToggleCamera={handleToggleCamera}
        onToggleMode={() => engineRef.current?.toggleMode()}
        onOpenPhotos={() => setDrawerOpen(true)}
        onToggleQuality={() =>
          engineRef.current?.setQuality(quality === 'high' ? 'balanced' : 'high')
        }
        onOpenGuide={() => setGuideOpen(true)}
        onCloseInspect={() => engineRef.current?.inspectPhoto(null)}
      />

      {/* 摄像头画中画与骨架跟踪 */}
      <CameraPreview
        videoRef={videoRef}
        canvasRef={skeletonCanvasRef}
        status={cameraStatus}
        error={cameraError}
        gestureDetected={gestureDetected}
        rawGesture={rawGesture}
        onRetry={() => void startCamera()}
        onDismissError={() => {
          setCameraError(null);
          setCameraStatus('idle');
        }}
      />

      {/* 右侧相册管理抽屉 */}
      <PhotoDrawer
        open={drawerOpen}
        photos={photos}
        activeSource={activeSource}
        uploading={uploading}
        onClose={() => setDrawerOpen(false)}
        onUploadFiles={handleUploadFiles}
        onUpdateTitle={handleUpdateTitle}
        onDeletePhoto={handleDeletePhoto}
        onResetDefaults={handleResetDefaults}
        onInspectPhoto={(id) => engineRef.current?.inspectPhoto(id)}
      />

      {/* 手势指引弹窗 */}
      <GestureGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />

      {/* 整页文件拖拽上传遮罩 */}
      {draggingFiles && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-[#040814]/70 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-2.5 rounded-2xl border border-[#e6d2ad]/40 bg-[#080e1d]/88 px-10 py-8 text-center shadow-[0_24px_60px_rgba(0,0,0,0.55)]">
            <Upload className="h-7 w-7 text-[#e6d2ad]" strokeWidth={1.5} />
            <div className="text-sm font-medium tracking-wide text-[#f5f2eb]">
              松开以添加照片
            </div>
            <div className="text-xs text-[#9aa7bc]">支持多张图片同时拖入</div>
          </div>
        </div>
      )}
    </div>
  );
}
