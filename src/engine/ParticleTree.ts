import * as THREE from 'three';
import {
  type BaubleSlot,
  generateBaubleSlots,
  generateTreeParticles,
  getTreeRadiusAtHeight,
  TREE_METRICS,
} from '@/core/layout';

const CORE_VERTEX = /* glsl */ `
  varying vec3 vNormalDir;
  varying vec3 vViewDir;
  varying float vHeightNorm;

  void main() {
    vHeightNorm = uv.y;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vNormalDir = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const CORE_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uMorph;
  varying vec3 vNormalDir;
  varying vec3 vViewDir;
  varying float vHeightNorm;

  void main() {
    float fade = 1.0 - smoothstep(0.0, 0.48, uMorph);
    if (fade < 0.005) discard;

    // 柔和菲涅尔边缘光，让树冠内部饱满深邃而外缘泛起冷杉柔光
    float ndotv = clamp(abs(dot(normalize(vNormalDir), normalize(vViewDir))), 0.0, 1.0);
    float rim = pow(1.0 - ndotv, 2.2);

    // 配合 8 层松枝的明暗层次带与细腻针叶纹理感（饱满立体而不糊）
    float tierShade = 0.72 + 0.28 * sin(vHeightNorm * 50.265);
    vec3 deepSpruce = vec3(0.012, 0.075, 0.056);
    vec3 richEmerald = vec3(0.032, 0.19, 0.125);
    vec3 warmCrown = vec3(0.2, 0.16, 0.055);

    vec3 col = mix(deepSpruce, richEmerald, vHeightNorm * 0.68 + rim * 0.5) * tierShade;
    // 顶部受星光映照、内部泛起隐约暖意
    col += warmCrown * pow(vHeightNorm, 2.5) * (0.48 + 0.12 * sin(uTime * 1.8));
    col += vec3(0.05, 0.30, 0.21) * rim * 0.58;

    float alpha = mix(0.86, 0.32, rim) * fade * smoothstep(0.0, 0.05, vHeightNorm);
    gl_FragColor = vec4(col, alpha);
  }
`;

const VERTEX_SHADER = /* glsl */ `
  attribute vec3 aScatterPos;
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aPhase;
  attribute float aKind;

  uniform float uTime;
  uniform float uMorph;
  uniform float uBurst;
  uniform float uPixelRatio;

  varying vec3 vColor;
  varying float vTwinkle;
  varying float vKind;

  void main() {
    float m = smoothstep(0.0, 1.0, uMorph);
    vec3 basePos = mix(position, aScatterPos, m);

    // 挥散与聚拢时的华丽螺旋星云漩涡
    float swirlAngle = sin(m * 3.14159265) * (1.85 + 0.35 * sin(aPhase));
    float cs = cos(swirlAngle);
    float sn = sin(swirlAngle);
    vec2 spunXZ = vec2(
      basePos.x * cs - basePos.z * sn,
      basePos.x * sn + basePos.z * cs
    );
    basePos.x = spunXZ.x;
    basePos.z = spunXZ.y;

    // 挥手瞬间的径向爆发冲量
    vec3 radialDir = normalize(aScatterPos + vec3(0.001, 0.25, 0.001));
    basePos += radialDir * uBurst * (0.65 + 0.55 * sin(aPhase + 1.2));

    // 常态轻微呼吸 + 飘散态星云律动
    float floatAmp = mix(0.025, 0.22, m);
    basePos.x += sin(uTime * 0.85 + aPhase) * floatAmp * 0.6;
    basePos.y += cos(uTime * 1.05 + aPhase * 1.3) * floatAmp;
    basePos.z += sin(uTime * 0.72 + aPhase * 0.8) * floatAmp * 0.6;

    vec4 mvPosition = modelViewMatrix * vec4(basePos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float hNorm = clamp((position.y + 3.55) / 7.55, 0.0, 1.0);
    // 金色丝带叠加沿树身流动的跑马灯波纹，彩灯独立呼吸闪烁
    float waveChase = aKind > 0.5 && aKind < 1.5
      ? (0.55 + 0.45 * sin(uTime * 3.2 - hNorm * 16.0 + aPhase))
      : 1.0;
    float twinkleSpeed = aKind > 1.5 ? 3.5 : (aKind > 0.5 ? 2.2 : 1.15);
    float twinkle = (0.64 + 0.36 * sin(uTime * twinkleSpeed + aPhase * 3.2)) * waveChase;

    float sizeScale = mix(1.0, 1.45, m);
    float kindSizeBoost = aKind > 1.5 ? 1.32 : (aKind > 0.5 ? 0.96 : 0.68);
    float pointSize = aSize * kindSizeBoost * sizeScale * (0.86 + 0.24 * twinkle) * uPixelRatio * (14.5 / max(2.2, -mvPosition.z));
    gl_PointSize = clamp(pointSize, 1.3, 14.5);

    vColor = aColor;
    vTwinkle = twinkle;
    vKind = aKind;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vTwinkle;
  varying float vKind;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    // 锐利精致的星芒核心 + 克制微晕，彻底消除大光斑发糊感
    float core = exp(-d * d * 52.0);
    float tightHalo = exp(-d * d * 14.0) * 0.30;

    // 彩灯附带细腻十字星芒闪光
    float crossRay = 0.0;
    if (vKind > 1.5) {
      float rayH = exp(-abs(uv.y) * 28.0) * exp(-abs(uv.x) * 7.5);
      float rayV = exp(-abs(uv.x) * 28.0) * exp(-abs(uv.y) * 7.5);
      crossRay = max(rayH, rayV) * 0.42;
    }

    float shape = clamp(core + tightHalo + crossRay, 0.0, 1.0);

    float brightness = vKind > 1.5 ? 1.28 : (vKind > 0.5 ? 0.95 : 0.52);
    float alphaGain = vKind > 1.5 ? 0.92 : (vKind > 0.5 ? 0.72 : 0.42);
    float hotCore = vKind > 1.5 ? 0.34 : (vKind > 0.5 ? 0.16 : 0.02);

    vec3 finalColor = vColor * brightness * (0.82 + 0.32 * vTwinkle) + vec3(core * hotCore);

    gl_FragColor = vec4(finalColor, shape * alphaGain);
  }
`;

function createRadialGlowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(255, 250, 220, 1)');
    grad.addColorStop(0.26, 'rgba(255, 214, 118, 0.78)');
    grad.addColorStop(0.62, 'rgba(255, 178, 72, 0.22)');
    grad.addColorStop(1, 'rgba(255, 178, 72, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * 构造匹配分层松枝轮廓的内部体积树冠几何体（LatheGeometry），让树体丰盈立体
 */
function createVolumetricCoreGeometry(): THREE.LatheGeometry {
  const segments = 32;
  const profile: THREE.Vector2[] = [];
  for (let i = 0; i <= segments; i++) {
    const hNorm = i / segments;
    const r = i === segments ? 0.02 : getTreeRadiusAtHeight(hNorm) * 0.86;
    const y = TREE_METRICS.bottomY + hNorm * TREE_METRICS.height;
    profile.push(new THREE.Vector2(r, y));
  }
  return new THREE.LatheGeometry(profile, 40);
}

export class ParticleTree {
  readonly group = new THREE.Group();

  private readonly coreMesh: THREE.Mesh;
  private readonly coreGeometry: THREE.LatheGeometry;
  private readonly coreMaterial: THREE.ShaderMaterial;

  private readonly points: THREE.Points;
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.ShaderMaterial;

  private readonly baubleSlots: BaubleSlot[];
  private readonly baubleMesh: THREE.InstancedMesh;
  private readonly baubleGeometry: THREE.SphereGeometry;
  private readonly baubleMaterial: THREE.MeshStandardMaterial;
  private readonly dummyObj = new THREE.Object3D();

  private readonly innerWarmLight: THREE.PointLight;
  private readonly starGroup = new THREE.Group();
  private readonly starLight: THREE.PointLight;
  private readonly starGlowTexture: THREE.CanvasTexture;
  private readonly starMaterials: THREE.Material[] = [];
  private readonly starGeometries: THREE.BufferGeometry[] = [];

  private readonly groundRing: THREE.Mesh;
  private readonly groundMaterial: THREE.MeshBasicMaterial;
  private readonly groundGeometry: THREE.RingGeometry;

  private morphValue = 0;
  private burstValue = 0;

  constructor(particleCount = 28000) {
    // 1. 柔和深松绿内部体积树冠（消除树身镂空单薄感）
    this.coreGeometry = createVolumetricCoreGeometry();
    this.coreMaterial = new THREE.ShaderMaterial({
      vertexShader: CORE_VERTEX,
      fragmentShader: CORE_FRAGMENT,
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
      uniforms: {
        uTime: { value: 0 },
        uMorph: { value: 0 },
      },
    });
    this.coreMesh = new THREE.Mesh(this.coreGeometry, this.coreMaterial);
    this.coreMesh.renderOrder = 8;
    this.group.add(this.coreMesh);

    // 2. 28,000 粒丰盈粒子圣诞树（翠绿松针 + 流动四股金带 + 宝石彩灯）
    const buffers = generateTreeParticles(particleCount);

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(buffers.treePositions, 3));
    this.geometry.setAttribute(
      'aScatterPos',
      new THREE.BufferAttribute(buffers.scatterPositions, 3),
    );
    this.geometry.setAttribute('aColor', new THREE.BufferAttribute(buffers.colors, 3));
    this.geometry.setAttribute('aSize', new THREE.BufferAttribute(buffers.sizes, 1));
    this.geometry.setAttribute('aPhase', new THREE.BufferAttribute(buffers.phases, 1));
    this.geometry.setAttribute('aKind', new THREE.BufferAttribute(buffers.kinds, 1));

    this.material = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uMorph: { value: 0 },
        uBurst: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 10;
    this.group.add(this.points);

    // 3. 88 颗 3D 金属质感装饰球（InstancedMesh，随圣诞树一起挥散与聚拢）
    this.baubleSlots = generateBaubleSlots(88);
    this.baubleGeometry = new THREE.SphereGeometry(1, 16, 12);
    this.baubleMaterial = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.2,
      metalness: 0.72,
      emissive: 0x3b2610,
      emissiveIntensity: 0.45,
    });
    this.baubleMesh = new THREE.InstancedMesh(
      this.baubleGeometry,
      this.baubleMaterial,
      this.baubleSlots.length,
    );
    this.baubleMesh.frustumCulled = false;
    const colorTmp = new THREE.Color();
    this.baubleSlots.forEach((slot, idx) => {
      colorTmp.setRGB(slot.color[0], slot.color[1], slot.color[2]);
      this.baubleMesh.setColorAt(idx, colorTmp);
    });
    if (this.baubleMesh.instanceColor) {
      this.baubleMesh.instanceColor.needsUpdate = true;
    }
    this.group.add(this.baubleMesh);

    // 树身内部暖色点光源：照亮立体装饰球与拍立得相框
    this.innerWarmLight = new THREE.PointLight(0xffcb78, 2.8, 12, 1.5);
    this.innerWarmLight.position.set(0, 0.2, 0);
    this.group.add(this.innerWarmLight);

    // 4. 树顶璀璨八芒星装置
    this.starGlowTexture = createRadialGlowTexture();
    const coreGeo = new THREE.OctahedronGeometry(0.36, 0);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xfff0b8,
      emissive: 0xffc857,
      emissiveIntensity: 2.1,
      roughness: 0.15,
      metalness: 0.7,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    this.starGeometries.push(coreGeo);
    this.starMaterials.push(coreMat);

    const spikeGeo = new THREE.OctahedronGeometry(0.24, 0);
    spikeGeo.scale(0.42, 2.35, 0.42);
    const spikeMat = new THREE.MeshBasicMaterial({
      color: 0xfff6d2,
      transparent: true,
      opacity: 0.94,
    });
    const spikeA = new THREE.Mesh(spikeGeo, spikeMat);
    const spikeB = new THREE.Mesh(spikeGeo, spikeMat);
    spikeB.rotation.z = Math.PI / 2;
    const spikeC = new THREE.Mesh(spikeGeo, spikeMat);
    spikeC.rotation.x = Math.PI / 2;
    const spikeD = new THREE.Mesh(spikeGeo, spikeMat);
    spikeD.rotation.z = Math.PI / 4;
    spikeD.scale.setScalar(0.68);
    const spikeE = new THREE.Mesh(spikeGeo, spikeMat);
    spikeE.rotation.z = -Math.PI / 4;
    spikeE.scale.setScalar(0.68);
    for (const sp of [spikeA, spikeB, spikeC, spikeD, spikeE]) {
      sp.renderOrder = 15;
    }
    this.starGeometries.push(spikeGeo);
    this.starMaterials.push(spikeMat);

    const haloMat = new THREE.SpriteMaterial({
      map: this.starGlowTexture,
      color: 0xffe6a6,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const haloSprite = new THREE.Sprite(haloMat);
    haloSprite.scale.set(2.05, 2.05, 1);
    haloSprite.renderOrder = 14;
    this.starMaterials.push(haloMat);

    this.starLight = new THREE.PointLight(0xffd782, 2.8, 16, 1.4);
    this.starGroup.add(
      coreMesh,
      spikeA,
      spikeB,
      spikeC,
      spikeD,
      spikeE,
      haloSprite,
      this.starLight,
    );
    this.starGroup.position.set(0, TREE_METRICS.topY + 0.26, 0);
    this.group.add(this.starGroup);

    // 5. 树底微光星环
    this.groundGeometry = new THREE.RingGeometry(2.95, 3.26, 64);
    this.groundMaterial = new THREE.MeshBasicMaterial({
      color: 0xffdf8c,
      transparent: true,
      opacity: 0.18,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.groundRing = new THREE.Mesh(this.groundGeometry, this.groundMaterial);
    this.groundRing.rotation.x = -Math.PI / 2;
    this.groundRing.position.y = TREE_METRICS.bottomY - 0.12;
    this.groundRing.renderOrder = -50;
    this.group.add(this.groundRing);
  }

  triggerBurst(impulse: number): void {
    this.burstValue = Math.max(this.burstValue, Math.min(2.2, impulse));
  }

  setPixelRatio(ratio: number): void {
    this.material.uniforms.uPixelRatio.value = Math.min(ratio, 2);
  }

  update(elapsedSec: number, dtSec: number, targetMorph: number): void {
    const smoothRate = targetMorph > this.morphValue ? 2.6 : 2.3;
    this.morphValue += (targetMorph - this.morphValue) * Math.min(1, dtSec * smoothRate);
    this.burstValue *= Math.exp(-dtSec * 2.4);

    this.coreMaterial.uniforms.uTime.value = elapsedSec;
    this.coreMaterial.uniforms.uMorph.value = this.morphValue;

    this.material.uniforms.uTime.value = elapsedSec;
    this.material.uniforms.uMorph.value = this.morphValue;
    this.material.uniforms.uBurst.value = this.burstValue;

    // 同步更新 88 颗 3D 装饰球的位置（含挥散螺旋过渡与轻柔悬浮）
    const m = this.morphValue * this.morphValue * (3 - 2 * this.morphValue);
    const swirlBase = Math.sin(m * Math.PI) * 1.65;
    for (let i = 0; i < this.baubleSlots.length; i++) {
      const slot = this.baubleSlots[i];
      let x = slot.treePosition.x + (slot.scatterPosition.x - slot.treePosition.x) * m;
      let y = slot.treePosition.y + (slot.scatterPosition.y - slot.treePosition.y) * m;
      let z = slot.treePosition.z + (slot.scatterPosition.z - slot.treePosition.z) * m;

      if (swirlBase > 0.001) {
        const ang = swirlBase + Math.sin(slot.phase) * 0.25 * swirlBase;
        const cs = Math.cos(ang);
        const sn = Math.sin(ang);
        const rx = x * cs - z * sn;
        const rz = x * sn + z * cs;
        x = rx;
        z = rz;
      }

      if (this.burstValue > 0.005) {
        const len = Math.max(0.01, Math.hypot(slot.scatterPosition.x, slot.scatterPosition.z));
        x += (slot.scatterPosition.x / len) * this.burstValue * 0.7;
        z += (slot.scatterPosition.z / len) * this.burstValue * 0.7;
      }

      y += Math.sin(elapsedSec * 1.1 + slot.phase) * (0.02 + 0.16 * m);
      const scale = slot.radius * (1 - 0.18 * m + 0.06 * Math.sin(elapsedSec * 2.4 + slot.phase));
      this.dummyObj.position.set(x, y, z);
      this.dummyObj.scale.setScalar(scale);
      this.dummyObj.updateMatrix();
      this.baubleMesh.setMatrixAt(i, this.dummyObj.matrix);
    }
    this.baubleMesh.instanceMatrix.needsUpdate = true;

    this.innerWarmLight.intensity = 2.8 * (1 - this.morphValue * 0.65);

    // 树顶星星随挥散态缓慢上升化作北极星
    const baseStarY = TREE_METRICS.topY + 0.26;
    this.starGroup.position.y =
      baseStarY + this.morphValue * 1.35 + Math.sin(elapsedSec * 1.8) * 0.08;
    this.starGroup.rotation.y = elapsedSec * 0.7;
    const starScale = 1 - this.morphValue * 0.26 + Math.sin(elapsedSec * 3.1) * 0.055;
    this.starGroup.scale.setScalar(starScale);
    this.starLight.intensity = 2.8 * (1 - this.morphValue * 0.45);

    this.groundMaterial.opacity = Math.max(0, 0.18 * (1 - this.morphValue * 1.35));
  }

  getCurrentMorph(): number {
    return this.morphValue;
  }

  getCurrentBurst(): number {
    return this.burstValue;
  }

  dispose(): void {
    this.coreGeometry.dispose();
    this.coreMaterial.dispose();
    this.geometry.dispose();
    this.material.dispose();
    this.baubleGeometry.dispose();
    this.baubleMaterial.dispose();
    this.starGlowTexture.dispose();
    for (const geo of this.starGeometries) geo.dispose();
    for (const mat of this.starMaterials) mat.dispose();
    this.groundGeometry.dispose();
    this.groundMaterial.dispose();
  }
}
