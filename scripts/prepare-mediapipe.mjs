#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');

const wasmSrcDir = path.join(
  projectRoot,
  'node_modules',
  '@mediapipe',
  'tasks-vision',
  'wasm',
);
const wasmDstDir = path.join(projectRoot, 'public', 'mediapipe', 'wasm');
const modelDstDir = path.join(projectRoot, 'public', 'mediapipe', 'models');
const modelFilePath = path.join(modelDstDir, 'hand_landmarker.task');

const MODEL_URLS = [
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
  'https://hf-mirror.com/datasets/google/mediapipe-models/resolve/main/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
];

function copyWasmFiles() {
  if (!fs.existsSync(wasmSrcDir)) {
    console.warn('[mediapipe] 未找到 node_modules/@mediapipe/tasks-vision/wasm，请先执行 npm install');
    return false;
  }
  fs.mkdirSync(wasmDstDir, { recursive: true });
  const entries = fs.readdirSync(wasmSrcDir);
  let copied = 0;
  for (const name of entries) {
    const src = path.join(wasmSrcDir, name);
    const dst = path.join(wasmDstDir, name);
    if (fs.statSync(src).isFile()) {
      fs.copyFileSync(src, dst);
      copied += 1;
    }
  }
  console.log(`[mediapipe] 已同步 ${copied} 个 WASM 运行时文件到 public/mediapipe/wasm`);
  return true;
}

async function downloadModelIfMissing() {
  fs.mkdirSync(modelDstDir, { recursive: true });
  if (fs.existsSync(modelFilePath) && fs.statSync(modelFilePath).size > 100_000) {
    console.log('[mediapipe] 已存在本地模型文件 public/mediapipe/models/hand_landmarker.task，跳过下载');
    return true;
  }

  for (const url of MODEL_URLS) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20_000);
    try {
      console.log(`[mediapipe] 正在下载手势模型: ${url}`);
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) {
        console.warn(`[mediapipe] 下载失败 (HTTP ${res.status}): ${url}`);
        continue;
      }
      const buffer = Buffer.from(await res.arrayBuffer());
      if (buffer.length < 100_000) {
        console.warn(`[mediapipe] 下载文件大小异常 (${buffer.length} bytes)，尝试下一个源`);
        continue;
      }
      fs.writeFileSync(modelFilePath, buffer);
      console.log(
        `[mediapipe] 模型下载完成 (${(buffer.length / (1024 * 1024)).toFixed(2)} MB): public/mediapipe/models/hand_landmarker.task`,
      );
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`[mediapipe] 请求异常 (${url}): ${msg}`);
    } finally {
      clearTimeout(timeout);
    }
  }

  console.warn(
    '[mediapipe] 未能自动下载 hand_landmarker.task。可稍后手动下载并放到 public/mediapipe/models/hand_landmarker.task，或在页面运行时允许从 CDN 回退加载。',
  );
  return false;
}

async function main() {
  copyWasmFiles();
  await downloadModelIfMissing();
}

main().catch((err) => {
  console.error('[mediapipe] 资源准备失败:', err);
  process.exitCode = 1;
});
