# 动小伴｜技术调研与功能评估

## 第二阶段 · 功能实现与成本评估 · 谭华斌

[评估正文](function-cost.md) · [报告 PDF](../../../output/pdf/功能实现与成本评估-谭华斌.pdf) · [第二版手绘草图](figures/training-flow-sketch-v2.jpg) · [跟练流程图](figures/rowing-flow.svg)

首版按 3 个动作、1 只伙伴、本地存储估算。网页开发、自测和联调回归共需 **40–62 人时**。APK 封装预计 **4–6 人时**，Android 真机适配预计 **4–10 人时**，合计交付 **48–78 人时**。只保留 1 个动作可节省 4–6 人时。八项可选功能单独估算。

[后拉划船 Demo 源码 ZIP](../../../prototype/rowing-demo-source.zip) 完整解压后，直接用 Chrome 或 Edge 打开 `rowing-demo/index.html`。包内 README 附复用说明。在该目录用 Node.js 24 执行 `node check.cjs` 测试计时计数，执行 `node motion.mjs` 重新生成动作帧，无需另装依赖。

| 评审内容 | 查看位置 |
| --- | --- |
| 动作数量、工作量与排期 | PDF 第 1 页对比 1、3、5 个动作的投入 |
| 实现难度、技术风险与简化方案 | PDF 第 2–3 页，按需求编号逐项列出 |
| 草图修订 | PDF 第 4 页对照手绘稿与横向流程图，可回看[第一版草图](figures/training-flow-sketch.jpg) |
| 单动作验证 | PDF 第 5 页展示后拉划船的预览、跟练和保存结果 |
| APK 封装与 Android 真机适配 | PDF 第 6 页和评估正文第六节列出分项工时、设备假设、风险和简化方案，均待实施 |
| 关键依赖与中途退出规则 | 评估正文第五节比较只保留完成记录和另存中断记录两种做法 |

目前已在桌面浏览器验证后拉划船。默认准备 3 秒、跟练 20 秒，共 10 次节拍引导。多动作切换仍处于设计阶段，首批动作数量、中断记录和完成反馈待小组结合调研结果确认。

## 第一阶段 · 材料索引

[返回四项分工表](../../planning/team-roles.md)

## 初步功能清单 · 谭华斌

《核心交互技术可行性评估》由谭华斌提交，附运动引导流程草图。

- [提交记录](https://github.com/zjh123zs/my-project/pull/3)
- [Markdown 原稿](submission.md)
- [运动引导流程草图](figures/training-flow-sketch.jpg)
- [PDF 原稿](../../../output/pdf/核心交互技术可行性评估-谭华斌.pdf)
- [组长评价](https://github.com/zjh123zs/my-project/pull/3#issuecomment-7799378676)

## 技术可行性分析 · 蒋会芃

《整体项目技术可行性分析》由蒋会芃提交，判断首版技术路线能否支撑整体项目按期交付。

- [Markdown 原稿](feasibility.md)
- 组长核实状态待确认
