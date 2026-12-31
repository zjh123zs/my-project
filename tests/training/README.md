# 训练流程自动化回归

从仓库根目录执行（Node.js 24，无需安装依赖）：

```sh
node --test tests/training/stability.test.cjs tests/training/lead.test.cjs tests/training/week.test.cjs tests/training/center.test.cjs
node prototype/rowing-demo/check.cjs
node prototype/rowing-demo/check-integration.cjs
node prototype/rowing-demo/check-usability.cjs
```

- `fixture.cjs`：提供独立的模拟 DOM、可控时钟、消息桥、内存存储及失败注入；不读取真实用户记录。
- `stability.test.cjs`：按用户可操作路径验证训练、退出、结果保护和记录字段；每个用例使用独立环境。
- `lead.test.cjs` 覆盖历史兼容、错误保护、偏好与推荐。
- `week.test.cjs` 验证跨年、时区、夏令时和同日去重。
- `center.test.cjs` 验证个人中心、称呼、日详情、保存重试、清空与打卡反馈。

本组测试验证 JavaScript 行为，不等同于实机触摸、WebView、锁屏常亮、Android 生命周期或 APK 离线验收。

第四阶段的 `docs/design/s4-review-probes.cjs` 是旧行为复现脚本，应在其基准提交 `070ed41` 上运行（脚本本身收录于后续技术评审提交）。其断言预期旧版故障，不再作为 S5 通过判据。S5 的 N1、N2、H3、H4 以本目录回归测试为准。
