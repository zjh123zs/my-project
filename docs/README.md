# 动小伴｜第五阶段收尾清单

2026 年 12 月 31 日 · 第 3 组　[项目首页](../README.md) · [分工讨论 #50](https://github.com/zjh123zs/my-project/issues/50) · [进度计划](planning/schedule.md) · [最终提交清单](../reports/README.md)

**当前状态**　0.5.4 已供组内试用，尚未定稿。1 月 2 日前要让另一位成员独立构建并完成真机验收，同时确认第二轮参与者和试走结果。两项都完成后再安排正式测试。

## 先选对版本

| 要做的事 | 使用哪一份 |
| --- | --- |
| 在手机上重现组员反馈 | [0.5.4 普通包](https://github.com/zjh123zs/my-project/raw/15979651e5bf9b438e3fe3dafab2436933e71907/output/MoveMate-0.5.4-ordinary-debug.apk) · [APK 提交 1597965](https://github.com/zjh123zs/my-project/commit/15979651e5bf9b438e3fe3dafab2436933e71907)。该提交只新增安装包 |
| 从源码独立构建 | [源码 00df7139](https://github.com/zjh123zs/my-project/tree/00df71398fb5184fdad17ef3f2e2f5300e90c693) · [说明](https://github.com/zjh123zs/my-project/blob/00df71398fb5184fdad17ef3f2e2f5300e90c693/android/README.md) · [草稿 #57](https://github.com/zjh123zs/my-project/pull/57)。与手机上的普通包核对包名、版本和功能 |
| 复核构建方案 | [#52](https://github.com/zjh123zs/my-project/pull/52) 是 0.5.3 的普通版与测试版分离草稿。#57 已包含这套方案，审查时避免重复合入 |
| 查老版本、原型与设计 | [三阶段原型](design/README.md) · [首轮测试载体](evaluation/README.md) · [四、五阶段设计交接](design/figma-prototype/s4-s5/MoveMate-S4-S5-设计交接.md) |

**待审文档**　[#48 首轮汇总](https://github.com/zjh123zs/my-project/pull/48) · [#55 第二轮空表](https://github.com/zjh123zs/my-project/pull/55) · [#56 进度补录](https://github.com/zjh123zs/my-project/pull/56)。#56 只补 12 月 29 日的时间线。#55 尚无招募实数。#48 保留部分待核字段，引用时注明口径。

## 交叉验收前

| 谁牵头 | 当前还要做什么 | 可交接的结果 |
| --- | --- | --- |
| 周景昊 | 处理记录页、准备提示和筛选弹窗。核对构建说明、架构图和选定版本 | 源码提交号、普通 APK、版本差异、同版截图和[检查结果](../tests/README.md) |
| 郝诗佳 | 用手机对照设计，独立构建并断网试用。若参与打包或设备不满足条件，由未参与出包的蒋会芃接替 | 设备和版本、离线结果、界面差异。保留 IA、HTA、原型图、来源和许可 |
| 谭华斌 | 与周一起核对三动作九组合、锁屏和恢复、取消与中断、历史异常及保存重试 | 实现位置、复现步骤、预期与实测、修复后的回归结果 |
| 蒋会芃 | 补 0.5.4 试用意见，核实首轮载体和第二轮预约。按 T1–T4 组织组内试走 | 在 #50 报确认数、候补数、缺口与试走问题。名单和填好的记录表仅私下保管 |

## 0.5.4 反馈如何验收

[郝诗佳的华为手机试用](https://github.com/zjh123zs/my-project/issues/50#issuecomment-8208438117)和[谭华斌的 Redmi Note 14 Pro 试用](https://github.com/zjh123zs/my-project/issues/50#issuecomment-8210536884)均建议修改后再定。以下是[已采纳的界面修改](https://github.com/zjh123zs/my-project/issues/50#issuecomment-8211415074)，仍待实现和复测。这两次走查不计入正式用户样本。

| 优先处理 | 修改后怎样检查 |
| --- | --- |
| 当天与全部训练记录改为独立页面 | 周历进当天，个人中心进全部，返回各自来源。全部记录按日期分组，按完成或中断筛选后条目和总天数仍正确 |
| 准备倒计时与取消入口 | 无提示能分辨准备和跟练。取消准备回到原动作和时长，无记录。跟练后提前结束能查到中断，不打卡 |
| 「全部动作」旁的筛选弹窗 | [已确认具体入口](https://github.com/zjh123zs/my-project/issues/50#issuecomment-8212039580)。核对样式、触控与返回，取消筛选不会改变原选择或误启动训练 |

次要调整包括放大伙伴预览、显示结算动作名和精简重复说明。按[既定范围](https://github.com/zjh123zs/my-project/issues/50#issuecomment-8175397573)保留五位伙伴，暂缓月度统计、贴纸和新角色。若更换安装包，另记版本与提交号，重跑受影响项。

## 接下来按什么顺序交接

1. **12 月 31 日至 1 月 2 日**　核对[验收表](../tests/README.md)、[首轮与第二轮证据](evaluation/README.md)和[问题编号](planning/iteration-requirements.md)。影响训练、保存或离线启动的问题先修复并复测。组长确认采用的包和脚本。
2. **1 月 3–4 日**　按[第二轮执行单](evaluation/round-two-checklist.md)对另一批真实目标用户定量测试。组内目标为 4 名正式、1 名候补，每人先约 1 名。实际人数与任务分母按记录填写。
3. **1 月 5–6 日**　复测高影响问题，留同页前后图与实际数据。按[技术报告框架](../reports/technical-report-outline.md)合稿，无法验证的效果注明局限。
4. **1 月 7–10 日**　按[交付清单](../reports/README.md)核对五类成果、签字、压缩包和学习通回执。
