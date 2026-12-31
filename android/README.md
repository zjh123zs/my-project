# 动小伴 Android Studio 工程 · 0.5.4 本地联调

[个人中心、周历与真机检查清单](../docs/design/s5-personal-center.md)

版本号 9。默认构建普通版。只有显式加参数才构建独立的测试版。0.5.4 用于第五阶段联调，尚未完成第五阶段功能验收。

| 用途 | 根目录执行（Windows 将 ./gradlew 换成 .\gradlew.bat） | 包名 |
| --- | --- | --- |
| 普通版 | `./gradlew :app:assembleDebug -PmovemateEdition=ordinary` | `cn.movemate.course` |
| 经同意的可用性测试 | `./gradlew :app:assembleDebug -PmovemateEdition=study` | `cn.movemate.course.test` |

两个命令都生成 `app/build/outputs/apk/debug/app-debug.apk`，切换前先另存。普通版排除测试脚本、面板和原生导出类。网页版保留测试能力。网页入口中标为 `<!-- study-only -->` 的行只用于测试，勿将普通控件写在这些行。两包本机数据独立，不能跨包检查历史。

用 `python android/check-apk.py ordinary app/build/outputs/apk/debug/app-debug.apk` 检查普通包内容，测试包改用 `study`。可用 Android Build Tools 的 `aapt dump badging` 核对包名，`apksigner verify` 验证签名。按普通、测试、普通依次构建和检查，确认切换后不残留测试功能。独立构建时记录提交号、包名、设备、系统版本和实际结果，按下方步骤另做真机走查。

AndroidX WebKit 1.12.1 从 APK 内加载网页。若本地入口或页面依赖缺失，点“本地资源加载失败，点此重试”重新打开首页。反复失败时请核对安装包。重载会丢失未结算的进度，已保存的记录仍在本机。

在 Android Studio 选择 **File → Open**，打开包含 `settings.gradle` 和 `gradlew.bat` 的 工程根目录。等待 Gradle 同步完成，顶部选择 **app** 和手机或模拟器，点击绿色 ▶。

- 网页与动画在 [prototype/rowing-demo](../prototype/rowing-demo/README.md)。在左侧切换到 Project 视图可直接编辑这些文件。每次运行前，`syncWebAssets` 从这里按白名单同步网页、许可文件和伙伴 PNG，不要修改 build 目录的副本。
- 原生入口在 [MainActivity.java](../app/src/main/java/cn/movemate/course/MainActivity.java)，清单在 [AndroidManifest.xml](../app/src/main/AndroidManifest.xml)，构建参数在 [app/build.gradle](../app/build.gradle)。
- 包名 `cn.movemate.course`，最低 Android 8.0，目标 API 35。程序只加载 APK 内的页面和动作素材，未声明网络、相机或麦克风权限。请使用已更新的系统 WebView。

## 安装与走查

将 APK 传到手机，在文件管理器中打开并按系统提示安装。若手机限制安装来源，仅为打开该文件的应用临时允许，装完关闭。若同名包签名冲突，先保留旧数据并核对旧包来源，卸载会删除本机记录。

1. 首次选择伙伴并完成或跳过两题偏好，也可从欢迎页直接跳过。个人中心修改头像、昵称及称呼，保存后回到首页。重新启动，确认资料仍在。
2. 首页选择动作，试三档时长、半速预览和重新示范。划船可切换三视角。三秒准备期间点结束并确认，应回到暂停的预览页、解除常亮且不生成记录。点继续预览后才重新播放。
3. 选择 30 秒侧抬腿，跟练中切后台再返回，应保持暂停。手动继续后自然完成，应显示 30 秒、10 次引导，庆祝一次。引导次数来自播放节拍。
4. 再开一组，中途结束。点周历今天看两条记录，只有完成的一组计入打卡。在个人中心点「全部训练记录」，查看按时间倒序保留的历史。只用空白测试设备验证清空，取消时保留数据，确认后重开仍为空，伙伴、偏好和个人资料保留。
5. 如遇问题，记录机型、Android 与 WebView 版本、动作、时长、操作过程和实际结果。桌面模拟不能覆盖手机锁屏与系统返回行为。

## 构建与签名

使用 JDK 25（与 Gradle 守护进程设置一致）、SDK Platform 37.0 和 Build Tools 36.0.0。工程使用 Android Gradle Plugin 9.2.1 和 Gradle 9.7.1。首次构建需要获取插件依赖。SDK 路径由 Android Studio 写入本机 local.properties，Gradle 发行包地址使用腾讯镜像。

在项目根目录用 PowerShell 执行 `.\gradlew.bat :app:assembleDebug`，得到 `app/build/outputs/apk/debug/app-debug.apk`。也可执行 `.\android\build.ps1`，脚本从 Gradle 的 `output-metadata.json` 读取版本和文件名，默认输出到 `output/MoveMate-0.5.4-ordinary-debug.apk`。加 `-Edition study` 输出到 `output/MoveMate-0.5.4-study-debug.apk`，保留其他版本。

本机如有 `tmp/movemate-test.jks`，调试版沿用原测试签名。没有该文件时使用本机 Android 默认调试签名。不同签名不能直接覆盖安装，注意保留原有记录。调试密钥不随源码分发，不用于发布。

[动作渲染引擎声明与许可](../prototype/rowing-demo/ATTRIBUTION.txt)
