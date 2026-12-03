import type { PhotoItem } from '@/types/scene';

const DB_NAME = 'christmas-photo-tree-db';
const DB_VERSION = 1;
const STORE_NAME = 'photos';
const MAX_IMAGE_EDGE = 1024;

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('当前环境不支持 IndexedDB'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('打开 IndexedDB 失败'));
  });
}

function runTransaction<T>(
  mode: IDBTransactionMode,
  executor: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return openDatabase().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, mode);
        const store = tx.objectStore(STORE_NAME);
        const req = executor(store);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error ?? new Error('IndexedDB 操作失败'));
        tx.oncomplete = () => db.close();
        tx.onerror = () => {
          db.close();
          reject(tx.error ?? new Error('IndexedDB 事务失败'));
        };
      }),
  );
}

export async function listUserPhotos(): Promise<PhotoItem[]> {
  try {
    const items = await runTransaction<PhotoItem[]>('readonly', (store) => store.getAll());
    return items.sort((a, b) => a.createdAt - b.createdAt);
  } catch {
    return [];
  }
}

export async function putUserPhoto(item: PhotoItem): Promise<void> {
  await runTransaction('readwrite', (store) => store.put(item));
}

export async function updateUserPhotoTitle(id: string, title: string): Promise<PhotoItem | null> {
  const existing = await runTransaction<PhotoItem | undefined>('readonly', (store) =>
    store.get(id),
  );
  if (!existing) return null;
  const updated: PhotoItem = {
    ...existing,
    title: title.trim() || existing.title,
  };
  await putUserPhoto(updated);
  return updated;
}

export async function deleteUserPhoto(id: string): Promise<void> {
  await runTransaction('readwrite', (store) => store.delete(id));
}

export async function clearUserPhotos(): Promise<void> {
  await runTransaction('readwrite', (store) => store.clear());
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(reader.error ?? new Error('读取文件失败'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('图片解码失败'));
    img.src = src;
  });
}

/**
 * 将本地上传图片等比压缩至长边不超过 maxEdge，降低 WebGL 显存与 IndexedDB 体积
 */
export async function compressImageFile(
  file: File,
  maxEdge = MAX_IMAGE_EDGE,
): Promise<{ dataUrl: string; aspectRatio: number }> {
  const rawUrl = await readFileAsDataUrl(file);
  if (typeof document === 'undefined') {
    return { dataUrl: rawUrl, aspectRatio: 4 / 3 };
  }

  const img = await loadImageElement(rawUrl);
  const srcW = Math.max(1, img.naturalWidth || img.width);
  const srcH = Math.max(1, img.naturalHeight || img.height);
  const aspectRatio = srcW / srcH;

  const scale = Math.min(1, maxEdge / Math.max(srcW, srcH));
  const targetW = Math.max(1, Math.round(srcW * scale));
  const targetH = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { dataUrl: rawUrl, aspectRatio };
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, targetW, targetH);

  const mime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
  const dataUrl = canvas.toDataURL(mime, 0.86);
  return { dataUrl, aspectRatio };
}

function stripExtension(filename: string): string {
  return filename.replace(/\.[^.]+$/, '').slice(0, 28) || '美好瞬间';
}

export async function addUserPhotosFromFiles(files: File[]): Promise<PhotoItem[]> {
  const imageFiles = files.filter((file) => file.type.startsWith('image/'));
  const added: PhotoItem[] = [];
  const baseTime = Date.now();

  for (let i = 0; i < imageFiles.length; i++) {
    const file = imageFiles[i];
    try {
      const { dataUrl, aspectRatio } = await compressImageFile(file);
      const item: PhotoItem = {
        id: `user-${baseTime}-${i}-${Math.random().toString(36).slice(2, 7)}`,
        title: stripExtension(file.name),
        subtitle: new Date().toLocaleDateString('zh-CN'),
        src: dataUrl,
        sourceType: 'user',
        aspectRatio,
        createdAt: baseTime + i,
      };
      await putUserPhoto(item);
      added.push(item);
    } catch (err) {
      console.warn(`[photoStore] 跳过无法处理的图片 ${file.name}:`, err);
    }
  }

  return added;
}
