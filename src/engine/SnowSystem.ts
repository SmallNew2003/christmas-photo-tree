import * as THREE from 'three';

const SNOW_VERTEX = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;

  uniform float uTime;
  uniform float uPixelRatio;

  void main() {
    vec3 pos = position;
    // 循环飘落 + 微风摆动
    float fall = mod(pos.y - uTime * (0.45 + mod(aPhase, 0.5)) + 8.0, 18.0) - 8.0;
    pos.y = fall;
    pos.x += sin(uTime * 0.65 + aPhase) * 0.45;
    pos.z += cos(uTime * 0.52 + aPhase * 1.3) * 0.45;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = clamp(aSize * uPixelRatio * (30.0 / max(2.2, -mvPos.z)), 1.3, 10.5);
  }
`;

const SNOW_FRAGMENT = /* glsl */ `
  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;
    float alpha = smoothstep(0.48, 0.12, d) * 0.62;
    gl_FragColor = vec4(0.90, 0.96, 1.0, alpha);
  }
`;

export class SnowSystem {
  readonly points: THREE.Points;
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.ShaderMaterial;

  constructor(count = 1100) {
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 32;
      positions[i * 3 + 1] = Math.random() * 18 - 8;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 32;
      sizes[i] = 0.8 + Math.random() * 1.6;
      phases[i] = Math.random() * Math.PI * 2;
    }

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    this.geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    this.material = new THREE.ShaderMaterial({
      vertexShader: SNOW_VERTEX,
      fragmentShader: SNOW_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
  }

  setPixelRatio(ratio: number): void {
    this.material.uniforms.uPixelRatio.value = Math.min(ratio, 2);
  }

  update(elapsedSec: number): void {
    this.material.uniforms.uTime.value = elapsedSec;
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
