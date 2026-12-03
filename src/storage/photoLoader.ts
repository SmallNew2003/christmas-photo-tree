import { getDefaultPhotos } from '@/storage/defaultPhotos';
import { listUserPhotos } from '@/storage/photoStore';
import type { PhotoItem } from '@/types/scene';

export interface LoadedPhotoCollection {
  photos: PhotoItem[];
  activeSource: 'user' | 'static' | 'default';
  userCount: number;
  staticCount: number;
}

const staticPhotoModules = import.meta.glob<string>(
  '../assets/photos/*.{png,jpg,jpeg,webp,PNG,JPG,JPEG,WEBP}',
  {
    eager: true,
    import: 'default',
  },
);

function getStaticPhotos(): PhotoItem[] {
  const entries = Object.entries(staticPhotoModules).sort(([a], [b]) => a.localeCompare(b));
  return entries.map(([filePath, url], index) => {
    const fileName = filePath.split('/').pop() ?? `照片 ${index + 1}`;
    const title = fileName.replace(/\.[^.]+$/, '');
    return {
      id: `static-${index}-${title}`,
      title,
      subtitle: '精选照片',
      src: url,
      sourceType: 'static',
      aspectRatio: 4 / 3,
      createdAt: index,
    };
  });
}

/**
 * 三层照片加载策略：
 * 1. IndexedDB 用户本地导入照片
 * 2. 项目静态目录 src/assets/photos/* 预置照片
 * 3. 内置离线生成的 16 张冬日拍立得示例照片
 */
export async function loadPhotoCollection(): Promise<LoadedPhotoCollection> {
  const userPhotos = await listUserPhotos();
  const staticPhotos = getStaticPhotos();

  if (userPhotos.length > 0) {
    return {
      photos: userPhotos,
      activeSource: 'user',
      userCount: userPhotos.length,
      staticCount: staticPhotos.length,
    };
  }

  if (staticPhotos.length > 0) {
    return {
      photos: staticPhotos,
      activeSource: 'static',
      userCount: 0,
      staticCount: staticPhotos.length,
    };
  }

  return {
    photos: getDefaultPhotos(),
    activeSource: 'default',
    userCount: 0,
    staticCount: 0,
  };
}
