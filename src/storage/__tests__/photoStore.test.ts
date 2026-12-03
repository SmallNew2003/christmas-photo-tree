import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearUserPhotos,
  deleteUserPhoto,
  listUserPhotos,
  putUserPhoto,
  updateUserPhotoTitle,
} from '@/storage/photoStore';
import type { PhotoItem } from '@/types/scene';

function makePhoto(id: string, title: string, createdAt: number): PhotoItem {
  return {
    id,
    title,
    subtitle: '2026-12-25',
    src: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
    sourceType: 'user',
    aspectRatio: 4 / 3,
    createdAt,
  };
}

describe('IndexedDB 照片存储 (photoStore.ts)', () => {
  beforeEach(async () => {
    await clearUserPhotos();
  });

  it('支持新增、按时间排序读取、修改标题、单条删除与清空', async () => {
    await putUserPhoto(makePhoto('p2', '第二张', 2000));
    await putUserPhoto(makePhoto('p1', '第一张', 1000));

    const list1 = await listUserPhotos();
    expect(list1.map((p) => p.id)).toEqual(['p1', 'p2']);

    const updated = await updateUserPhotoTitle('p1', '冬日合影');
    expect(updated?.title).toBe('冬日合影');

    const list2 = await listUserPhotos();
    expect(list2[0].title).toBe('冬日合影');

    await deleteUserPhoto('p1');
    const list3 = await listUserPhotos();
    expect(list3.map((p) => p.id)).toEqual(['p2']);

    await clearUserPhotos();
    expect(await listUserPhotos()).toEqual([]);
  });
});
