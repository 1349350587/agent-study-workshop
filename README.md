# Agent 学习工坊 · Android P0

这是一个可以离线阅读的 Android 应用。当前提供 12 个路线模块和 1 个完整章节。打开「今日学习」里的「Python 异步编程」，可以从学习目标读到实验、自测和解析。切换小节时保存位置，点击「完成本章」后更新进度。回顾已完成的章节会从头打开，并保留完成标记。

[开发规格](Agent学习App-开发实施规格.md) · [设计规范](UI设计规范.md) · [验收记录与截图](docs/P0验收.md)

## 本地开发

开发机使用 Node.js 22.22.2、npm 10.9.7 和 JDK 21。首次下载依赖和 Android 构建工具需要联网。项目已包含 Android 工程，无需再次执行 `cap add`。

```sh
nvm use
npm ci
npm run dev
```

使用未安装当前 Node 版本的 nvm 环境时，先在项目根目录执行 `nvm install`。如本机 npm 默认镜像不可达，可用 `npm ci --registry=https://registry.npmjs.org/`。默认配置即可预览。可按需复制 `.env.example` 为 `.env.local` 并修改首页标题。所有前端环境变量都会打包进客户端，请勿存储 API 密钥。

浏览器预览把进度存在当前来源的 localStorage，和手机数据相互独立。离线使用请安装 APK。

## Android 构建

| 工具 | 版本 |
| --- | --- |
| JDK | 21，实测 21.0.11 |
| Gradle Wrapper / Android Gradle Plugin | 8.13 / 8.13.0 |
| Android SDK | compileSdk 36、targetSdk 36、minSdk 26 |
| Android SDK Build Tools | 35.0.0 |
| Capacitor Android / SQLite 插件 | 8.5.2 / 8.1.1 |

macOS 下先配置 JDK 和 SDK。其他系统按实际安装路径设置环境变量。以下命令假设已安装 SDK Command-line Tools。

```sh
export JAVA_HOME="$(/usr/libexec/java_home -v 21)"
export ANDROID_HOME="$HOME/Library/Android/sdk"
export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"
sdkmanager "platform-tools" "platforms;android-36" "build-tools;35.0.0"

npm run check:content
npm test
npm run android:debug
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

`android:debug` 会按顺序执行内容校验、类型检查、Vite 打包、Capacitor 同步和 Gradle 的 `assembleDebug`。如果使用 Android Studio，先运行 `npm run android:sync`，再打开 `android/`。每次修改网页或课程都要重新同步。包名为 `cn.agentstudy.workshop`，调试签名仅用于开发和试用。

## 修改课程

1. 在 `src/content/catalog.json` 登记模块和章节，保持 ID 稳定。修改内容时递增目录和对应章节的版本号。
2. 新建 `src/content/lessons/<章节ID>.md`，按[示范章节](src/content/lessons/py-async.md)的格式使用二级标题分节。标题和独占一行的三条连字符是保留分隔符。最后一节用分隔符把自测和解析分开。
3. 代码围栏标记为 python、typescript、ts、sql 或 text。注明输入、依赖、运行方法、预期输出。正文禁用 HTML、图片和链接。应用不会执行示例代码。
4. 执行 `npm run check:content`。脚本检查目录结构、版本、ID、文件关联、小节、解析及代码围栏。示例结果仍需在电脑上核对。

## 代码与存储

- `src/ui` 提供页面、底部导航、主题、Markdown 与代码阅读组件。
- `src/domain` 提供课程解析、Pinia 状态、进度统计与续读选择。
- `src/storage` 负责 SQLite 连接、迁移、课程目录同步和小节进度。数据库为应用私有目录下的 `agent_studySQLite.db`。当前仅保存课程元数据和学习进度，无密钥或用户账户。关闭系统自动备份，卸载会清除数据。
- `schema_migration` 独立记录应用数据库版本。每个迁移批次与版本登记同事务写入。内容更新按 ID 更新元数据，保留进度。时间采用 UTC，续读位置采用从 0 开始的小节序号。
- `tests` 包含规格要求的迁移、业务与组件测试。迁移测试使用 Node 内置 SQLite，设备插件另行验收。

P0 仅提供阅读与自测。题库、面试、错题显示当前状态。「我的」提供学习统计。掌握度等待正式测验数据。后续按开发规格实施 P1 题库和考试、P2 课程扩充、P3 模型与本地密钥设置、P4 备份和深色模式等功能。
