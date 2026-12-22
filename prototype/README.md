# 动小伴站姿跟练 Demo

## 原型入口

- [郝诗佳的 Figma V0.2](../docs/design/figma-prototype/README.md) 用于查看高保真交互设计和原定的首轮原型测试。
- [APK 0.5.1 浏览器原型与同屏测试版](apk-0.5.1/README.md) 提供两份独立 HTML，用于核对 APK 流程或由主持人计时并导出 CSV。来源、使用方法与测试边界见目录说明。

## 三动作验证版 · 0.5.1

[Android 安装包](../output/MoveMate-0.5.1-debug.apk) · [安装与构建说明](../android/README.md)

用 Chrome 或 Edge 打开 [rowing-demo/index.html](rowing-demo/index.html)，选择伙伴或跳过后，在首页选择后拉划船、站姿提踵或站姿侧抬腿。划船保留三个视角，提踵提供脚部放大图，侧抬腿按正面镜像左右交替。运行及验证步骤见[三动作说明](rowing-demo/README.md)。

## 双视角原版（PR #9）

[下载源码 ZIP](rowing-demo-source.zip)，完整解压后用 Chrome 或 Edge 打开 `rowing-demo/index.html`，无需联网。点击示范人物，默认准备 3 秒、跟练 20 秒，结束时应显示 10 次引导。刷新后打开训练记录，核对本次结果只保存了一条。

在 `rowing-demo` 目录用 Node.js 24 运行 `node check.cjs` 检查计时和计数，运行 `node motion.mjs` 重新生成两个视角的动作帧。包内 README 说明各模块的复用方式。复用 FebruarySea 绘制引擎和人物素材时请保留随包署名和非商业许可。

双视角原版仅在桌面浏览器验证。APK 封装与 Android 真机适配的预计工时见[评估报告第六节](../docs/research/technology/function-cost.md)。
