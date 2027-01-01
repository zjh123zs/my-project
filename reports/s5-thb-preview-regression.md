# 动小伴 0.5.4 预览版训练回归记录

2027 年 1 月 1 日 · 谭华斌 · Redmi Note 14 Pro（澎湃 OS 3，Android 16）

[任务 #50](https://github.com/zjh123zs/my-project/issues/50) · [PR #60](https://github.com/zjh123zs/my-project/pull/60) · [Preview 2 基线 4f00c9b](https://github.com/zooeyq/my-project/commit/4f00c9b7b60f8321d8fa3d270be0fa0a00aeb5d5) · [Preview 5 安装包](../output/MoveMate-0.5.4-preview.5.apk)

**结论**　Preview 2 在跟练中退回桌面，隔一段时间再打开，出现页面重新加载、当前进度丢失。Preview 4 按相同路径复测，返回时停在暂停页，进度和剩余时间保留。Preview 5 调整了触屏焦点，真机复测确认「继续训练」按钮的橙色外圈已消失。

## 真机走查与证据

| 版本与场景 | 操作和预期 | 实际观察 |
| --- | --- | --- |
| Preview 2 · 准备与中断 | 后拉划船准备时取消，应回到原预览且不记一组。正式开始后结束，应在「已中断」中找到，不增加打卡天数 | 测试者未报告异常。截图可见准备倒计时、退出确认、当日记录和全部记录 |
| Preview 2 · 记录与打卡 | 由周历查看当日记录，再从个人中心查看全部记录，核对组数与天数 | 当日页显示完成 2 组、中断 5 组，历史页显示共 7 组、累计打卡 1 天。截图只证明当时的页面状态 |
| Preview 2 · 后台恢复 | 跟练途中返回桌面，保留最近任务，稍后再进入。应暂停并保留剩余时间 | 返回后页面刷新，进度丢失。系统日志在 19:25:19 记录了 LOW_MEMORY 回收，未能确认与本次操作一一对应 |
| Preview 4 · 同路径复测 | 返回桌面后再进入，检查进度、剩余时间与继续按钮 | 进度及剩余时间保留，继续训练按钮出现橙色外圈。未单独确认这次是否发生进程回收 |
| Preview 5 · 触屏恢复 | 触屏开始训练，回桌面再切回，预期暂停且按钮无橙色外圈 | 真机复测通过，返回后「继续训练」按钮无橙色外圈 |
| 主动划掉最近任务 | 重新打开后观察页面 | 测试者反馈仍进入暂停页。保留当前行为，未将划掉任务视为结束训练 |

其余走查项目未收到异常反馈。9 张截图按组内材料保留，未附原图。11 条记录断网重启、120 秒常亮及独立构建等项目仍按[交叉验收表](https://github.com/zjh123zs/my-project/blob/a4c5b828a391940d2bb0405681a9639402c41971/tests/README.md)单列，不以截图或自动化结果代替。以上为组内走查，不计入第二轮用户样本。

## 修改位置与边界

- [app.js](../prototype/rowing-demo/app.js) 的 checkpoint 在开始、暂停和训练推进约每 5 秒时保存动作、时长、已过时间及本组 ID。恢复时保持暂停，手动继续后才计时。若来不及收到暂停事件，只能恢复到最近一次成功写入的进度。
- [storage.js](../prototype/rowing-demo/storage.js) 的 readProgress 校验进度并排除已入库的 ID。[companion.js](../prototype/rowing-demo/companion.js) 启动时恢复未完成的一组。取消准备或结算后清除进度。存储不可用时无法保证重启恢复，未保存的结算结果仍需在当前页面重试。
- app.js 的 releaseTouchFocus 在触屏操作后释放主按钮焦点。键盘操作仍保留焦点提示。

## 自动化与构建复核

Node.js 24.18.1，在 Asia/Shanghai 和 America/New_York 下分别运行同一套用例，各 76 项通过，0 失败、0 跳过。计时、集成、可用性三个检查脚本均通过。

| 测试范围 | 回归结果 |
| --- | --- |
| [原有联调](../tests/training/integration-054.test.cjs) | 后拉划船、站姿提踵、站姿侧抬腿各 30、60、120 秒，模拟后台 30 秒后手动继续，九组均排除后台时间，按完整节拍计数。跨年保存重试仅写一条，保留原完成日期 |
| [新增恢复与焦点测试](../tests/training/recovery.test.cjs) | 15 项通过。覆盖九组合进程重建模拟、准备恢复后重新倒数、正常返回与重建状态对照、漏收暂停事件及重复恢复、异常或已结算进度、触屏和键盘焦点 |

在工程根目录通过 PowerShell 复跑。构建使用 JDK 25 和 Android SDK 37。

~~~powershell
node --test "tests/training/*.test.cjs"
node prototype/rowing-demo/check.cjs
node prototype/rowing-demo/check-integration.cjs
node prototype/rowing-demo/check-usability.cjs
.\gradlew.bat :app:assembleDebug -PmovemateEdition=ordinary -PlocalPreview=true -PpreviewRevision=5
python android/check-apk.py ordinary app/build/outputs/apk/debug/app-debug.apk
~~~

随附包 cn.movemate.course.preview5（0.5.4-preview.5）签名及普通版隔离检查通过。包内 app.js、companion.js、session.js、storage.js 与本地构建源码逐字节一致。与 Git 提交版本对比时，storage.js 和 session.js 仅有换行符差异。预览版之间数据独立。

随附 APK 的 SHA-256 为 ad2f570a609a24fc921a699ab67f35d37605d126f7aab5162ed41f734dd3cd9c。
