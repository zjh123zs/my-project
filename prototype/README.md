# 后拉划船 Demo

## 三视角交互改进版

下载或克隆本分支后，用 Chrome 或 Edge 打开 [rowing-demo/index.html](rowing-demo/index.html)。可在斜侧、侧面和正面之间切换，查看动作虚线箭头、小猫动画和分阶段提示。运行及验证步骤见[改进版说明](rowing-demo/README.md)。

## 双视角原版（PR #9）

[下载源码 ZIP](rowing-demo-source.zip)，完整解压后用 Chrome 或 Edge 打开 `rowing-demo/index.html`，无需联网。点击示范人物，默认准备 3 秒、跟练 20 秒，结束时应显示 10 次引导。刷新后打开训练记录，核对本次结果只保存了一条。

在 `rowing-demo` 目录用 Node.js 24 运行 `node check.cjs` 检查计时和计数，运行 `node motion.mjs` 重新生成两个视角的动作帧。包内 README 说明各模块的复用方式。复用 FebruarySea 绘制引擎和人物素材时请保留随包署名和非商业许可。

当前验证范围为桌面浏览器。APK 封装与 Android 真机适配的预计工时见[评估报告第六节](../docs/research/technology/function-cost.md)。
