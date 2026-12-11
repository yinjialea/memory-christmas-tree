# 第三方依赖与资源

基础照片树、编辑器和文件导出使用浏览器原生 Canvas、FileReader、Blob 和 Web Audio/HTML Audio，无应用框架、外部字体、付费 API、背景音乐或第三方照片素材。

可选手势功能从官方 npm 包的 CDN 分发加载 `@mediapipe/tasks-vision@0.10.14`（Google MediaPipe），以及 Google 托管的 `hand_landmarker.task` 模型。它们是第三方组件，不适用本应用的 MIT 授权：

- 项目/许可证：https://github.com/google-ai-edge/mediapipe （Apache-2.0；以组件与模型实际发布许可为准）
- SDK分发：https://www.npmjs.com/package/@mediapipe/tasks-vision/v/0.10.14
- 模型说明：https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker

本轮不在仓库重新分发第三方二进制；点击开启手势才联网加载。离线核心玩法不加载它们。后续如果本地化或打包第三方运行时，需随包保留相应许可证及通知，并核实模型分发条件。
