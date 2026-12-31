# 动小伴｜0.5.4 构建核对与真机验收

[收尾清单](../docs/README.md) · [开发与验收计划](../docs/planning/development-plan.md) · [需求与任务判据](../docs/planning/requirements.md) · [首次偏好 R1–R7](../docs/planning/preference-recommendation.md)

## 复现组内试用版

| 项目 | 核对依据 |
| --- | --- |
| 普通 APK | [1597965](https://github.com/zjh123zs/my-project/blob/15979651e5bf9b438e3fe3dafab2436933e71907/output/MoveMate-0.5.4-ordinary-debug.apk) · `cn.movemate.course` · 0.5.4（9） |
| 配套工程 | [#57 固定源码](https://github.com/zjh123zs/my-project/tree/00df71398fb5184fdad17ef3f2e2f5300e90c693) · [Android 编译说明](https://github.com/zjh123zs/my-project/blob/00df71398fb5184fdad17ef3f2e2f5300e90c693/android/README.md) · [自动化用例](https://github.com/zjh123zs/my-project/blob/00df71398fb5184fdad17ef3f2e2f5300e90c693/tests/training/README.md) |
| 原包 SHA-256 | `c62957808bf95c27eb42d9d18f215fc8b04c3465bdf1ca164f72ab4c69a99f7e` |

可[下载固定版本源码 ZIP](https://github.com/zjh123zs/my-project/archive/00df71398fb5184fdad17ef3f2e2f5300e90c693.zip) 并在解压后的工程根目录执行最后两条命令，或用 Git 在新目录检出源码。Windows 使用 PowerShell，首次同步需要下载依赖，完成编译并安装后再断网测运行。

```powershell
git init MoveMate-054-check
cd MoveMate-054-check
git fetch --depth=1 https://github.com/zjh123zs/my-project.git 00df71398fb5184fdad17ef3f2e2f5300e90c693
git switch --detach FETCH_HEAD
.\gradlew.bat :app:assembleDebug -PmovemateEdition=ordinary
python android/check-apk.py ordinary app/build/outputs/apk/debug/app-debug.apk
```

macOS 和 Linux 将 `.\gradlew.bat` 换成 `./gradlew`，按本机环境选择 Python 3 命令。使用 JDK 25、Android SDK Platform 37.0、Build Tools 36.0.0。输出文件为 `app/build/outputs/apk/debug/app-debug.apk`。不同电脑的调试签名可能不同。如手机提示签名冲突，保留旧数据，在专用测试环境核对。

**12 月 31 日工程复核**　用原构建环境从配套工程重新编译普通版、测试版、普通版，三次签名与隔离检查通过，最后的普通包与上表原包摘要一致。Node.js 24 的训练 17 项、历史与偏好 14 项、个人中心 8 项、周历 5 项共 44 项通过，另有 3 个检查脚本通过。模拟时钟与本地复编结果不能代替另一名成员的真机验收。

## 交叉验收记录模板

复制此表记录每次检查。先填日期、检查人、源码提交号、包名与版本、系统及 WebView 版本、机型、是否断网。按实际情况填写通过、未过或未测。附可复现步骤与脱敏截图，换包后另开一份。

| 检查内容 | 操作及通过条件 | 实测与证据 |
| --- | --- | --- |
| 独立构建与安装 | 未参与打包的成员从源码编译，安装后断网冷启动，能进入训练，普通包无主持面板 | 待填 |
| Q1-1、6 异常和空态 | 用测试副本模拟缺资源，显示重试且无法误启动。空历史和无匹配结果都可正常返回 | 待填 |
| Q1-7、8 选择与预览 | 五位伙伴、跳过、默认时长和当天手选能用。三动作分别试 30、60、120 秒，核对引导节拍。慢放不改变正式计时 | 待填 |
| Q1-2 系统打断 | 自动息屏设为短于 120 秒，完整练一组不触屏。另测暂停、锁屏、切后台和退出确认，检查恢复前不计时、手动继续 | 待填 |
| Q1-3、4 结算 | 准备取消不留记录，正式中断只记有效时长，自然完成只庆祝一次。测试副本模拟保存失败，重试不重复写入 | 待填 |
| Q1-5、9 读写 | 专用测试数据留 11 条，含中断。断网重启保留第一条。取消清空后全保留，确认清空后重启为空，资料与偏好仍在 | 待填 |
| 周历与个人中心 | 同日多组只计一天，中断不打卡，跨日重试归原日。核对当日详情、全部记录、头像取消和称呼保存 | 待填 |
| 修改后的回归 | 独立记录页、分类与日期分组、准备倒计时和动作筛选弹窗在新版实现后再核。另记版本与问题编号 | 待填 |

更多步骤见[资料和打卡检查表](https://github.com/zjh123zs/my-project/blob/00df71398fb5184fdad17ef3f2e2f5300e90c693/docs/design/s5-personal-center.md)。若任一阻断项未解决，登记负责人、修复提交与复测结果，再由组长判断是否可以交给第二轮。组内记录和[正式用户评估](../docs/evaluation/round-two-checklist.md)分开保存。
