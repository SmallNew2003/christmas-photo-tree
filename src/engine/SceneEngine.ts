import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ChristmasDecor } from '@/engine/ChristmasDecor';
import { ParticleTree } from '@/engine/ParticleTree';
import { PhotoCloud } from '@/engine/PhotoCloud';
import { SnowSystem } from '@/engine/SnowSystem';
import { WinterBackdrop } from '@/engine/WinterBackdrop';
import type { GestureOutput, PhotoItem, RenderQuality, SceneMode, SceneSnapshot } from '@/types/scene';

export interface SceneEngineCallbacks {
  onSnapshotChange?: (snapshot: SceneSnapshot) => void;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export class SceneEngine {
  private readonly container: HTMLElement;
  private readonly callbacks: SceneEngineCallbacks;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly composer: EffectComposer;
  private readonly bloomPass: UnrealBloomPass;

  private readonly rootGroup = new THREE.Group();
  private readonly backdrop: WinterBackdrop;
  private readonly particleTree: ParticleTree;
  private readonly christmasDecor: ChristmasDecor;
  private readonly photoCloud: PhotoCloud;
  private readonly snowSystem: SnowSystem;

  private mode: SceneMode = 'tree';
  private quality: RenderQuality = 'high';

  // 球坐标轨道相机参数
  private yaw = 0.2;
  private pitch = 0.09;
  private distance = 12.6;
  private targetYawVelocity = 0;
  private targetPitchVelocity = 0;
  private targetDistance = 12.6;

  // 鼠标/触控拖拽状态
  private isPointerDown = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private movedDistance = 0;

  // 手势驱动状态
  private gestureActive = false;
  private gestureYawVel = 0;
  private gesturePitchVel = 0;
  private wasPinching = false;

  private rafId: number | null = null;
  private lastFrameTimeMs = 0;
  private elapsedSec = 0;
  private resizeObserver: ResizeObserver;
  private disposed = false;

  constructor(container: HTMLElement, callbacks: SceneEngineCallbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x061024);
    this.scene.fog = new THREE.FogExp2(0x0a1730, 0.011);

    this.camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 140);
    this.updateCameraTransform();

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    container.appendChild(this.renderer.domElement);

    // 灯光系统：保证 3D 相框立体暖感与树顶星光层次
    const ambient = new THREE.AmbientLight(0xdbe8ff, 0.85);
    const keyLight = new THREE.DirectionalLight(0xffe6ba, 1.05);
    keyLight.position.set(6, 10, 8);
    const rimLight = new THREE.DirectionalLight(0x6ec5ff, 0.55);
    rimLight.position.set(-7, 4, -8);
    this.scene.add(ambient, keyLight, rimLight);

    // 场景实体
    this.backdrop = new WinterBackdrop();
    this.particleTree = new ParticleTree(28000);
    this.christmasDecor = new ChristmasDecor();
    this.photoCloud = new PhotoCloud();
    this.snowSystem = new SnowSystem(1100);

    this.rootGroup.add(this.particleTree.group, this.christmasDecor.group, this.photoCloud.group);
    this.scene.add(this.backdrop.group, this.rootGroup, this.snowSystem.points);

    // 电影级泛光后处理（收紧半径与高阈值，保持星点颗粒锐利不发糊）
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.28, 0.32, 0.78);
    this.composer.addPass(this.bloomPass);

    this.bindEvents();

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.lastFrameTimeMs = performance.now();
    this.animate(this.lastFrameTimeMs);
    this.emitSnapshot();
  }

  setPhotos(photos: PhotoItem[]): void {
    this.photoCloud.setPhotos(photos);
    this.emitSnapshot();
  }

  setMode(nextMode: SceneMode, burstImpulse = 0): void {
    if (this.mode !== nextMode) {
      this.mode = nextMode;
      // 模式切换时自动退出特写
      this.photoCloud.setInspectingPhoto(null);
      this.targetDistance = nextMode === 'scattered' ? 13.4 : 12.6;
      this.emitSnapshot();
    }
    if (nextMode === 'scattered' && burstImpulse > 0) {
      this.particleTree.triggerBurst(burstImpulse);
      this.photoCloud.triggerBurst(burstImpulse);
    }
  }

  toggleMode(): void {
    if (this.mode === 'tree') {
      this.setMode('scattered', 0.95);
    } else {
      this.setMode('tree', 0);
    }
  }

  setQuality(quality: RenderQuality): void {
    this.quality = quality;
    const ratio = quality === 'high' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
    this.renderer.setPixelRatio(ratio);
    this.backdrop.setPixelRatio(ratio);
    this.particleTree.setPixelRatio(ratio);
    this.snowSystem.setPixelRatio(ratio);
    this.handleResize();
    this.emitSnapshot();
  }

  inspectPhoto(photoId: string | null): void {
    if (this.photoCloud.getInspectingPhotoId() === photoId) return;
    this.photoCloud.setInspectingPhoto(photoId);
    this.emitSnapshot();
  }

  getMode(): SceneMode {
    return this.mode;
  }

  applyGesture(output: GestureOutput): void {
    this.gestureActive = output.detected;
    this.gestureYawVel = output.orbitVelocity.yaw;
    this.gesturePitchVel = output.orbitVelocity.pitch;

    if (output.triggeredMode && output.triggeredMode !== this.mode) {
      this.setMode(output.triggeredMode, output.burstImpulse);
    }

    // 捏合边沿触发抓取/释放
    if (output.isPinching && !this.wasPinching) {
      const ndc = output.pointerNdc ?? { x: 0, y: 0 };
      const picked = this.photoCloud.pickPhotoByNdc(ndc, this.camera, true);
      if (picked) {
        this.inspectPhoto(picked);
      }
    } else if (!output.isPinching && this.wasPinching) {
      this.inspectPhoto(null);
    }
    this.wasPinching = output.isPinching;
  }

  clearGestureInput(): void {
    this.gestureActive = false;
    this.gestureYawVel = 0;
    this.gesturePitchVel = 0;
    if (this.wasPinching) {
      this.wasPinching = false;
      this.inspectPhoto(null);
    }
  }

  private emitSnapshot(): void {
    this.callbacks.onSnapshotChange?.({
      mode: this.mode,
      inspectingPhotoId: this.photoCloud.getInspectingPhotoId(),
      quality: this.quality,
    });
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.composer.setSize(width, height);
    this.bloomPass.setSize(width, height);
  }

  private updateCameraTransform(): void {
    const cosPitch = Math.cos(this.pitch);
    const x = Math.sin(this.yaw) * cosPitch * this.distance;
    const y = Math.sin(this.pitch) * this.distance + 0.1;
    const z = Math.cos(this.yaw) * cosPitch * this.distance;
    this.camera.position.set(x, y, z);
    this.camera.lookAt(0, 0.0, 0);
  }

  private animate = (nowMs: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);

    if (document.hidden) {
      this.lastFrameTimeMs = nowMs;
      return;
    }

    const dtSec = Math.min(0.05, Math.max(0.001, (nowMs - this.lastFrameTimeMs) / 1000));
    this.lastFrameTimeMs = nowMs;
    this.elapsedSec += dtSec;

    const inspecting = this.photoCloud.getInspectingPhotoId() !== null;

    // 相机旋转更新：拖拽 > 手势 > 自动优雅公转
    if (!this.isPointerDown && !inspecting) {
      if (this.gestureActive) {
        this.yaw += this.gestureYawVel * dtSec;
        this.pitch = clamp(this.pitch + this.gesturePitchVel * dtSec, -0.42, 0.58);
      } else {
        const autoSpeed = this.mode === 'tree' ? 0.16 : 0.085;
        this.yaw += (autoSpeed + this.targetYawVelocity) * dtSec;
        this.pitch = clamp(this.pitch + this.targetPitchVelocity * dtSec, -0.42, 0.58);
      }
    }

    this.targetYawVelocity *= Math.exp(-dtSec * 4.5);
    this.targetPitchVelocity *= Math.exp(-dtSec * 4.5);
    this.distance += (this.targetDistance - this.distance) * Math.min(1, dtSec * 4.2);

    this.updateCameraTransform();
    this.camera.updateMatrixWorld();
    this.rootGroup.updateMatrixWorld(true);

    const targetMorph = this.mode === 'scattered' ? 1 : 0;
    this.particleTree.update(this.elapsedSec, dtSec, targetMorph);
    this.christmasDecor.update(
      this.elapsedSec,
      this.particleTree.getCurrentMorph(),
      this.particleTree.getCurrentBurst(),
    );
    this.backdrop.update(this.elapsedSec, this.particleTree.getCurrentMorph());
    this.photoCloud.update(this.elapsedSec, dtSec, this.mode, this.camera);
    this.snowSystem.update(this.elapsedSec);

    if (this.quality === 'high') {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  };

  private getPointerNdc(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.renderer.domElement.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
      y: -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1,
    };
  }

  private readonly onPointerDown = (e: PointerEvent): void => {
    this.isPointerDown = true;
    this.dragStartX = e.clientX;
    this.dragStartY = e.clientY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.movedDistance = 0;
  };

  private readonly onPointerMove = (e: PointerEvent): void => {
    const ndc = this.getPointerNdc(e.clientX, e.clientY);
    if (!this.isPointerDown) {
      const hovered = this.photoCloud.pickPhotoByNdc(ndc, this.camera, false);
      this.photoCloud.setHoveredPhoto(hovered);
      this.renderer.domElement.style.cursor = hovered ? 'pointer' : 'grab';
      return;
    }

    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.movedDistance = Math.hypot(e.clientX - this.dragStartX, e.clientY - this.dragStartY);

    this.yaw -= dx * 0.0062;
    this.pitch = clamp(this.pitch + dy * 0.0046, -0.45, 0.62);
    this.targetYawVelocity = -dx * 0.045;
    this.targetPitchVelocity = dy * 0.025;
    this.renderer.domElement.style.cursor = 'grabbing';
  };

  private readonly onPointerUp = (e: PointerEvent): void => {
    if (!this.isPointerDown) return;
    this.isPointerDown = false;
    this.renderer.domElement.style.cursor = 'grab';

    if (this.movedDistance < 6) {
      const ndc = this.getPointerNdc(e.clientX, e.clientY);
      const picked = this.photoCloud.pickPhotoByNdc(ndc, this.camera, false);
      const current = this.photoCloud.getInspectingPhotoId();
      if (picked) {
        this.inspectPhoto(current === picked ? null : picked);
      } else if (current) {
        this.inspectPhoto(null);
      }
    }
  };

  private readonly onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    this.targetDistance = clamp(this.targetDistance + e.deltaY * 0.006, 6.2, 17.5);
  };

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    dom.style.cursor = 'grab';
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('wheel', this.onWheel, { passive: false });
  }

  dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.resizeObserver.disconnect();
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    dom.removeEventListener('wheel', this.onWheel);

    this.backdrop.dispose();
    this.particleTree.dispose();
    this.christmasDecor.dispose();
    this.photoCloud.dispose();
    this.snowSystem.dispose();
    this.composer.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
