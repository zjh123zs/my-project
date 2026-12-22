# 动小伴系统架构草图 V0.3

**2026 年 12 月 22 日　第三阶段设计稿　负责人周景昊**

首版采用 Android WebView 加载随 APK 打包的页面和素材，训练记录和伙伴设置保存在本机。下图用于设计评审，消息桥接和屏幕常亮是拟议实现，尚待开发与真机验证。

[查看高清 PNG](system-v0.3.png)　[查看可编辑 SVG](system-v0.3.svg)

![动小伴架构图。网页端控制训练，原生端处理窗口与生命周期，两端通过消息桥同步状态。本地资源单独加载。](system-v0.3.png)

## 如何读图

| 路径 | 设计与边界 |
| --- | --- |
| 网页与原生通信 | 网页发送 `READY` 后报告活动状态，原生端传回暂停、回前台和返回键事件。消息桥只传控制消息。原生端校验来源、主框架和事件参数，页面重载后重新握手。 |
| 防自动息屏 | 前台播放示范、准备倒计时或正式跟练时，Activity 设置 `FLAG_KEEP_SCREEN_ON`。暂停、退出、结束、离页或进入后台时清除。用户手动锁屏时冻结训练，解锁后由用户手动继续。 |
| 离线加载 | WebView 请求应用本地域的资源，`WebViewClient.shouldInterceptRequest` 将请求交给 `WebViewAssetLoader`。匹配后从 APK 读取并返回响应。未命中时由应用显式处理，避免回退到网络。 |

网页侧的训练状态机统一控制计时、动画和引导次数。准备期取消不留记录，跟练中确认退出保留进度并标记中断，仅自然完成时庆祝一次。设置与记录由网页侧读写，训练记录保留到用户确认清空。

## 真机检查清单

- [ ] 将系统自动息屏时间调至短于 120 秒，连续跟练 120 秒且不触屏。检查训练中屏幕保持点亮，暂停或结束后恢复系统息屏策略。
- [ ] 手动锁屏或切换应用，确认计时、动画和引导次数同步暂停。回前台后先保持暂停，点击继续后恢复，排除暂停时间。
- [ ] 核对目标设备对消息接口的支持，验证页面重载后能重新握手，重复暂停不会重复结算。
- [ ] 断网冷启动并核对示范与伙伴素材。模拟资源缺失和记录保存失败，检查提示、重试以及记录去重。

## 依据

- [产品设计初稿](../product-design.md)和[功能需求清单](../../planning/requirements.md)规定首版范围与验收条件。
- Android 官方文档提供[网页与原生消息通信](https://developer.android.com/develop/ui/views/layout/webapps/native-api-access-jsbridge)、[保持屏幕常亮](https://developer.android.com/develop/background-work/background-tasks/awake/screen-on)和[应用内资源加载](https://developer.android.com/develop/ui/views/layout/webapps/load-local-content)的接口说明。

[返回第三阶段目录](../README.md)
