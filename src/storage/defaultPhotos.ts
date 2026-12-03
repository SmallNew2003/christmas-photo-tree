import type { PhotoItem } from '@/types/scene';

interface DefaultSceneSpec {
  id: string;
  title: string;
  subtitle: string;
  aspectRatio: number;
  skyTop: string;
  skyBottom: string;
  accent: string;
  motif: 'aurora' | 'cabin' | 'moon' | 'candles' | 'forest' | 'lantern' | 'starburst' | 'lake';
}

const DEFAULT_SPECS: DefaultSceneSpec[] = [
  {
    id: 'default-01',
    title: '极光下的初雪',
    subtitle: '2026.12.24',
    aspectRatio: 4 / 3,
    skyTop: '#06152b',
    skyBottom: '#164b5c',
    accent: '#7ef2c8',
    motif: 'aurora',
  },
  {
    id: 'default-02',
    title: '林间暖灯木屋',
    subtitle: 'Winter Cabin',
    aspectRatio: 1,
    skyTop: '#0f1630',
    skyBottom: '#2b325c',
    accent: '#ffcf70',
    motif: 'cabin',
  },
  {
    id: 'default-03',
    title: '银月松林夜',
    subtitle: 'Silent Night',
    aspectRatio: 3 / 4,
    skyTop: '#091124',
    skyBottom: '#1c3358',
    accent: '#e2f1ff',
    motif: 'moon',
  },
  {
    id: 'default-04',
    title: '烛光与热可可',
    subtitle: 'Cozy Evening',
    aspectRatio: 4 / 3,
    skyTop: '#241219',
    skyBottom: '#57282b',
    accent: '#ffbe6b',
    motif: 'candles',
  },
  {
    id: 'default-05',
    title: '雪雾松坡',
    subtitle: 'Pine Ridge',
    aspectRatio: 1,
    skyTop: '#0b1d26',
    skyBottom: '#214c52',
    accent: '#b6f0e5',
    motif: 'forest',
  },
  {
    id: 'default-06',
    title: '冬夜提灯漫步',
    subtitle: 'Lantern Glow',
    aspectRatio: 3 / 4,
    skyTop: '#161128',
    skyBottom: '#3e274e',
    accent: '#ffd07a',
    motif: 'lantern',
  },
  {
    id: 'default-07',
    title: '许愿星河',
    subtitle: 'Make a Wish',
    aspectRatio: 4 / 3,
    skyTop: '#0a0f2c',
    skyBottom: '#292252',
    accent: '#ffe38c',
    motif: 'starburst',
  },
  {
    id: 'default-08',
    title: '冰湖星影',
    subtitle: 'Frozen Lake',
    aspectRatio: 4 / 3,
    skyTop: '#07182d',
    skyBottom: '#1f496e',
    accent: '#9bd8ff',
    motif: 'lake',
  },
  {
    id: 'default-09',
    title: '平安夜钟声',
    subtitle: 'Christmas Eve',
    aspectRatio: 1,
    skyTop: '#1c1026',
    skyBottom: '#4e2444',
    accent: '#ffcf86',
    motif: 'starburst',
  },
  {
    id: 'default-10',
    title: '北境星穹',
    subtitle: 'Northern Sky',
    aspectRatio: 3 / 4,
    skyTop: '#041221',
    skyBottom: '#10394d',
    accent: '#78f5d6',
    motif: 'aurora',
  },
  {
    id: 'default-11',
    title: '雪窗微光',
    subtitle: 'Warm Window',
    aspectRatio: 4 / 3,
    skyTop: '#191429',
    skyBottom: '#412b49',
    accent: '#ffd480',
    motif: 'cabin',
  },
  {
    id: 'default-12',
    title: '霜枝冬月',
    subtitle: 'Frost Moon',
    aspectRatio: 1,
    skyTop: '#0b182e',
    skyBottom: '#274368',
    accent: '#d6ecff',
    motif: 'moon',
  },
  {
    id: 'default-13',
    title: '壁炉旁的回忆',
    subtitle: 'Memories',
    aspectRatio: 4 / 3,
    skyTop: '#261414',
    skyBottom: '#623026',
    accent: '#ffcb72',
    motif: 'candles',
  },
  {
    id: 'default-14',
    title: '深冬松影',
    subtitle: 'Evergreen',
    aspectRatio: 3 / 4,
    skyTop: '#081b21',
    skyBottom: '#1a4247',
    accent: '#9ee6d4',
    motif: 'forest',
  },
  {
    id: 'default-15',
    title: '金色暖街',
    subtitle: 'Festive Street',
    aspectRatio: 4 / 3,
    skyTop: '#1c1322',
    skyBottom: '#512f3c',
    accent: '#ffda85',
    motif: 'lantern',
  },
  {
    id: 'default-16',
    title: '岁末晴雪',
    subtitle: 'New Year Soon',
    aspectRatio: 1,
    skyTop: '#0b1933',
    skyBottom: '#264f78',
    accent: '#c2e9ff',
    motif: 'lake',
  },
];

function drawPineSilhouette(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  width: number,
  height: number,
  color: string,
): void {
  ctx.fillStyle = color;
  for (let layer = 0; layer < 3; layer++) {
    const t = layer / 3;
    const layerBaseY = baseY - height * t * 0.52;
    const layerTopY = baseY - height * (0.48 + t * 0.52);
    const halfW = width * (0.52 - t * 0.14);
    ctx.beginPath();
    ctx.moveTo(cx, layerTopY);
    ctx.lineTo(cx - halfW, layerBaseY);
    ctx.lineTo(cx + halfW, layerBaseY);
    ctx.closePath();
    ctx.fill();
  }
}

function renderArtworkDataUrl(spec: DefaultSceneSpec, index: number): string {
  if (typeof document === 'undefined') {
    return `data:image/svg+xml;utf8,${encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="${spec.skyTop}"/></svg>`,
    )}`;
  }

  const baseW = 540;
  const width = baseW;
  const height = Math.round(baseW / spec.aspectRatio);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // 天空渐变背景
  const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
  skyGrad.addColorStop(0, spec.skyTop);
  skyGrad.addColorStop(1, spec.skyBottom);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  // 星空点缀（确定性分布）
  for (let s = 0; s < 48; s++) {
    const sx = ((s * 97 + index * 53) % 1000) / 1000 * width;
    const sy = ((s * 61 + index * 37) % 1000) / 1000 * height * 0.62;
    const sr = 0.8 + (s % 3) * 0.7;
    ctx.fillStyle = `rgba(255,255,255,${0.25 + (s % 5) * 0.14})`;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // 主题插画绘制
  if (spec.motif === 'aurora') {
    for (let band = 0; band < 3; band++) {
      const grad = ctx.createLinearGradient(0, height * 0.12, width, height * 0.48);
      grad.addColorStop(0, 'rgba(126, 242, 200, 0)');
      grad.addColorStop(0.5, band === 1 ? 'rgba(136, 198, 255, 0.42)' : 'rgba(126, 242, 200, 0.48)');
      grad.addColorStop(1, 'rgba(126, 242, 200, 0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 42 - band * 8;
      ctx.beginPath();
      ctx.moveTo(-20, height * (0.28 + band * 0.08));
      ctx.bezierCurveTo(
        width * 0.3,
        height * (0.06 + band * 0.06),
        width * 0.68,
        height * (0.44 - band * 0.05),
        width + 20,
        height * (0.18 + band * 0.06),
      );
      ctx.stroke();
    }
  } else if (spec.motif === 'moon' || spec.motif === 'lake') {
    const mx = width * 0.66;
    const my = height * 0.28;
    const halo = ctx.createRadialGradient(mx, my, 8, mx, my, 120);
    halo.addColorStop(0, 'rgba(255, 252, 235, 0.95)');
    halo.addColorStop(0.28, 'rgba(210, 235, 255, 0.4)');
    halo.addColorStop(1, 'rgba(210, 235, 255, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(mx, my, 120, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fffdf2';
    ctx.beginPath();
    ctx.arc(mx, my, 30, 0, Math.PI * 2);
    ctx.fill();

    if (spec.motif === 'lake') {
      ctx.fillStyle = 'rgba(15, 36, 62, 0.72)';
      ctx.fillRect(0, height * 0.68, width, height * 0.32);
      for (let r = 0; r < 10; r++) {
        ctx.fillStyle = `rgba(220, 242, 255, ${0.42 - r * 0.035})`;
        const rw = 68 - r * 4;
        ctx.fillRect(mx - rw / 2, height * 0.71 + r * 12, rw, 3);
      }
    }
  } else if (spec.motif === 'starburst') {
    const cx = width * 0.5;
    const cy = height * 0.38;
    const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 150);
    glow.addColorStop(0, 'rgba(255, 238, 170, 0.95)');
    glow.addColorStop(0.35, 'rgba(255, 198, 92, 0.32)');
    glow.addColorStop(1, 'rgba(255, 198, 92, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, 150, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 244, 196, 0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 56, cy);
    ctx.lineTo(cx + 56, cy);
    ctx.moveTo(cx, cy - 56);
    ctx.lineTo(cx, cy + 56);
    ctx.stroke();
  } else if (spec.motif === 'candles' || spec.motif === 'lantern') {
    const count = spec.motif === 'candles' ? 3 : 2;
    for (let c = 0; c < count; c++) {
      const lx = width * (count === 3 ? 0.28 + c * 0.22 : 0.35 + c * 0.3);
      const ly = height * (0.48 + (c % 2) * 0.08);
      const rad = ctx.createRadialGradient(lx, ly, 4, lx, ly, 110);
      rad.addColorStop(0, 'rgba(255, 235, 175, 0.92)');
      rad.addColorStop(0.3, 'rgba(255, 176, 84, 0.42)');
      rad.addColorStop(1, 'rgba(255, 176, 84, 0)');
      ctx.fillStyle = rad;
      ctx.beginPath();
      ctx.arc(lx, ly, 110, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fff5d4';
      ctx.beginPath();
      ctx.ellipse(lx, ly, 8, 15, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(240, 224, 200, 0.85)';
      ctx.fillRect(lx - 14, ly + 18, 28, height - ly);
    }
  }

  // 雪地远山与松林剪影（非蜡烛特写场景）
  if (spec.motif !== 'candles') {
    ctx.fillStyle = 'rgba(218, 234, 250, 0.22)';
    ctx.beginPath();
    ctx.moveTo(0, height * 0.74);
    ctx.quadraticCurveTo(width * 0.28, height * 0.62, width * 0.56, height * 0.73);
    ctx.quadraticCurveTo(width * 0.82, height * 0.82, width, height * 0.68);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();

    const treePositions = [0.12, 0.24, 0.78, 0.89];
    for (let t = 0; t < treePositions.length; t++) {
      drawPineSilhouette(
        ctx,
        width * treePositions[t],
        height * 0.92,
        66 + (t % 2) * 24,
        118 + (t % 2) * 34,
        'rgba(8, 20, 34, 0.86)',
      );
    }

    if (spec.motif === 'cabin') {
      const cx = width * 0.5;
      const cy = height * 0.76;
      ctx.fillStyle = '#1b1d2e';
      ctx.fillRect(cx - 54, cy - 42, 108, 66);
      ctx.beginPath();
      ctx.moveTo(cx - 68, cy - 40);
      ctx.lineTo(cx, cy - 90);
      ctx.lineTo(cx + 68, cy - 40);
      ctx.closePath();
      ctx.fill();

      // 温暖窗户光晕
      const winGlow = ctx.createRadialGradient(cx, cy - 12, 4, cx, cy - 12, 90);
      winGlow.addColorStop(0, 'rgba(255, 214, 120, 0.88)');
      winGlow.addColorStop(1, 'rgba(255, 190, 90, 0)');
      ctx.fillStyle = winGlow;
      ctx.beginPath();
      ctx.arc(cx, cy - 12, 90, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffe394';
      ctx.fillRect(cx - 28, cy - 26, 20, 22);
      ctx.fillRect(cx + 8, cy - 26, 20, 22);
    }
  }

  // 飘雪散景光斑
  for (let b = 0; b < 18; b++) {
    const bx = ((b * 131 + index * 29) % 1000) / 1000 * width;
    const by = ((b * 83 + index * 41) % 1000) / 1000 * height;
    const br = 2.5 + (b % 4) * 2.2;
    ctx.fillStyle = `rgba(255,255,255,${0.12 + (b % 3) * 0.1})`;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
  }

  return canvas.toDataURL('image/jpeg', 0.88);
}

let cachedDefaults: PhotoItem[] | null = null;

export function getDefaultPhotos(): PhotoItem[] {
  if (cachedDefaults) return cachedDefaults;
  const now = Date.now();
  cachedDefaults = DEFAULT_SPECS.map((spec, idx) => ({
    id: spec.id,
    title: spec.title,
    subtitle: spec.subtitle,
    src: renderArtworkDataUrl(spec, idx),
    sourceType: 'default',
    aspectRatio: spec.aspectRatio,
    createdAt: now - (DEFAULT_SPECS.length - idx) * 1000,
  }));
  return cachedDefaults;
}
