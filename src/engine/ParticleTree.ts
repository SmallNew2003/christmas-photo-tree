import * as THREE from 'three';
import { generateTreeParticles, TREE_METRICS } from '@/core/layout';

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
    // 缓动曲线让聚拢与挥散拥有丝滑加减速
    float m = smoothstep(0.0, 1.0, uMorph);

    vec3 basePos = mix(position, aScatterPos, m);

    // 过渡过程中叠加优雅的螺旋漩涡位移
    float swirlAngle = sin(m * 3.14159265) * (1.75 + 0.35 * sin(aPhase));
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

    float twinkleSpeed = aKind > 1.5 ? 3.2 : (aKind > 0.5 ? 2.1 : 1.1);
    float twinkle = 0.68 + 0.32 * sin(uTime * twinkleSpeed + aPhase * 3.0);

    float sizeScale = mix(1.0, 1.38, m);
    float kindSizeBoost = aKind > 1.5 ? 1.35 : (aKind > 0.5 ? 1.05 : 0.78);
    float pointSize = aSize * kindSizeBoost * sizeScale * (0.85 + 0.25 * twinkle) * uPixelRatio * (24.0 / max(2.0, -mvPosition.z));
    gl_PointSize = clamp(pointSize, 1.4, 24.0);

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

    // 精致星点核心 + 柔和微晕，避免大量松针粒子叠加过曝成纯白
    float core = exp(-d * d * 28.0);
    float halo = smoothstep(0.5, 0.0, d) * 0.42;
    float shape = clamp(core + halo, 0.0, 1.0);

    float brightness = vKind > 1.5 ? 1.12 : (vKind > 0.5 ? 0.86 : 0.42);
    float alphaGain = vKind > 1.5 ? 0.82 : (vKind > 0.5 ? 0.56 : 0.26);
    float hotCore = vKind > 1.5 ? 0.22 : (vKind > 0.5 ? 0.12 : 0.02);

    vec3 finalColor = vColor * brightness * (0.82 + 0.28 * vTwinkle) + vec3(core * hotCore);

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
    grad.addColorStop(0, 'rgba(255, 248, 210, 1)');
    grad.addColorStop(0.28, 'rgba(255, 214, 118, 0.72)');
    grad.addColorStop(0.65, 'rgba(255, 178, 72, 0.18)');
    grad.addColorStop(1, 'rgba(255, 178, 72, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class ParticleTree {
  readonly group = new THREE.Group();

  private readonly points: THREE.Points;
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.ShaderMaterial;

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

  constructor(particleCount = 15500) {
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

    // 树顶星芒装置
    this.starGlowTexture = createRadialGlowTexture();
    const coreGeo = new THREE.OctahedronGeometry(0.32, 0);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xffe9a6,
      emissive: 0xffc857,
      emissiveIntensity: 1.9,
      roughness: 0.18,
      metalness: 0.65,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    this.starGeometries.push(coreGeo);
    this.starMaterials.push(coreMat);

    const spikeGeo = new THREE.OctahedronGeometry(0.22, 0);
    spikeGeo.scale(0.45, 2.15, 0.45);
    const spikeMat = new THREE.MeshBasicMaterial({
      color: 0xfff3c4,
      transparent: true,
      opacity: 0.92,
    });
    const spikeA = new THREE.Mesh(spikeGeo, spikeMat);
    const spikeB = new THREE.Mesh(spikeGeo, spikeMat);
    spikeB.rotation.z = Math.PI / 2;
    const spikeC = new THREE.Mesh(spikeGeo, spikeMat);
    spikeC.rotation.x = Math.PI / 2;
    spikeA.renderOrder = 15;
    spikeB.renderOrder = 15;
    spikeC.renderOrder = 15;
    this.starGeometries.push(spikeGeo);
    this.starMaterials.push(spikeMat);

    const haloMat = new THREE.SpriteMaterial({
      map: this.starGlowTexture,
      color: 0xffe49e,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const haloSprite = new THREE.Sprite(haloMat);
    haloSprite.scale.set(1.65, 1.65, 1);
    haloSprite.renderOrder = 14;
    this.starMaterials.push(haloMat);

    this.starLight = new THREE.PointLight(0xffd782, 2.4, 15, 1.4);
    this.starGroup.add(coreMesh, spikeA, spikeB, spikeC, haloSprite, this.starLight);
    this.starGroup.position.set(0, TREE_METRICS.topY + 0.26, 0);
    this.group.add(this.starGroup);

    // 树底微光星环（配合雪地倒影层，仅保留极细的星尘光环边缘）
    this.groundGeometry = new THREE.RingGeometry(2.75, 3.05, 64);
    this.groundMaterial = new THREE.MeshBasicMaterial({
      color: 0xffdf8c,
      transparent: true,
      opacity: 0.16,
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

    this.material.uniforms.uTime.value = elapsedSec;
    this.material.uniforms.uMorph.value = this.morphValue;
    this.material.uniforms.uBurst.value = this.burstValue;

    // 树顶星星随挥散态缓慢上升化作北极星
    const baseStarY = TREE_METRICS.topY + 0.26;
    this.starGroup.position.y =
      baseStarY + this.morphValue * 1.35 + Math.sin(elapsedSec * 1.8) * 0.08;
    this.starGroup.rotation.y = elapsedSec * 0.7;
    const starScale = 1 - this.morphValue * 0.28 + Math.sin(elapsedSec * 3.1) * 0.05;
    this.starGroup.scale.setScalar(starScale);
    this.starLight.intensity = 2.4 * (1 - this.morphValue * 0.45);

    this.groundMaterial.opacity = Math.max(0, 0.16 * (1 - this.morphValue * 1.35));
  }

  getCurrentMorph(): number {
    return this.morphValue;
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
    this.starGlowTexture.dispose();
    for (const geo of this.starGeometries) geo.dispose();
    for (const mat of this.starMaterials) mat.dispose();
    this.groundGeometry.dispose();
    this.groundMaterial.dispose();
  }
}
