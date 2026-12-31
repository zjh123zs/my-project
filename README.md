# 动小伴（MoveMate）｜人机交互技术课程大作业

**第 3 组 · 2026 年 12 月 31 日 · 0.5.4 组内试用中，待交叉验收**

[下载 0.5.4 普通 APK](https://github.com/zjh123zs/my-project/raw/15979651e5bf9b438e3fe3dafab2436933e71907/output/MoveMate-0.5.4-ordinary-debug.apk) · [配套源码 #57](https://github.com/zjh123zs/my-project/pull/57) · [编译与安装](https://github.com/zjh123zs/my-project/blob/00df71398fb5184fdad17ef3f2e2f5300e90c693/android/README.md) · [真机检查表](tests/README.md)

> 从源码复现 0.5.4 时请检出 [`00df7139`](https://github.com/zjh123zs/my-project/tree/00df71398fb5184fdad17ef3f2e2f5300e90c693)。存放 APK 的分支只新增了安装包。12 月 31 日核对的 [main 快照](https://github.com/zjh123zs/my-project/blob/d72f781131ca6bf2014f57c54c1f8fb756a2dd9d/app/build.gradle) 默认生成 0.5.2 测试版。

| 我要做什么 | 从这里开始 |
| --- | --- |
| 查成员分工、待办与交接顺序 | [收尾清单](docs/README.md) · [组内讨论 #50](https://github.com/zjh123zs/my-project/issues/50) · [进度计划](docs/planning/schedule.md) |
| 对照原型、修复和验收 | [设计交接](docs/design/figma-prototype/s4-s5/MoveMate-S4-S5-设计交接.md) · [迭代依据](docs/planning/iteration-requirements.md) · [开发与验收](docs/planning/development-plan.md) |
| 准备两轮评估材料 | [评估索引](docs/evaluation/README.md) · [第二轮执行单](docs/evaluation/round-two-checklist.md) |
| 整理课程提交包 | [五类成果与时间表](reports/README.md) · [技术报告七章分工](reports/technical-report-outline.md) |

<details>
<summary>查看早期规划、原型和历史版本</summary>

[Android 0.5.1 调试包](output/MoveMate-0.5.1-debug.apk) · [安装与构建](android/README.md) · [交互与架构验证](docs/design/s3-integration.md) · [IA 与 HTA V1.1](docs/design/s3-review/README.md)

[产品设计初稿 V0.1](docs/design/product-design.md)　[系统架构草图 V0.3](docs/design/architecture/README.md)　[第三阶段分工与交接](docs/design/README.md)

以下为第三阶段任务归档。

- [郝诗佳](docs/design/tasks/prototype.md)负责页面结构、HTA 和可点击原型。
- [谭华斌](docs/design/tasks/technical-review.md)核对动作素材授权、工时、设备及实现风险。
- [蒋会芃](docs/design/tasks/usability-test.md)准备首轮用户测试脚本、匿名记录表和预约。
- 周景昊已整理产品设计初稿和系统架构草图，后续负责范围复核及验收。

[第二阶段成果与验收记录](docs/research/users/README.md) · [用户需求分析与产品定位](docs/research/users/s2-needs.md) · [首版范围确认表](docs/planning/s2-scope.md) · [D4 决策记录](docs/meetings/2026-12-19-d4.md)

[规划文档导航](docs/planning/README.md) · [成员分工](docs/planning/team-roles.md) · [进度计划](docs/planning/schedule.md)

</details>

## 一、项目基本信息

- 课程名称：人机交互技术
- 课程代码：06029202
- 指导教师：马勇
- 学期：2026—2027学年第一学期
- 项目小组：第3组
- 项目主题：健康第一
- 项目名称：动小伴（MoveMate）
- 小组选题日期：2026年12月15日
- 交付形式：Android APK 安装包、完整源码和运行说明
- 参考产品：Miko
- 项目组长：周景昊
- 项目成员：周景昊、郝诗佳、谭华斌、蒋会芃
- 提交截止：2027年1月10日

## 二、项目简介

动小伴是一款以“健康第一”为主题的原创轻运动应用，参考了 Miko 的运动引导与陪伴方式。

动小伴面向希望在学习间隙活动一下的大学生，优先考虑宿舍桌边等共享空间，兼顾其他场所。
用户可按体力、空间和时间选择动作，静音跟练，中断后也能查看已完成的部分。
首版选定后拉划船、站姿提踵、站姿侧抬腿，每项可选 30 秒、60 秒或 120 秒。伙伴首页提供 3 个动物形象和 2 个原创卡通形象，支持改昵称和跳过设置。

项目遵循以用户为中心的设计理念，通过用户研究、
交互设计、系统实现、可用性评估和迭代优化，
完成一个完整的人机交互系统开发周期。

## 三、项目设计目标

- 降低用户参与日常运动的门槛。
- 通过用户可选的运动伙伴提供情感化陪伴。
- 通过游戏化交互提升运动积极性。
- 提供清晰、友好的运动引导与反馈。
- 通过真实用户评估持续优化系统体验。

## 四、0.5.4 试用范围

| 范围 | 当前行为 | 还要检查 |
| --- | --- | --- |
| 伙伴、选动作、看示范（FR-01 至 FR-03） | 五位伙伴，三种站姿动作，三档时长，支持跳过设置和手动改选 | 首次进入、动作筛选、示范与计时参数是否一致 |
| 跟练、结果、历史（FR-04 至 FR-06） | 准备取消无记录，跟练中断保留记录，完成并保存后自动打卡 | 后台与锁屏、失败重试、清空确认、跨天及同日去重 |
| [首次偏好与推荐](docs/planning/preference-recommendation.md) | 时长带出默认值，环境调整推荐顺序与频次，全部动作仍可选 | 改选、跳过、恢复默认、次日轮换 |
| 周历和个人中心 | 可查当天明细和累计天数，编辑个人资料及伙伴对自己的称呼 | 入口可发现性、头像选择与取消、重新打开后保留资料 |

[需求清单](docs/planning/requirements.md)保留完整候选项。按[组内定稿范围](https://github.com/zjh123zs/my-project/issues/50#issuecomment-8175397573)，本轮沿用五位伙伴，不增设单独签到或贴纸系统。伙伴点击反馈只做原型。月度统计暂缓。功能是否通过以同一版本的[验收记录](tests/README.md)为准。

## 五、第一阶段分工与交付

[第一阶段进度与分工表](docs/planning/team-roles.md)记录每项成果、组长反馈及后续处理。[进度计划](docs/planning/schedule.md)列出阶段验收和用户研究安排。

| 序号 | 交付物 | 负责人 | 截至 12 月 17 日 |
| --- | --- | --- | --- |
| 1 | [项目名称与立项说明 V0.3](docs/planning/project-proposal.md) | 周景昊 | 已提交，项目定名动小伴（MoveMate） |
| 2 | [Miko 轻运动 App 竞品分析报告](docs/research/competitor/Miko轻运动App竞品分析报告.docx) | 郝诗佳 | 已提交、[已评价](https://github.com/zjh123zs/my-project/commit/87f112bc6cf5c126b3c9bb20ca0766064644efdd#commitcomment-215807555)，验收通过 |
| 3 | [初步功能清单](docs/research/technology/submission.md) · [运动引导草图](docs/research/technology/figures/training-flow-sketch.jpg) | 谭华斌 | 已提交、[评价通过](https://github.com/zjh123zs/my-project/pull/3#issuecomment-7799378676)，技术建议已采纳 |
| 4 | [整体项目技术可行性分析](docs/research/technology/feasibility.md) | 蒋会芃 | 已提交、[已评价](https://github.com/zjh123zs/my-project/pull/7#issuecomment-7807115658)，验收通过 |

## 六、项目阶段计划

| 阶段 | 时间 | 主要任务 | 状态 |
| --- | --- | --- | --- |
| 阶段一 | 12.16—12.17 | 项目立项与竞品分析 | 已完成（12 月 17 日） |
| 阶段二 | 12.18—12.19 | [用户研究与需求分析](docs/research/users/README.md) | 已完成，12.19 确认定位与首版范围 |
| 阶段三 | 12.21—12.23 | 交互设计与高保真原型 | [原型与设计材料](docs/design/README.md)，已通过 |
| 阶段四 | 12.24—12.25 | 第一轮可用性评估 | [六场汇总 #48](https://github.com/zjh123zs/my-project/pull/48) 待合入，单列各载体证据 |
| 阶段五 | 12.26—01.02 | 系统开发与功能实现 | 0.5.4 试用中，独立构建与离线验收待完成 |
| 阶段六 | 01.03—01.06 | 第二轮可用性评估与迭代 | 待核实预约与试走结果，验收通过后开始 |
| 阶段七 | 01.07—01.10 | 成果整理与最终提交 | 未开始 |

## 七、第一阶段任务反馈

### 郝诗佳 · Miko 竞品分析报告

[组长评价](https://github.com/zjh123zs/my-project/commit/87f112bc6cf5c126b3c9bb20ca0766064644efdd#commitcomment-215807555)肯定了独立体验和改进建议。后续可结合报告中的姿势限制、加练撤销和累计显示问题，了解学生在课间及宿舍的实际需求。

### 谭华斌 · 初步功能清单

谭华斌在[《核心交互技术可行性评估》](docs/research/technology/submission.md)中梳理了动作列表、动作讲解、准备倒计时、跟练、暂停、退出和运动总结。

> **组长评价 · 通过**　调研扎实，节拍引导和实际动作计数的区别讲得很清楚，技术建议已采纳。草图连线有些交叉，建议把主流程横向排齐，讲解和退出分支放在两侧，让画面更清楚、美观。

[查看提交记录](https://github.com/zjh123zs/my-project/pull/3) · [查看原始草图](docs/research/technology/figures/training-flow-sketch.jpg) · [查看组长反馈](https://github.com/zjh123zs/my-project/pull/3#issuecomment-7799378676)

### 蒋会芃 · 整体项目技术可行性分析

[组长评价](https://github.com/zjh123zs/my-project/pull/7#issuecomment-7807115658)肯定了内容的完整性，建议补充个人分析。报告判断首版有条件可行，主要风险是素材制作、真机适配和 8 天开发期，尚未进行真机实测。详见[技术材料索引与审阅建议](docs/research/technology/README.md)。

## 八、首版技术方案

组长周景昊确定交付可安装的 Android APK。2026 年 12 月 17 日，组长采纳谭华斌的[技术方案](docs/research/technology/submission.md)。

- **界面与打包**　用 HTML、CSS、JavaScript 开发交互页面，由 Android WebView 加载本地资源并封装为 APK。
- **动作与伙伴**　使用 FebruarySea 二维 SVG 人物演示动作。运动伙伴采用 AI 辅助制作、人工复核的本地动画素材，负责待机和庆祝反馈。
- **训练控制**　准备和跟练使用倒计时，按预设节拍提示剩余引导次数。退到后台或锁屏自动暂停，返回后手动继续。首版不调用摄像头，不判断实际动作次数或质量。
- **离线使用**　训练记录和设置保存在本机，核心流程离线运行，首版不设账号和云同步。

第三阶段使用 Figma 设计原型。Android 容器使用 Java 和 AndroidX WebKit 1.12.1，按[架构草图 V0.3](docs/design/architecture/README.md)接入本地资源和消息桥。

## 九、工程入口

```text
my-project/
├── README.md
├── docs/
│   ├── planning/
│   ├── research/
│   │   ├── competitor/
│   │   ├── technology/
│   │   └── users/
│   ├── design/
│   ├── evaluation/
│   └── meetings/
├── app/                     Android 工程和原生入口
├── android/                 构建脚本和说明
├── gradle/                  Gradle Wrapper 配置
├── src/                     早期预留目录
├── assets/
├── output/                  归档 APK 与 PDF
├── prototype/rowing-demo/   交互页面和动画源码
├── tests/training/          自动化用例
└── reports/
```

研究资料按[竞品分析](docs/research/competitor/)、[技术调研](docs/research/technology/)和[用户研究](docs/research/users/)分类存放。

## 十、开发与运行说明

0.5.4 的源码与 APK 取用方式见页首。以下是早期版本的入口，供追溯原型和测试版差异。

验收时核对实际包名。普通包为 `cn.movemate.course`，`cn.movemate.course.test` 仅供受控测试。旧版[调试包](output/MoveMate-0.5.1-debug.apk)供对照。详见[构建环境与真机走查](android/README.md)。桌面浏览器可直接运行[网页原型](prototype/README.md)。验收时由另一名成员独立复现，检查离线跟练、暂停恢复和记录保存。

## 十一、团队协作规范

1. 每位成员及时更新个人任务进度。
2. 保存真实调研、设计、开发及测试记录。
3. 代码开发采用Git进行版本管理。
4. 重要功能修改通过团队讨论后实施。
5. 每个阶段结束后进行成果汇总与验收。
6. 尊重知识产权，不直接复制参考产品的代码与素材。
7. 不伪造用户研究及可用性测试数据。
8. 公开仓库仅收录可公开的资料。原始问卷、录音、联系方式、学号和签名保存在受限空间。

## 十二、最终交付成果

按[最终交付核对表](reports/README.md)检查打包版本，以下勾选项只表示提交前的验收状态。

- [ ] 完整项目源代码
- [ ] 可安装、可运行的 Android APK
- [ ] README及运行环境说明
- [ ] 四份独立文献综述
- [ ] 五分钟项目Demo视频
- [ ] 总体技术报告
- [ ] 第一轮可用性评估记录
- [ ] 第二轮可用性评估记录
- [ ] 系统迭代与改进记录
- [ ] 四份个人工作报告及签字

---

本项目仅用于人机交互技术课程学习与实践。

2026—2027学年第一学期 · 第3组
