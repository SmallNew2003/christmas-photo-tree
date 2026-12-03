import * as THREE from 'three';
import { createSeededRandom, getTreeRadiusAtHeight, TREE_METRICS } from '@/core/layout';

interface AnimatedDecorItem {
  object: THREE.Object3D;
  treePos: THREE.Vector3;
  scatterPos: THREE.Vector3;
  treeRot: THREE.Euler;
  scatterRot: THREE.Euler;
  phase: number;
}

interface BeadSlot {
  treePos: THREE.Vector3;
  scatterPos: THREE.Vector3;
  phase: number;
}

function createCandyCaneTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#fbf8f2';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#d62839';
    ctx.lineWidth = 24;
    for (let i = -128; i < 256; i += 48) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 128, 128);
      ctx.stroke();
    }
    // 细金边点缀
    ctx.strokeStyle = '#e8c468';
    ctx.lineWidth = 3;
    for (let i = -114; i < 256; i += 48) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 128, 128);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCandyCaneGeometry(): THREE.TubeGeometry {
  const points: THREE.Vector3[] = [
    new THREE.Vector3(0, -0.26, 0),
    new THREE.Vector3(0, 0.08, 0),
    new THREE.Vector3(0.015, 0.16, 0),
    new THREE.Vector3(0.065, 0.21, 0),
    new THREE.Vector3(0.13, 0.2, 0),
    new THREE.Vector3(0.165, 0.145, 0),
    new THREE.Vector3(0.165, 0.095, 0),
  ];
  const curve = new THREE.CatmullRomCurve3(points);
  return new THREE.TubeGeometry(curve, 24, 0.026, 10, false);
}

function createGiftBoxGroup(
  width: number,
  height: number,
  depth: number,
  boxColor: number,
  ribbonColor: number,
  disposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[] },
): THREE.Group {
  const g = new THREE.Group();

  const boxGeo = new THREE.BoxGeometry(width, height, depth);
  const boxMat = new THREE.MeshStandardMaterial({
    color: boxColor,
    roughness: 0.42,
    metalness: 0.14,
  });
  const boxMesh = new THREE.Mesh(boxGeo, boxMat);
  boxMesh.position.y = height * 0.5;
  g.add(boxMesh);

  // 盒盖微凸边沿，增强精致礼盒轮廓感
  const lidH = Math.min(0.1, height * 0.22);
  const lidGeo = new THREE.BoxGeometry(width + 0.032, lidH, depth + 0.032);
  const lidMesh = new THREE.Mesh(lidGeo, boxMat);
  lidMesh.position.y = height - lidH * 0.45;
  g.add(lidMesh);

  // 十字金属质感丝带
  const ribbonMat = new THREE.MeshStandardMaterial({
    color: ribbonColor,
    roughness: 0.25,
    metalness: 0.65,
    emissive: ribbonColor,
    emissiveIntensity: 0.14,
  });
  const ribbonW = Math.min(width, depth) * 0.18;
  const ribbonAGeo = new THREE.BoxGeometry(ribbonW, height + 0.025, depth + 0.044);
  const ribbonBGeo = new THREE.BoxGeometry(width + 0.044, height + 0.025, ribbonW);
  const ribbonA = new THREE.Mesh(ribbonAGeo, ribbonMat);
  ribbonA.position.y = height * 0.5 + 0.005;
  const ribbonB = new THREE.Mesh(ribbonBGeo, ribbonMat);
  ribbonB.position.y = height * 0.5 + 0.005;
  g.add(ribbonA, ribbonB);

  // 顶部立体蝴蝶结（双环 + 结扣）
  const loopGeo = new THREE.TorusGeometry(ribbonW * 0.72, ribbonW * 0.22, 8, 16);
  const loopL = new THREE.Mesh(loopGeo, ribbonMat);
  loopL.position.set(-ribbonW * 0.65, height + ribbonW * 0.42, 0);
  loopL.rotation.set(0.2, 0.35, 0.55);
  const loopR = new THREE.Mesh(loopGeo, ribbonMat);
  loopR.position.set(ribbonW * 0.65, height + ribbonW * 0.42, 0);
  loopR.rotation.set(-0.2, -0.35, -0.55);
  const knotGeo = new THREE.SphereGeometry(ribbonW * 0.36, 10, 8);
  const knot = new THREE.Mesh(knotGeo, ribbonMat);
  knot.position.set(0, height + ribbonW * 0.28, 0);
  g.add(loopL, loopR, knot);

  disposables.geometries.push(boxGeo, lidGeo, ribbonAGeo, ribbonBGeo, loopGeo, knotGeo);
  disposables.materials.push(boxMat, ribbonMat);
  return g;
}

/**
 * 圣诞实体装饰系统：树干、树底立体蝴蝶结礼盒群、金色垂坠珠链花环、红白拐杖糖与挂星吊饰
 */
export class ChristmasDecor {
  readonly group = new THREE.Group();

  private readonly items: AnimatedDecorItem[] = [];
  private readonly trunkMesh: THREE.Mesh;
  private readonly trunkMaterial: THREE.MeshStandardMaterial;

  private readonly beadSlots: BeadSlot[] = [];
  private readonly beadMesh: THREE.InstancedMesh;
  private readonly dummyObj = new THREE.Object3D();

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];

  constructor() {
    const rand = createSeededRandom(20261225);

    // 1. 雪松树干底座
    const trunkGeo = new THREE.CylinderGeometry(0.28, 0.42, 1.35, 16);
    this.trunkMaterial = new THREE.MeshStandardMaterial({
      color: 0x3b2416,
      roughness: 0.88,
      metalness: 0.04,
      transparent: true,
      opacity: 1,
    });
    this.trunkMesh = new THREE.Mesh(trunkGeo, this.trunkMaterial);
    this.trunkMesh.position.set(0, TREE_METRICS.bottomY + 0.45, 0);
    this.geometries.push(trunkGeo);
    this.materials.push(this.trunkMaterial);
    this.group.add(this.trunkMesh);

    // 2. 树底 12 个错落有致的圣诞蝴蝶结礼盒
    const giftSpecs: Array<{
      angle: number;
      radius: number;
      w: number;
      h: number;
      d: number;
      box: number;
      ribbon: number;
      yaw: number;
      yOffset?: number;
    }> = [
      { angle: 0.22, radius: 2.05, w: 0.72, h: 0.56, d: 0.64, box: 0xa61c2b, ribbon: 0xe6c36a, yaw: 0.35 },
      { angle: 0.72, radius: 2.38, w: 0.56, h: 0.44, d: 0.56, box: 0x164a38, ribbon: 0xf2d388, yaw: -0.4 },
      { angle: 1.24, radius: 1.92, w: 0.82, h: 0.62, d: 0.68, box: 0x1b2d52, ribbon: 0xe8c97a, yaw: 0.8 },
      { angle: 1.82, radius: 2.42, w: 0.58, h: 0.68, d: 0.54, box: 0xc99c4c, ribbon: 0x9e1b2a, yaw: -0.2 },
      { angle: 2.35, radius: 2.05, w: 0.76, h: 0.48, d: 0.66, box: 0xeae2d2, ribbon: 0xb82232, yaw: 0.52 },
      { angle: 2.88, radius: 2.34, w: 0.62, h: 0.52, d: 0.62, box: 0x8f1a2c, ribbon: 0xf3d78f, yaw: -0.65 },
      { angle: 3.45, radius: 1.96, w: 0.84, h: 0.58, d: 0.72, box: 0x184e3d, ribbon: 0xe8c670, yaw: 0.28 },
      { angle: 4.02, radius: 2.45, w: 0.54, h: 0.46, d: 0.54, box: 0x20355e, ribbon: 0xf2d896, yaw: 1.1 },
      { angle: 4.58, radius: 2.04, w: 0.74, h: 0.64, d: 0.62, box: 0xb32030, ribbon: 0xefe6d4, yaw: -0.35 },
      { angle: 5.15, radius: 2.32, w: 0.66, h: 0.48, d: 0.58, box: 0xd4ad62, ribbon: 0x164a38, yaw: 0.62 },
      { angle: 5.72, radius: 1.95, w: 0.68, h: 0.54, d: 0.68, box: 0xe6dfd0, ribbon: 0xa61c2b, yaw: -0.5 },
      // 叠放在大红礼盒上的小礼盒，增加生动层次
      { angle: 0.22, radius: 2.05, w: 0.38, h: 0.32, d: 0.38, box: 0x194f3d, ribbon: 0xf2d488, yaw: 0.9, yOffset: 0.57 },
    ];

    const floorY = TREE_METRICS.bottomY - 0.14;
    for (let i = 0; i < giftSpecs.length; i++) {
      const s = giftSpecs[i];
      const boxGroup = createGiftBoxGroup(s.w, s.h, s.d, s.box, s.ribbon, {
        geometries: this.geometries,
        materials: this.materials,
      });

      const tx = Math.cos(s.angle) * s.radius;
      const tz = Math.sin(s.angle) * s.radius;
      const ty = floorY + (s.yOffset ?? 0);

      const sRadius = 6.2 + rand() * 3.4;
      const sAngle = s.angle + (rand() - 0.5) * 0.4;
      const sx = Math.cos(sAngle) * sRadius;
      const sz = Math.sin(sAngle) * sRadius;
      const sy = floorY + 0.35 + rand() * 2.2;

      boxGroup.position.set(tx, ty, tz);
      boxGroup.rotation.set(0, s.yaw, 0);
      this.group.add(boxGroup);

      this.items.push({
        object: boxGroup,
        treePos: new THREE.Vector3(tx, ty, tz),
        scatterPos: new THREE.Vector3(sx, sy, sz),
        treeRot: new THREE.Euler(0, s.yaw, 0),
        scatterRot: new THREE.Euler((rand() - 0.5) * 0.65, s.yaw + 1.2, (rand() - 0.5) * 0.65),
        phase: rand() * Math.PI * 2,
      });
    }

    // 3. 10 根挂于树冠外缘的红白条纹 3D 拐杖糖
    const caneGeo = createCandyCaneGeometry();
    const caneTex = createCandyCaneTexture();
    const caneMat = new THREE.MeshStandardMaterial({
      map: caneTex,
      roughness: 0.24,
      metalness: 0.1,
    });
    this.geometries.push(caneGeo);
    this.materials.push(caneMat);
    this.textures.push(caneTex);

    const caneCount = 10;
    for (let i = 0; i < caneCount; i++) {
      const mesh = new THREE.Mesh(caneGeo, caneMat);
      const hNorm = 0.16 + (i / caneCount) * 0.64;
      const angle = i * 2.35 + 1.1;
      const r = getTreeRadiusAtHeight(hNorm) + 0.08;
      const tx = Math.cos(angle) * r;
      const tz = Math.sin(angle) * r;
      const ty = TREE_METRICS.bottomY + hNorm * TREE_METRICS.height;

      const rotY = Math.atan2(tx, tz) + 0.45;
      const rotZ = (i % 2 === 0 ? 1 : -1) * 0.24;

      const sR = 5.5 + rand() * 4.8;
      const sAng = angle + (rand() - 0.5) * 0.8;
      const sx = Math.cos(sAng) * sR;
      const sy = (rand() - 0.45) * 5.2;
      const sz = Math.sin(sAng) * sR;

      mesh.position.set(tx, ty, tz);
      mesh.rotation.set(0.12, rotY, rotZ);
      this.group.add(mesh);

      this.items.push({
        object: mesh,
        treePos: new THREE.Vector3(tx, ty, tz),
        scatterPos: new THREE.Vector3(sx, sy, sz),
        treeRot: new THREE.Euler(0.12, rotY, rotZ),
        scatterRot: new THREE.Euler(rand() * 1.4, rotY + 1.6, rotZ + 0.9),
        phase: rand() * Math.PI * 2,
      });
    }

    // 4. 14 枚金属金色立体小挂星吊饰
    const miniStarGeo = new THREE.OctahedronGeometry(0.11, 0);
    miniStarGeo.scale(1.0, 1.35, 0.36);
    const miniStarMat = new THREE.MeshStandardMaterial({
      color: 0xf7d884,
      emissive: 0xd99b26,
      emissiveIntensity: 0.65,
      roughness: 0.18,
      metalness: 0.85,
    });
    this.geometries.push(miniStarGeo);
    this.materials.push(miniStarMat);

    const starCount = 14;
    for (let i = 0; i < starCount; i++) {
      const star = new THREE.Mesh(miniStarGeo, miniStarMat);
      const hNorm = 0.12 + (i / starCount) * 0.74;
      const angle = i * 2.75 + 0.3;
      const r = getTreeRadiusAtHeight(hNorm) + 0.12;
      const tx = Math.cos(angle) * r;
      const tz = Math.sin(angle) * r;
      const ty = TREE_METRICS.bottomY + hNorm * TREE_METRICS.height;

      const rotY = Math.atan2(tx, tz);
      const sR = 5.2 + rand() * 5.6;
      const sAng = angle + (rand() - 0.5) * 0.9;
      const sx = Math.cos(sAng) * sR;
      const sy = (rand() - 0.45) * 5.8;
      const sz = Math.sin(sAng) * sR;

      star.position.set(tx, ty, tz);
      star.rotation.set(0, rotY, 0);
      this.group.add(star);

      this.items.push({
        object: star,
        treePos: new THREE.Vector3(tx, ty, tz),
        scatterPos: new THREE.Vector3(sx, sy, sz),
        treeRot: new THREE.Euler(0, rotY, 0),
        scatterRot: new THREE.Euler(rand() * 1.6, rotY + 2.0, rand() * 1.2),
        phase: rand() * Math.PI * 2,
      });
    }

    // 5. 精致金色波浪垂坠珠链花环（InstancedMesh，260 颗抛光金属小金珠，锐利不糊）
    const totalBeads = 260;
    const turns = 4.5;
    for (let i = 0; i < totalBeads; i++) {
      const u = i / (totalBeads - 1);
      const hNorm = 0.08 + u * 0.82;
      const angle = u * Math.PI * 2 * turns;
      // 柔和的垂坠波浪弧度（悬链线感）
      const swagDip = Math.abs(Math.sin(angle * 3.0)) * 0.16 * (1 - hNorm * 0.45);
      const r = getTreeRadiusAtHeight(hNorm) + 0.07;
      const tx = Math.cos(angle) * r;
      const tz = Math.sin(angle) * r;
      const ty = TREE_METRICS.bottomY + hNorm * TREE_METRICS.height - swagDip;

      const sR = 4.8 + rand() * 7.2;
      const sAng = angle + (rand() - 0.5) * 1.2;
      const sx = Math.cos(sAng) * sR;
      const sy = (rand() - 0.45) * 6.2;
      const sz = Math.sin(sAng) * sR;

      this.beadSlots.push({
        treePos: new THREE.Vector3(tx, ty, tz),
        scatterPos: new THREE.Vector3(sx, sy, sz),
        phase: rand() * Math.PI * 2,
      });
    }

    const beadGeo = new THREE.SphereGeometry(0.036, 10, 8);
    const beadMat = new THREE.MeshStandardMaterial({
      color: 0xf4cf76,
      emissive: 0xc28b2c,
      emissiveIntensity: 0.48,
      roughness: 0.2,
      metalness: 0.88,
    });
    this.geometries.push(beadGeo);
    this.materials.push(beadMat);

    this.beadMesh = new THREE.InstancedMesh(beadGeo, beadMat, this.beadSlots.length);
    this.beadMesh.frustumCulled = false;
    this.group.add(this.beadMesh);
  }

  update(elapsedSec: number, morphValue: number, burstValue: number): void {
    const m = morphValue * morphValue * (3 - 2 * morphValue);
    const swirl = Math.sin(m * Math.PI) * 1.4;

    // 树干在挥散时平滑隐去
    this.trunkMaterial.opacity = Math.max(0, 1 - m * 2.2);
    this.trunkMesh.visible = this.trunkMaterial.opacity > 0.01;

    // 更新礼盒、拐杖糖与挂星吊饰
    for (const item of this.items) {
      let x = item.treePos.x + (item.scatterPos.x - item.treePos.x) * m;
      let y = item.treePos.y + (item.scatterPos.y - item.treePos.y) * m;
      let z = item.treePos.z + (item.scatterPos.z - item.treePos.z) * m;

      if (swirl > 0.001) {
        const cs = Math.cos(swirl * 0.65);
        const sn = Math.sin(swirl * 0.65);
        const rx = x * cs - z * sn;
        const rz = x * sn + z * cs;
        x = rx;
        z = rz;
      }

      if (burstValue > 0.005) {
        const len = Math.max(0.01, Math.hypot(item.scatterPos.x, item.scatterPos.z));
        x += (item.scatterPos.x / len) * burstValue * 0.55;
        z += (item.scatterPos.z / len) * burstValue * 0.55;
      }

      const floatBob = Math.sin(elapsedSec * 1.15 + item.phase) * (0.14 * m);
      item.object.position.set(x, y + floatBob, z);

      item.object.rotation.set(
        item.treeRot.x + (item.scatterRot.x - item.treeRot.x) * m,
        item.treeRot.y + (item.scatterRot.y - item.treeRot.y) * m + Math.sin(elapsedSec * 0.6 + item.phase) * 0.05,
        item.treeRot.z + (item.scatterRot.z - item.treeRot.z) * m,
      );
    }

    // 更新 260 颗金色珠链花环
    for (let i = 0; i < this.beadSlots.length; i++) {
      const slot = this.beadSlots[i];
      let x = slot.treePos.x + (slot.scatterPos.x - slot.treePos.x) * m;
      let y = slot.treePos.y + (slot.scatterPos.y - slot.treePos.y) * m;
      let z = slot.treePos.z + (slot.scatterPos.z - slot.treePos.z) * m;

      if (swirl > 0.001) {
        const cs = Math.cos(swirl);
        const sn = Math.sin(swirl);
        const rx = x * cs - z * sn;
        const rz = x * sn + z * cs;
        x = rx;
        z = rz;
      }

      y += Math.sin(elapsedSec * 1.3 + slot.phase) * (0.01 + 0.15 * m);
      this.dummyObj.position.set(x, y, z);
      this.dummyObj.scale.setScalar(1 - 0.15 * m);
      this.dummyObj.updateMatrix();
      this.beadMesh.setMatrixAt(i, this.dummyObj.matrix);
    }
    this.beadMesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    for (const geo of this.geometries) geo.dispose();
    for (const mat of this.materials) mat.dispose();
    for (const tex of this.textures) tex.dispose();
  }
}
