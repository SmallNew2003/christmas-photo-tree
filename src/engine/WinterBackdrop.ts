import * as THREE from 'three';
import { createSeededRandom, TREE_METRICS } from '@/core/layout';

const SKY_VERTEX = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uMorph;
  varying vec3 vDir;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
          mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
          mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }

  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * 2.04 + vec3(1.7, 9.2, 3.1);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vDir);
    float h = clamp(dir.y, -0.25, 1.0);

    // 严格按线性空间标定深邃极夜渐变：保持丝绒午夜蓝，让圣诞树与极光通透突出
    vec3 belowHorizon = vec3(0.004, 0.010, 0.024);
    vec3 horizonColor = vec3(0.018, 0.052, 0.095);
    vec3 midSkyColor = vec3(0.008, 0.022, 0.056);
    vec3 zenithColor = vec3(0.002, 0.006, 0.020);

    vec3 col = mix(horizonColor, midSkyColor, smoothstep(0.0, 0.32, max(0.0, h)));
    col = mix(col, zenithColor, smoothstep(0.24, 0.85, max(0.0, h)));
    col = mix(belowHorizon, col, smoothstep(-0.15, 0.03, h));

    // 斜穿天穹的柔和银河星云带
    float bandAxis = dir.y * 0.72 + dir.x * 0.45 - dir.z * 0.32;
    float bandMask = exp(-bandAxis * bandAxis * 8.5) * smoothstep(0.02, 0.25, h);
    float nebula = fbm(dir * 4.4 + vec3(0.0, uTime * 0.008, 0.0));
    vec3 milkyColor = mix(vec3(0.022, 0.068, 0.14), vec3(0.075, 0.035, 0.14), nebula);
    col += milkyColor * bandMask * nebula * (0.72 + uMorph * 0.35);

    // 远景冬夜明月与柔和月晕
    vec3 moonDir = normalize(vec3(0.52, 0.38, -0.76));
    float moonDot = max(0.0, dot(dir, moonDir));
    float moonHalo = pow(moonDot, 18.0) * 0.08 + pow(moonDot, 160.0) * 0.28;
    float moonDisc = smoothstep(0.9986, 0.9993, moonDot);
    col += vec3(0.26, 0.48, 0.72) * moonHalo;
    col += vec3(0.95, 0.94, 0.86) * moonDisc * 0.82;

    // 地平线微弱极光反光带
    float horizonGlow = exp(-abs(dir.y - 0.035) * 16.0);
    col += vec3(0.012, 0.068, 0.075) * horizonGlow * 0.75;

    gl_FragColor = vec4(col, 1.0);
  }
`;

const AURORA_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uPhase;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec3 pos = position;

    // 优雅飘动的极光幕帘波浪
    float xAng = uv.x * 6.2831853;
    float wave1 = sin(xAng * 2.0 + uTime * 0.32 + uPhase) * 2.4;
    float wave2 = cos(xAng * 5.0 - uTime * 0.24 + uPhase * 1.4) * 1.1;
    float bend = smoothstep(0.0, 0.9, uv.y);
    vec2 dirXZ = normalize(pos.xz + vec2(0.0001));
    pos.xz += dirXZ * (wave1 + wave2) * bend;
    pos.y += sin(xAng * 3.0 + uTime * 0.22 + uPhase) * 1.15;

    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const AURORA_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uPhase;
  uniform float uOpacity;
  uniform float uMorph;
  varying vec2 vUv;

  void main() {
    float x = vUv.x * 6.2831853;

    // 极光底部起伏丝带曲线，让幕帘呈现飘逸丝绸轮廓
    float ribbonShift = 0.14 * sin(x * 2.0 + uTime * 0.25 + uPhase)
                      + 0.07 * cos(x * 5.0 - uTime * 0.18 + uPhase * 1.6);
    float y = vUv.y - ribbonShift;

    // 纵向精细光柱纹理
    float ray1 = 0.5 + 0.5 * sin(x * 14.0 + uTime * 0.42 + uPhase);
    float ray2 = 0.5 + 0.5 * sin(x * 29.0 - uTime * 0.35 + sin(x * 4.0 + uPhase) * 2.4);
    float ray3 = 0.5 + 0.5 * sin(x * 53.0 + uTime * 0.58 + uPhase * 2.1);
    float rays = pow(ray1 * 0.48 + ray2 * 0.34 + ray3 * 0.18, 1.45);

    // 水平自然分段，形成多段舒展极光带
    float arcMask = smoothstep(0.12, 0.58, sin(x * 2.0 + uPhase) * 0.5 + 0.5);

    // 底部明亮边缘 + 向上丝滑拉长渐隐
    float bottomSharp = smoothstep(0.02, 0.16, y);
    float topFeather = pow(clamp(1.0 - smoothstep(0.16, 0.88, y), 0.0, 1.0), 1.8);
    float verticalProfile = bottomSharp * topFeather;

    // 北极光层次色：亮翠绿底缘 -> 极光青 -> 梦幻紫罗兰顶梢
    vec3 emerald = vec3(0.05, 0.72, 0.46);
    vec3 cyan = vec3(0.08, 0.46, 0.72);
    vec3 violet = vec3(0.32, 0.12, 0.68);

    vec3 col = mix(emerald, cyan, smoothstep(0.12, 0.45, y));
    col = mix(col, violet, smoothstep(0.42, 0.78, y));

    float boost = 1.0 + uMorph * 0.32;
    float alpha = verticalProfile * (0.28 + 0.72 * rays) * arcMask * uOpacity * boost;
    if (alpha < 0.004) discard;

    gl_FragColor = vec4(col, alpha);
  }
`;

const RIDGE_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const RIDGE_FRAGMENT = /* glsl */ `
  varying vec2 vUv;

  float ridgeWave(float x) {
    return 1.0 - abs(sin(x));
  }

  float mountainHeight(float angle) {
    float h = 0.20;
    h += 0.18 * ridgeWave(angle * 2.0 + 0.5);
    h += 0.11 * ridgeWave(angle * 4.5 - 1.1);
    h += 0.06 * ridgeWave(angle * 9.0 + 2.3);
    h += 0.03 * ridgeWave(angle * 17.0 - 0.6);
    return clamp(h, 0.14, 0.64);
  }

  float forestHeight(float angle) {
    float base = 0.13 + 0.038 * sin(angle * 3.0 + 1.9) + 0.02 * cos(angle * 7.0);
    // 尖锐针叶树冠锯齿剪影
    float spireA = pow(ridgeWave(angle * 72.0), 2.2) * 0.042;
    float spireB = pow(ridgeWave(angle * 135.0 + 1.4), 2.5) * 0.024;
    return base + spireA + spireB;
  }

  void main() {
    float angle = vUv.x * 6.2831853;
    float farH = mountainHeight(angle);
    float nearH = forestHeight(angle);

    if (vUv.y > farH + 0.02) discard;

    // 远山深蓝剪影 + 细锐极光雪脊冷光
    float farMask = smoothstep(farH + 0.008, farH - 0.004, vUv.y);
    float ridgeRim = smoothstep(farH - 0.032, farH - 0.003, vUv.y) * farMask;

    vec3 farMountainCol = mix(
      vec3(0.005, 0.013, 0.030),
      vec3(0.014, 0.036, 0.068),
      vUv.y / max(0.01, farH)
    );
    farMountainCol += vec3(0.06, 0.26, 0.30) * ridgeRim * 0.65;

    // 近景暗松林剪影
    float nearMask = smoothstep(nearH + 0.006, nearH - 0.003, vUv.y);
    vec3 nearForestCol = vec3(0.003, 0.008, 0.018);

    // 远方山脚细腻点状暖黄木屋灯火（按圆柱宽高比校正，呈清晰微光点）
    float slotCount = 64.0;
    float slotIdx = floor(vUv.x * slotCount);
    float slotU = fract(vUv.x * slotCount) - 0.5;
    float seed = fract(sin(slotIdx * 127.1 + 311.7) * 43758.5453);
    float hasCabin = step(0.76, seed);
    float cabinY = 0.055 + fract(seed * 19.3) * 0.055;
    float dx = slotU * 3.2;
    float dy = (vUv.y - cabinY) * 14.0;
    float d2 = dx * dx + dy * dy;
    float warmPoint = exp(-d2 * 14.0) * 0.9 + exp(-d2 * 2.5) * 0.22;
    float cabinGlow = warmPoint * hasCabin * nearMask;

    vec3 finalCol = mix(farMountainCol, nearForestCol, nearMask);
    finalCol += vec3(1.0, 0.74, 0.28) * cabinGlow * 0.85;

    float alpha = max(farMask * 0.96, nearMask * 0.99);
    gl_FragColor = vec4(finalCol, alpha);
  }
`;

const STAR_VERTEX = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute vec3 aColor;

  uniform float uTime;
  uniform float uPixelRatio;

  varying vec3 vColor;
  varying float vTwinkle;

  void main() {
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    float twinkle = 0.55 + 0.45 * sin(uTime * (0.9 + mod(aPhase, 1.8)) + aPhase * 4.0);
    gl_PointSize = clamp(aSize * uPixelRatio * (0.8 + 0.35 * twinkle), 1.0, 5.0);
    vColor = aColor;
    vTwinkle = twinkle;
  }
`;

const STAR_FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  varying float vTwinkle;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;
    float alpha = smoothstep(0.5, 0.0, d) * (0.45 + 0.5 * vTwinkle);
    gl_FragColor = vec4(vColor, alpha);
  }
`;

const GROUND_VERTEX = /* glsl */ `
  varying vec3 vLocalPos;
  void main() {
    vLocalPos = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const GROUND_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uMorph;
  varying vec3 vLocalPos;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  void main() {
    vec2 p = vLocalPos.xy;
    float r = length(p);

    // 边缘自然淡入极夜远景
    float outerFade = 1.0 - smoothstep(10.0, 34.0, r);
    if (outerFade <= 0.002) discard;

    // 深邃冰蓝雪原底色 + 轻微雪丘起伏明暗
    float dune = 0.5 + 0.5 * sin(p.x * 0.28 + cos(p.y * 0.22) * 1.4);
    vec3 snowBase = mix(vec3(0.005, 0.014, 0.032), vec3(0.011, 0.028, 0.056), dune);

    // 树底柔和翠绿 + 暖金星光倒影
    float treeGlow = exp(-r * r * 0.095) * (1.0 - uMorph * 0.7);
    float warmCore = exp(-r * r * 0.32) * (1.0 - uMorph * 0.72);
    float haloRing = exp(-pow(r - 3.0, 2.0) * 2.2) * (1.0 - uMorph * 0.85);

    vec3 col = snowBase;
    col += vec3(0.028, 0.14, 0.12) * treeGlow;
    col += vec3(0.32, 0.22, 0.08) * warmCore * 0.65;
    col += vec3(0.12, 0.34, 0.32) * haloRing * 0.42;

    // 细腻圆形雪晶微光（消除方块感）
    vec2 gridUv = p * 2.6;
    vec2 cell = floor(gridUv);
    vec2 local = fract(gridUv) - 0.5;
    float rnd = hash21(cell);
    vec2 jitter = vec2(hash21(cell + 13.7) - 0.5, hash21(cell + 29.3) - 0.5) * 0.58;
    float dotDist = length(local - jitter);
    float dotShape = smoothstep(0.11, 0.0, dotDist);
    float twinkle = 0.4 + 0.6 * sin(uTime * 2.4 + rnd * 50.0);
    float sparkle = step(0.84, rnd) * dotShape * twinkle * (1.0 - smoothstep(3.0, 18.0, r));
    col += vec3(0.55, 0.82, 1.0) * sparkle * 0.48;

    float alpha = outerFade * mix(0.92, 0.35, uMorph);
    gl_FragColor = vec4(col, alpha);
  }
`;

export class WinterBackdrop {
  readonly group = new THREE.Group();

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private readonly skyMaterial: THREE.ShaderMaterial;
  private readonly auroraMaterials: THREE.ShaderMaterial[] = [];
  private readonly starMaterial: THREE.ShaderMaterial;
  private readonly groundMaterial: THREE.ShaderMaterial;

  constructor() {
    // 1. 360 度深邃极夜天穹（银河星云 + 冬夜明月）
    const skyGeo = new THREE.SphereGeometry(68, 48, 32);
    this.skyMaterial = new THREE.ShaderMaterial({
      vertexShader: SKY_VERTEX,
      fragmentShader: SKY_FRAGMENT,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTime: { value: 0 },
        uMorph: { value: 0 },
      },
    });
    const skyMesh = new THREE.Mesh(skyGeo, this.skyMaterial);
    skyMesh.renderOrder = -100;
    this.geometries.push(skyGeo);
    this.materials.push(this.skyMaterial);
    this.group.add(skyMesh);

    // 2. 三层错落的 3D 流动极光幕帘（位于圣诞树中上部视野黄金区）
    const auroraConfigs = [
      { radius: 39, height: 14, y: 6.4, phase: 0.25, opacity: 0.46 },
      { radius: 34, height: 11.5, y: 4.8, phase: 2.15, opacity: 0.36 },
      { radius: 46, height: 17, y: 8.8, phase: 4.05, opacity: 0.28 },
    ];

    for (const cfg of auroraConfigs) {
      const geo = new THREE.CylinderGeometry(
        cfg.radius,
        cfg.radius * 0.94,
        cfg.height,
        144,
        14,
        true,
      );
      const mat = new THREE.ShaderMaterial({
        vertexShader: AURORA_VERTEX,
        fragmentShader: AURORA_FRAGMENT,
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: cfg.phase },
          uOpacity: { value: cfg.opacity },
          uMorph: { value: 0 },
        },
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.y = cfg.y;
      mesh.renderOrder = -80;
      this.geometries.push(geo);
      this.materials.push(mat);
      this.auroraMaterials.push(mat);
      this.group.add(mesh);
    }

    // 3. 深空繁星点阵（2,400 颗细碎闪烁星辰）
    const starCount = 2400;
    const rand = createSeededRandom(20261201);
    const starPositions = new Float32Array(starCount * 3);
    const starSizes = new Float32Array(starCount);
    const starPhases = new Float32Array(starCount);
    const starColors = new Float32Array(starCount * 3);

    for (let i = 0; i < starCount; i++) {
      const theta = rand() * Math.PI * 2;
      const y = Math.pow(rand(), 0.72) * 0.96 - 0.04;
      const horiz = Math.sqrt(Math.max(0.001, 1 - y * y));
      const r = 46 + rand() * 16;

      starPositions[i * 3] = Math.cos(theta) * horiz * r;
      starPositions[i * 3 + 1] = y * r;
      starPositions[i * 3 + 2] = Math.sin(theta) * horiz * r;

      starSizes[i] = 0.9 + Math.pow(rand(), 2.4) * 2.5;
      starPhases[i] = rand() * Math.PI * 2;

      const tint = rand();
      if (tint < 0.25) {
        starColors[i * 3] = 0.62;
        starColors[i * 3 + 1] = 0.82;
        starColors[i * 3 + 2] = 1.0;
      } else if (tint < 0.45) {
        starColors[i * 3] = 1.0;
        starColors[i * 3 + 1] = 0.88;
        starColors[i * 3 + 2] = 0.68;
      } else {
        starColors[i * 3] = 0.9;
        starColors[i * 3 + 1] = 0.95;
        starColors[i * 3 + 2] = 1.0;
      }
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSizes, 1));
    starGeo.setAttribute('aPhase', new THREE.BufferAttribute(starPhases, 1));
    starGeo.setAttribute('aColor', new THREE.BufferAttribute(starColors, 3));

    this.starMaterial = new THREE.ShaderMaterial({
      vertexShader: STAR_VERTEX,
      fragmentShader: STAR_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
    });
    const stars = new THREE.Points(starGeo, this.starMaterial);
    stars.frustumCulled = false;
    stars.renderOrder = -90;
    this.geometries.push(starGeo);
    this.materials.push(this.starMaterial);
    this.group.add(stars);

    // 4. 360 度无缝环绕雪山与松林地平线剪影
    const ridgeGeo = new THREE.CylinderGeometry(35, 35, 13.0, 144, 1, true);
    const ridgeMat = new THREE.ShaderMaterial({
      vertexShader: RIDGE_VERTEX,
      fragmentShader: RIDGE_FRAGMENT,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      fog: false,
    });
    const ridgeMesh = new THREE.Mesh(ridgeGeo, ridgeMat);
    ridgeMesh.position.y = TREE_METRICS.bottomY + 4.4;
    ridgeMesh.renderOrder = -70;
    this.geometries.push(ridgeGeo);
    this.materials.push(ridgeMat);
    this.group.add(ridgeMesh);

    // 5. 丝滑星光雪原倒影层
    const groundGeo = new THREE.CircleGeometry(36, 72);
    this.groundMaterial = new THREE.ShaderMaterial({
      vertexShader: GROUND_VERTEX,
      fragmentShader: GROUND_FRAGMENT,
      transparent: true,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTime: { value: 0 },
        uMorph: { value: 0 },
      },
    });
    const groundMesh = new THREE.Mesh(groundGeo, this.groundMaterial);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.position.y = TREE_METRICS.bottomY - 0.16;
    groundMesh.renderOrder = -60;
    this.geometries.push(groundGeo);
    this.materials.push(this.groundMaterial);
    this.group.add(groundMesh);
  }

  setPixelRatio(ratio: number): void {
    this.starMaterial.uniforms.uPixelRatio.value = Math.min(ratio, 2);
  }

  update(elapsedSec: number, morphValue: number): void {
    this.skyMaterial.uniforms.uTime.value = elapsedSec;
    this.skyMaterial.uniforms.uMorph.value = morphValue;

    for (const mat of this.auroraMaterials) {
      mat.uniforms.uTime.value = elapsedSec;
      mat.uniforms.uMorph.value = morphValue;
    }

    this.starMaterial.uniforms.uTime.value = elapsedSec;
    this.groundMaterial.uniforms.uTime.value = elapsedSec;
    this.groundMaterial.uniforms.uMorph.value = morphValue;
  }

  dispose(): void {
    for (const geo of this.geometries) geo.dispose();
    for (const mat of this.materials) mat.dispose();
  }
}
