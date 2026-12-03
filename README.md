# Christmas Photo Tree（星光圣诞树相册）

基于 **Three.js + MediaPipe HandLandmarker + React + TypeScript** 构建的 3D 沉浸式圣诞树照片展示与摄像头手势交互项目。

常态下展示一棵矗立在极光星穹雪夜中的 3D 发光粒子圣诞树，树身螺旋悬挂着 3D 拍立得相框；开启本地摄像头后，可通过手势将整棵圣诞树挥散为满空飘浮的星云相片海，并支持移动手掌环绕视角、双指捏合抓取放大单张相片、握拳重新聚拢还原圣诞树。

## 动态效果演示

> 完整交互闭环：圣诞树常态 -> 挥散为飘散相片云 -> 旋转浏览 -> 单张拍立得特写 -> 聚拢还原圣诞树（也可点击查看 [高清 MP4 视频版](./docs/demo.mp4)）。

![Christmas Photo Tree 动态演示](./docs/demo.gif)

## 多场景效果截图

| 圣诞树常态（极光星穹雪夜） | 挥散态（空中飘散相片云） |
| --- | --- |
| ![圣诞树常态](./docs/preview.png) | ![空中飘散相片云](./docs/preview-scattered.png) |

| 单张相片 3D 拍立得特写 | 相片管理与本地导入抽屉 |
| --- | --- |
| ![相片特写模式](./docs/preview-inspect.png) | ![相片管理抽屉](./docs/preview-drawer.png) |

<details>
<summary>展开查看：手势与快捷键交互指南弹窗</summary>

![手势与交互指南](./docs/preview-guide.png)

</details>

## 核心特性

- **3D 粒子星光圣诞树与极光星穹雪夜**
  - 28,000+ 锐利星芒粒子与 8 层深松绿立体体积树冠，搭配 88 颗 3D 金属装饰球、260 颗金色垂坠珠链花环、红白条纹拐杖糖、金色挂星吊饰及树底 12 个蝴蝶结圣诞礼盒（挥散时全部同步飘散入空）。
  - 360 度「极光星穹雪夜」沉浸式背景：深邃极夜渐变天穹、三层动态极光幕帘、2,400 颗闪烁星辰、无缝环绕雪山与松林剪影、细腻雪晶星光倒影与飘雪系统。
  - `UnrealBloomPass` 细腻星光泛光后处理，支持一键切换「星光画质 / 流畅模式」。
- **完整摄像头手势闭环（本地化识别 + 防抖滞回）**
  - 基于 `@mediapipe/tasks-vision` 21 点手部关键点几何识别，内置长按防抖、快速挥手冲量爆发、冷却防回弹与捏合滞回区间。
  - 右下角可折叠镜像摄像头画中画，实时绘制 21 点手部骨架与识别状态。
  - 无摄像头、权限被拒或离线环境自动无缝降级为完整鼠标 / 触控 / 键盘交互。
- **三层照片数据源（开箱即看 + 本地持久化 + 静态打包分享）**
  1. **本地拖拽 / 多选导入**：直接将照片拖入页面窗口，自动客户端等比压缩（长边上限 1024px）并持久化到浏览器 `IndexedDB`，支持在线编辑拍立得底部文字、单张删除与一键恢复默认。
  2. **静态目录预置**：将照片放入 `src/assets/photos/` 后执行构建，即可部署为免上传的专属节日礼物网页。
  3. **内置离线示例**：默认程序化生成 16 张冬日/圣诞插画拍立得，零外链依赖，首屏即完整呈现。

## 手势与交互说明

| 交互方式 | 操作动作 | 效果说明 |
| --- | --- | --- |
| 摄像头手势 | 张开手掌（保持约 0.35s）或快速挥手 | 将圣诞树挥散为满空星云与飘散相片云（挥手越快爆发冲量越强） |
| 摄像头手势 | 握拳（保持约 0.35s） | 将飘散粒子与空中相片重新聚拢还原为圣诞树 |
| 摄像头手势 | 手掌在画面左右 / 上下移动 | 平滑控制 3D 镜头环绕浏览（手离开 1.5s 后恢复自动缓慢旋转） |
| 摄像头手势 | 拇指与食指双指捏合 | 抓取并将焦点相片拉至镜头正前方特写放大，松开双指平滑归位 |
| 鼠标与键盘 | 拖拽 / 滚轮 / 单击相片 | 环绕视角 / 缩放镜头距离 / 查看或退出相片特写 |
| 键盘快捷键 | `Space` / `Esc` | 切换挥散与聚拢状态 / 退出相片特写与弹窗 |

## 快速开始

环境要求：Node.js >= 20，推荐使用 `pnpm`（也兼容 `npm`）。

```bash
# 1. 克隆项目
git clone https://github.com/SmallNew2003/christmas-photo-tree.git
cd christmas-photo-tree

# 2. 安装依赖
pnpm install

# 3. 同步 MediaPipe WASM 并下载本地手势模型（约 7.5MB）
pnpm run prepare:mediapipe

# 4. 启动本地开发服务
pnpm run dev
```

打开浏览器访问 `http://localhost:5173`。

> 提示：浏览器调用 `getUserMedia` 需要安全上下文（`localhost`、`127.0.0.1` 或 `https://`）。若因网络原因无法自动下载 `hand_landmarker.task`，可手动下载后放置到 `public/mediapipe/models/hand_landmarker.task`。

## 定制专属照片并静态部署

如果你想把它制作成只展示自己照片的节日礼物页：

1. 将照片（支持 `.jpg` / `.jpeg` / `.png` / `.webp`）直接放入 `src/assets/photos/` 目录（文件名会作为拍立得底部默认标题）。
2. 执行 `pnpm run prepare:mediapipe` 确保本地手势资源就绪。
3. 执行 `pnpm run build`，将生成的 `dist/` 目录部署至任意支持 HTTPS 的静态托管平台（如 GitHub Pages、Vercel、Cloudflare Pages、Netlify 等）。

## 项目结构

```text
christmas-photo-tree/
├── scripts/
│   └── prepare-mediapipe.mjs     # 同步本地 MediaPipe WASM 与模型文件
├── src/
│   ├── assets/photos/            # 可选：放入静态打包照片的目录
│   ├── components/               # React 轻量 UI（HUD、画中画、相册抽屉、指南弹窗）
│   ├── core/                     # 纯 TypeScript 核心（3D 布局算法、手势分类器与防抖状态机）
│   │   └── __tests__/            # Vitest 单元测试
│   ├── engine/                   # Three.js 渲染引擎（极光雪夜背景、粒子树、3D 相片云、飘雪）
│   ├── storage/                  # 三层照片加载、离线示例生成与 IndexedDB 持久化
│   │   └── __tests__/            # IndexedDB 存储单元测试
│   ├── types/                    # 领域类型定义
│   └── vision/                   # 摄像头采集、MediaPipe 封装与 21 点骨架绘制
└── docs/                         # 动态 GIF、高清演示视频与多场景效果图
    ├── demo.gif
    ├── demo.mp4
    ├── preview.png
    ├── preview-scattered.png
    ├── preview-inspect.png
    ├── preview-drawer.png
    └── preview-guide.png
```

## 开发与测试命令

```bash
pnpm run typecheck   # TypeScript 严格类型检查
pnpm test            # 运行 Vitest 单元测试
pnpm run build       # 类型检查并构建生产产物
pnpm run preview     # 预览生产构建结果
```

## 技术栈

- **渲染引擎**：Three.js（自定义 GLSL 着色器、`EffectComposer` + `UnrealBloomPass`）
- **手势识别**：`@mediapipe/tasks-vision`（`HandLandmarker`）
- **应用框架**：React 18 + TypeScript + Vite 6 + Tailwind CSS v4
- **测试工具**：Vitest + jsdom + fake-indexeddb

## 开源协议

本项目基于 [MIT License](./LICENSE) 开源。
