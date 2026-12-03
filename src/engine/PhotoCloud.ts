import * as THREE from 'three';
import { computePhotoScatterSlots, computePhotoTreeSlots } from '@/core/layout';
import type { PhotoItem, PhotoSlot, SceneMode } from '@/types/scene';

interface PhotoCardEntry {
  item: PhotoItem;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  frameMaterial: THREE.MeshStandardMaterial;
  frontMaterial: THREE.MeshBasicMaterial;
  backMaterial: THREE.MeshStandardMaterial;
  frontTexture: THREE.CanvasTexture;
  treeSlot: PhotoSlot;
  scatterSlot: PhotoSlot;
  currentPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  currentQuat: THREE.Quaternion;
  targetQuat: THREE.Quaternion;
  currentScale: number;
  burstDir: THREE.Vector3;
  burstOffset: number;
}

const CARD_BASE_HEIGHT = 1.02;

function createBackTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 256, 320);
    grad.addColorStop(0, '#1f293d');
    grad.addColorStop(1, '#111827');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 320);

    ctx.strokeStyle = 'rgba(244, 208, 128, 0.35)';
    ctx.lineWidth = 4;
    ctx.strokeRect(16, 16, 224, 288);

    // 背面简约星芒暗纹
    ctx.strokeStyle = 'rgba(244, 208, 128, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(128, 118);
    ctx.lineTo(128, 202);
    ctx.moveTo(86, 160);
    ctx.lineTo(170, 160);
    ctx.stroke();

    ctx.fillStyle = 'rgba(244, 208, 128, 0.55)';
    ctx.font = '600 16px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MERRY CHRISTMAS', 128, 250);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawPolaroidSurface(
  canvas: HTMLCanvasElement,
  item: PhotoItem,
  image: HTMLImageElement | null,
): void {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // 暖白色相纸底
  ctx.fillStyle = '#faf6ef';
  ctx.fillRect(0, 0, w, h);

  // 细微相纸外框纹理
  ctx.strokeStyle = 'rgba(180, 160, 130, 0.28)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, w - 4, h - 4);

  const padX = Math.round(w * 0.068);
  const padTop = Math.round(w * 0.072);
  const footerH = Math.round(h * 0.19);
  const photoW = w - padX * 2;
  const photoH = h - padTop - footerH;

  // 照片区域底色
  ctx.fillStyle = '#151c2e';
  ctx.fillRect(padX, padTop, photoW, photoH);

  if (image && image.naturalWidth > 0 && image.naturalHeight > 0) {
    // 居中 cover 裁剪，保证画面饱满无变形
    const imgRatio = image.naturalWidth / image.naturalHeight;
    const boxRatio = photoW / photoH;
    let sx = 0;
    let sy = 0;
    let sw = image.naturalWidth;
    let sh = image.naturalHeight;
    if (imgRatio > boxRatio) {
      sw = image.naturalHeight * boxRatio;
      sx = (image.naturalWidth - sw) * 0.5;
    } else {
      sh = image.naturalWidth / boxRatio;
      sy = (image.naturalHeight - sh) * 0.5;
    }
    ctx.drawImage(image, sx, sy, sw, sh, padX, padTop, photoW, photoH);
  } else {
    const placeholder = ctx.createLinearGradient(padX, padTop, padX + photoW, padTop + photoH);
    placeholder.addColorStop(0, '#132743');
    placeholder.addColorStop(1, '#26466d');
    ctx.fillStyle = placeholder;
    ctx.fillRect(padX, padTop, photoW, photoH);
  }

  // 照片内阴影边框
  ctx.strokeStyle = 'rgba(20, 20, 28, 0.16)';
  ctx.lineWidth = 2;
  ctx.strokeRect(padX, padTop, photoW, photoH);

  // 顶部金色小挂钉装饰
  ctx.fillStyle = '#d4a64a';
  ctx.beginPath();
  ctx.arc(w / 2, padTop * 0.45, 7, 0, Math.PI * 2);
  ctx.fill();

  // 底部拍立得文字区
  const titleY = padTop + photoH + footerH * 0.48;
  ctx.fillStyle = '#2b2520';
  ctx.font = '600 28px "PingFang SC", "Hiragino Sans GB", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const titleText = item.title.length > 14 ? `${item.title.slice(0, 13)}...` : item.title;
  ctx.fillText(titleText, w / 2, titleY);

  if (item.subtitle) {
    ctx.fillStyle = '#8b7b6a';
    ctx.font = '400 18px system-ui, -apple-system, sans-serif';
    ctx.fillText(item.subtitle, w / 2, titleY + 32);
  }
}

export class PhotoCloud {
  readonly group = new THREE.Group();

  private entries: PhotoCardEntry[] = [];
  private sharedBackTexture: THREE.CanvasTexture;
  private hoveredPhotoId: string | null = null;
  private inspectingPhotoId: string | null = null;

  private readonly tmpVec = new THREE.Vector3();
  private readonly tmpForward = new THREE.Vector3();
  private readonly tmpEuler = new THREE.Euler();
  private readonly tmpMatrix = new THREE.Matrix4();
  private readonly raycaster = new THREE.Raycaster();

  constructor() {
    this.sharedBackTexture = createBackTexture();
  }

  setPhotos(photos: PhotoItem[]): void {
    this.clearEntries();

    const treeSlots = computePhotoTreeSlots(photos.length);
    const scatterSlots = computePhotoScatterSlots(photos.length);

    photos.forEach((item, index) => {
      const clampedRatio = Math.max(0.68, Math.min(1.45, item.aspectRatio || 1));
      const cardH = CARD_BASE_HEIGHT;
      const cardW = Math.max(0.72, Math.min(1.18, cardH * 0.78 * clampedRatio));

      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = Math.round(512 * (cardH / cardW));
      drawPolaroidSurface(canvas, item, null);

      const frontTexture = new THREE.CanvasTexture(canvas);
      frontTexture.colorSpace = THREE.SRGBColorSpace;
      frontTexture.anisotropy = 4;

      // 异步加载真实图片并刷新纹理
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        drawPolaroidSurface(canvas, item, img);
        frontTexture.needsUpdate = true;
      };
      img.src = item.src;

      const cardGroup = new THREE.Group();
      const bodyGeo = new THREE.BoxGeometry(cardW, cardH, 0.032);
      const frameMaterial = new THREE.MeshStandardMaterial({
        color: 0xf6efe4,
        roughness: 0.65,
        metalness: 0.08,
      });
      const bodyMesh = new THREE.Mesh(bodyGeo, frameMaterial);

      const faceGeo = new THREE.PlaneGeometry(cardW * 0.985, cardH * 0.985);
      const frontMaterial = new THREE.MeshBasicMaterial({
        map: frontTexture,
        toneMapped: false,
      });
      const frontMesh = new THREE.Mesh(faceGeo, frontMaterial);
      frontMesh.position.z = 0.0175;
      frontMesh.userData.photoId = item.id;

      const backMaterial = new THREE.MeshStandardMaterial({
        map: this.sharedBackTexture,
        roughness: 0.55,
        metalness: 0.25,
      });
      const backMesh = new THREE.Mesh(faceGeo, backMaterial);
      backMesh.position.z = -0.0175;
      backMesh.rotation.y = Math.PI;
      backMesh.userData.photoId = item.id;

      bodyMesh.userData.photoId = item.id;
      cardGroup.add(bodyMesh, frontMesh, backMesh);

      const treeSlot = treeSlots[index];
      const scatterSlot = scatterSlots[index];

      const initialPos = new THREE.Vector3(
        treeSlot.position.x,
        treeSlot.position.y,
        treeSlot.position.z,
      );
      const initialQuat = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(treeSlot.rotation.x, treeSlot.rotation.y, treeSlot.rotation.z),
      );
      cardGroup.position.copy(initialPos);
      cardGroup.quaternion.copy(initialQuat);

      const burstDir = new THREE.Vector3(
        scatterSlot.position.x,
        scatterSlot.position.y * 0.45,
        scatterSlot.position.z,
      ).normalize();

      this.group.add(cardGroup);
      this.entries.push({
        item,
        group: cardGroup,
        hitMesh: bodyMesh,
        frameMaterial,
        frontMaterial,
        backMaterial,
        frontTexture,
        treeSlot,
        scatterSlot,
        currentPos: initialPos.clone(),
        targetPos: initialPos.clone(),
        currentQuat: initialQuat.clone(),
        targetQuat: initialQuat.clone(),
        currentScale: 1,
        burstDir,
        burstOffset: 0,
      });
    });

    if (this.inspectingPhotoId && !photos.some((p) => p.id === this.inspectingPhotoId)) {
      this.inspectingPhotoId = null;
    }
  }

  triggerBurst(impulse: number): void {
    const clamped = Math.min(2.2, impulse);
    for (const entry of this.entries) {
      entry.burstOffset = Math.max(entry.burstOffset, clamped * (0.9 + Math.random() * 0.45));
    }
  }

  setHoveredPhoto(photoId: string | null): void {
    this.hoveredPhotoId = photoId;
  }

  setInspectingPhoto(photoId: string | null): void {
    this.inspectingPhotoId = photoId;
  }

  getInspectingPhotoId(): string | null {
    return this.inspectingPhotoId;
  }

  pickPhotoByNdc(
    ndc: { x: number; y: number },
    camera: THREE.Camera,
    allowNearestFallback: boolean,
  ): string | null {
    if (this.entries.length === 0) return null;

    this.raycaster.setFromCamera(new THREE.Vector2(ndc.x, ndc.y), camera);
    const meshes = this.entries.map((e) => e.hitMesh);
    const hits = this.raycaster.intersectObjects(meshes, false);
    if (hits.length > 0) {
      const id = hits[0].object.userData.photoId;
      if (typeof id === 'string') return id;
    }

    if (!allowNearestFallback) return null;

    // 手势捏合智能吸附：选取屏幕坐标最接近准星且位于相机前方的照片
    let bestId: string | null = null;
    let bestScore = Infinity;

    for (const entry of this.entries) {
      entry.group.getWorldPosition(this.tmpVec);
      const projected = this.tmpVec.clone().project(camera);
      if (projected.z < -1 || projected.z > 1) continue;

      const screenDist = Math.hypot(projected.x - ndc.x, projected.y - ndc.y);
      // 偏向距离相机更近的卡片
      const depthBias = projected.z * 0.12;
      const score = screenDist + depthBias;
      if (screenDist < 0.72 && score < bestScore) {
        bestScore = score;
        bestId = entry.item.id;
      }
    }

    return bestId;
  }

  update(
    elapsedSec: number,
    dtSec: number,
    mode: SceneMode,
    camera: THREE.Camera,
  ): void {
    const isScattered = mode === 'scattered';
    const hasInspect = this.inspectingPhotoId !== null;

    // 预先计算镜头正前方特写锚点（转换到 group 局部坐标系）
    camera.getWorldDirection(this.tmpForward);
    const inspectWorldPos = camera.position.clone().addScaledVector(this.tmpForward, 3.15);
    const invGroupMatrix = this.tmpMatrix.copy(this.group.matrixWorld).invert();
    const inspectLocalPos = inspectWorldPos.clone().applyMatrix4(invGroupMatrix);
    const groupWorldQuat = new THREE.Quaternion();
    this.group.getWorldQuaternion(groupWorldQuat);
    const inspectLocalQuat = groupWorldQuat.clone().invert().multiply(camera.quaternion);

    const posLerp = Math.min(1, dtSec * 4.4);
    const rotLerp = Math.min(1, dtSec * 5.2);
    const scaleLerp = Math.min(1, dtSec * 6.5);

    for (const entry of this.entries) {
      const isInspected = entry.item.id === this.inspectingPhotoId;
      const isHovered = entry.item.id === this.hoveredPhotoId;

      entry.burstOffset *= Math.exp(-dtSec * 2.3);

      if (isInspected) {
        entry.targetPos.copy(inspectLocalPos);
        entry.targetQuat.copy(inspectLocalQuat);
      } else {
        const slot = isScattered ? entry.scatterSlot : entry.treeSlot;
        const bob =
          Math.sin(elapsedSec * slot.floatSpeed + slot.floatPhase) * slot.floatAmplitude;
        const driftX = isScattered
          ? Math.cos(elapsedSec * 0.45 + slot.floatPhase) * 0.16
          : 0;
        const driftZ = isScattered
          ? Math.sin(elapsedSec * 0.38 + slot.floatPhase) * 0.16
          : 0;

        entry.targetPos.set(
          slot.position.x + driftX + entry.burstDir.x * entry.burstOffset,
          slot.position.y + bob + entry.burstDir.y * entry.burstOffset,
          slot.position.z + driftZ + entry.burstDir.z * entry.burstOffset,
        );

        // 特写状态下其他相片轻微后退，增强视觉层级
        if (hasInspect) {
          entry.targetPos.multiplyScalar(1.08);
        }

        const swayZ = Math.sin(elapsedSec * 1.15 + slot.floatPhase) * (isScattered ? 0.08 : 0.035);
        const yawDrift = isScattered
          ? Math.sin(elapsedSec * 0.4 + slot.floatPhase) * 0.25
          : 0;
        this.tmpEuler.set(slot.rotation.x, slot.rotation.y + yawDrift, slot.rotation.z + swayZ);
        entry.targetQuat.setFromEuler(this.tmpEuler);
      }

      entry.currentPos.lerp(entry.targetPos, isInspected ? Math.min(1, dtSec * 8.2) : posLerp);
      entry.currentQuat.slerp(entry.targetQuat, isInspected ? Math.min(1, dtSec * 9.0) : rotLerp);

      const targetScale = isInspected
        ? 1.52
        : isHovered
          ? 1.16
          : isScattered
            ? 1.12
            : 0.94;
      entry.currentScale += (targetScale - entry.currentScale) * scaleLerp;

      entry.group.position.copy(entry.currentPos);
      entry.group.quaternion.copy(entry.currentQuat);
      entry.group.scale.setScalar(entry.currentScale);

      // 非焦点照片在特写时略微压暗，聚焦主体
      const targetTint = hasInspect && !isInspected ? 0.58 : 1.0;
      entry.frontMaterial.color.setRGB(targetTint, targetTint, targetTint);
      entry.frameMaterial.emissive.setHex(isInspected ? 0x3b2f1c : isHovered ? 0x262016 : 0x000000);
    }
  }

  private clearEntries(): void {
    for (const entry of this.entries) {
      this.group.remove(entry.group);
      entry.group.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.geometry.dispose();
        }
      });
      entry.frontTexture.dispose();
      entry.frameMaterial.dispose();
      entry.frontMaterial.dispose();
      entry.backMaterial.dispose();
    }
    this.entries = [];
  }

  dispose(): void {
    this.clearEntries();
    this.sharedBackTexture.dispose();
  }
}
