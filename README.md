# fanqie-desktop

> 一个非官方的番茄小说桌面客户端，支持 macOS / Windows / Linux，基于 Tauri 2 + React 构建，安装包只有几 MB。
>
> ⚠️ **仅供学习与技术研究，严禁商用。使用前请务必阅读 [免责声明](./DISCLAIMER.md)。**

![发现页](./docs/screenshots/home.jpg)

## 功能

### 发现与书架

- **发现页**：推荐、完本、番茄、黑马、热搜、听书、巅峰，以及男频 / 女频高分和新上，共 11 个榜单，走番茄 App 书城；最后一栏「分类」可按官方分类看阅读榜和新书榜
- **搜索**：按书名或作者搜索，优先走 App 搜索接口，失败时回退网页搜索
- **书籍详情**：简介、作者、字数、最新章节和完整目录；从正文返回时停在原来的滚动位置
- **书架**：未登录也能用本地书架；用番茄小说 App **扫码登录**后，同步云书架和阅读进度。「历史」选项卡列出番茄账号的阅读历史，包括没加入书架、只点开过的书
- **离线下载**：在详情页下载整本书（正文、目录和详情），断网也能打开详情页和阅读；连载更新后可以补下新章节。书架的「离线」选项卡集中管理，书卡右上角有离线角标
- **外观**：暖白与炭灰的低饱和配色，可选跟随系统、浅色、深色

| 书籍详情 | 书架 |
| --- | --- |
| ![书籍详情](./docs/screenshots/detail.jpg) | ![书架](./docs/screenshots/bookshelf.jpg) |

### 阅读器

- **正文无章节限制**：走 App 正文接口，拿到的是明文，没有网页版的字体加密，也不受网页版只能看前几章的限制
- **连续章节流**：读到章末直接接上下一章，往上滚自动接上一章，不用手动翻章
- **翻页模式**：一章排成多栏横向翻页，窗口够宽时双页并排，跨章也能连续翻
- **目录抽屉**：左侧滑出目录，可按章节名或序号搜索，不离开阅读页就能跳章
- **书签**：按 `B` 或点顶栏按钮给当前段落加书签，目录抽屉里有书签页，正文左侧标出有书签的段落
- **章内搜索**：`⌘F`（Windows / Linux 为 `Ctrl+F`）打开搜索条，高亮本章全部命中，回车 / Shift+回车逐个跳转
- **秒开翻章**：章节正文有内存和磁盘缓存，并会预取后面几章，翻章不用等接口
- **进度**：记住读到的章节和段落，底栏显示全书进度条，右下角显示第几章与本章进度
- **Aa 阅读设置**：滚动 / 翻页、字号、行距、段距、首行缩进、版面宽度、宋体 / 黑体 / 楷体，以及跟随应用、象牙、纸张、夜间四种阅读主题
- **排版**：段首缩进、两端对齐、标点避头尾，自动清理正文里的多余空白
- **沉浸阅读**：工具栏随滚动自动收起，支持全屏
- **键盘操作**：滚动模式下 ↑ / ↓ 滚动、← / → 切换章节、PageUp / PageDown / 空格翻屏；翻页模式下方向键、PageUp / PageDown 和空格都用来翻页；`F` 切换全屏，`Esc` 退出全屏或返回

| 阅读页 | 阅读设置 |
| --- | --- |
| ![阅读页](./docs/screenshots/reader.jpg) | ![阅读设置](./docs/screenshots/settings.jpg) |

| 目录抽屉 | 翻页模式 · 双页 · 夜间主题 |
| --- | --- |
| ![目录抽屉](./docs/screenshots/toc.jpg) | ![翻页模式](./docs/screenshots/paged-night.jpg) |

### 漫画

- **直接看图**：番茄上的漫画按图片显示，读完一话接着往下滚到下一话
- **一格一屏**：宽度默认「适应屏高」，一格正好占满一屏，随窗口高度缩放；也可以在 Aa 设置里切到窄、中、宽
- **深色界面**：漫画固定用深色界面，画面更集中；无论设置里选滚动还是翻页，漫画都按滚动阅读
- 漫画不支持听书、段评和摸鱼小窗；离线下载只保存图片地址，断网时看不到图片

### 段评

- 每段末尾显示评论数，点开即可查看热门 / 最新段评和楼中回复
- 登录后可以点赞、发段评、回复他人
- 评论里的 `[偷笑]` 等表情代码显示成表情图，配图和动图按比例缩略显示，点击可看原图

![段评](./docs/screenshots/comments.jpg)

### 听书

- **官方音频**：点阅读页顶栏的耳机按钮，从当前段落开始听，用的是番茄官方的音频
- **AI 朗读与真人主播**：音色列表分真人主播和 AI 朗读两组；真人主播只在有声书已录到的章节可用，没录到时会提示换 AI 音色
- **跟读高亮**：滚动模式下高亮正在读的段落；你停在朗读位置附近时自动往下滚，翻去看别处时不打扰
- **连续收听**：读完一章自动接下一章；可调 0.75–3 倍语速，音色和语速下次还记得
- **媒体键**：支持键盘和耳机上的播放 / 暂停、上一章 / 下一章

### 摸鱼模式

- **Windows 任务栏阅读**：在主界面「设置 → 摸鱼正文位置」选择「任务栏左侧」或「任务栏右侧」，下次进入摸鱼时生效。默认「自动」会选择主屏横向任务栏最宽的空白处，显示一行正文。任务栏需保持可见并留有足够空间。macOS 和 Linux 仍使用透明置顶小窗
- **按行阅读**：鼠标放在阅读区域内，滚轮一格走一行。窗口有焦点时也可以按 `↑` `↓`。移出后停止响应，右侧只留一个独立的 `×` 按钮
- **远程显示**：Windows 和 macOS 默认开启摸鱼防截屏。通过远程桌面或串流使用 Windows 时，在主界面「设置」开启「远程显示摸鱼正文」，再进入摸鱼模式。开启后截图和屏幕共享也能看到正文，关闭后重新进入即可恢复防截屏
- **无缝衔接**：从阅读页当前段落进入，点 `×` 或按 `Esc` 回到读到的章节和段落。通过系统关闭小窗也会返回主窗口
- **Windows 托盘与退出**：进入摸鱼后，程序图标移到系统托盘（可能在 `∧` 里），任务栏只保留单行正文和 `×`。点击托盘里的番茄小说图标或按 `Ctrl + Shift + F9` 可返回阅读页，任务栏图标随之恢复。如果页面无响应，将强制关闭小窗，阅读位置可能退回进入摸鱼前的段落
- **老板键**：全局快捷键 `⌥ + Q`（Windows / Linux 为 `Alt + Q`），一键隐藏所有窗口，macOS 上连 Dock 图标一起隐藏，再按一次恢复；与其他软件冲突时可在侧栏「设置」里改成别的组合键或关掉

### 开源与关于

侧栏底部的 GitHub 图标会打开「关于」弹窗，里面有开源地址、问题反馈入口、参考的开源项目和免责声明。

| 深色外观 | 关于 |
| --- | --- |
| ![深色外观](./docs/screenshots/home-dark.jpg) | ![关于](./docs/screenshots/about.jpg) |

## 技术栈

| 层 | 技术 |
| --- | --- |
| 桌面容器 | Tauri 2（系统 WebView + Rust 后端） |
| 前端 | React 18 · TypeScript · Vite 6 |
| UI | Ant Design 5 · Tailwind CSS 3 |
| 状态管理 | Zustand 5 |
| 打包 | Tauri bundler + GitHub Actions（macOS dmg · Windows 安装包 · Linux AppImage） |

## 项目结构

```
fanqie-desktop
├── src-tauri/                # 桌面端后端（Rust）
│   ├── src/lib.rs            # 窗口、外观与前端可调用的命令
│   ├── src/webapi.rs         # 网页端接口：详情、目录、分类、排行
│   ├── src/appapi.rs         # App 端接口：设备注册、签名、正文解密、段评、搜索、听书
│   ├── src/crypto.rs         # SM3 / Simon / Speck / AES 与 x-argus、x-ladon 签名
│   ├── src/account.rs        # 扫码登录、云书架、阅读进度同步
│   ├── src/chapters.rs       # 正文缓存与预取，漫画章节解析为图片清单
│   ├── src/offline.rs        # 整本离线下载
│   ├── src/rank.rs           # 发现页的 App 书城榜单
│   ├── src/store.rs          # 本地书架与设置的 JSON 存储
│   ├── src/moyu.rs           # 摸鱼小窗：透明置顶、防截屏、记住窗口位置
│   ├── src/bosskey.rs        # 全局老板键
│   └── tauri.conf.json
├── src/                      # 前端（React）
│   ├── pages/                # 发现 / 搜索 / 书架 / 详情 / 阅读器 / 摸鱼
│   ├── components/
│   │   ├── Reader/           # 连续章节流、翻页视图、目录抽屉、Aa 设置面板、听书播放条
│   │   ├── CommentDrawer/    # 段评抽屉
│   │   ├── AboutModal/       # 开源与关于
│   │   └── ...               # 布局、书卡、登录弹窗
│   ├── stores/               # Zustand 状态
│   └── services/             # api.ts 统一入口，native.ts 通过 Tauri 命令调用 Rust
├── docs/screenshots/         # README 截图
└── vite.config.ts
```

## 下载安装

到 [Releases](https://github.com/MoYiC6/fanqie-desktop/releases/latest) 下载对应平台的安装包：

| 系统 | 文件 |
| --- | --- |
| macOS（Apple 芯片） | `fanqie-desktop-<版本>-mac-arm64.dmg` |
| macOS（Intel） | `fanqie-desktop-<版本>-mac-x64.dmg` |
| Windows | `fanqie-desktop-<版本>-win-x64.exe` |
| Linux | `fanqie-desktop-<版本>-linux-x86_64.AppImage` |

安装包没有用 Apple / 微软的开发者证书签名，首次打开需要手动放行：

- **macOS**：提示"无法验证开发者"时，在「系统设置 → 隐私与安全性」里点"仍要打开"。如果提示"已损坏，无法打开"，在终端执行 `xattr -cr /Applications/番茄小说.app` 后再打开。
- **Windows**：SmartScreen 拦截时，点"更多信息 → 仍要运行"。
- **Linux**：先给 AppImage 加执行权限：`chmod +x fanqie-desktop-*.AppImage`。

装好之后不用再手动下载新版：应用启动时会检查更新，确认后在后台下载安装，重启即生效（v1.2.1 起）。

## 从源码运行

环境要求：Node.js 18 及以上，以及 [Rust 工具链](https://www.rust-lang.org/tools/install)；Linux 还需要装 Tauri 的系统依赖，见 [官方文档](https://v2.tauri.app/start/prerequisites/)。

```bash
git clone https://github.com/MoYiC6/fanqie-desktop.git
```

```bash
cd fanqie-desktop && npm install
```

开发模式（同时启动 Vite 和桌面窗口，首次会编译 Rust，需要几分钟）：

```bash
npm run dev
```

打包当前平台（产物输出到 `src-tauri/target/release/bundle/`）：

```bash
npm run build
```

推送 `v*` 格式的 tag 会触发 GitHub Actions，在三个平台上分别打包，并自动发布 Release。

## 数据存储

| 内容 | 位置 |
| --- | --- |
| 本地书架、阅读设置 | `<数据目录>/data/*.json` |
| 登录 Cookie | `<数据目录>/data/account.json`，文件权限仅当前用户可读 |
| App 接口设备注册信息 | `<数据目录>/data/device.json` |
| 离线下载的书 | `<数据目录>/data/offline/<书 id>/` |

`<数据目录>` 在 macOS 上是 `~/Library/Application Support/com.fanqie.desktop`，Windows 上是 `%APPDATA%\com.fanqie.desktop`，Linux 上是 `~/.local/share/com.fanqie.desktop`。

从 Electron 旧版升级时，首次启动会自动把旧目录（`fanqie-desktop`）里的书架、阅读设置和设备注册信息拷过来；登录 Cookie 是旧版加密保存的，带不过来，需要重新扫码登录。

## 常见问题

**正文加载失败，日志里出现 `tls handshake eof`？**

首次使用时，App 会向 `i.snssdk.com` 注册设备。部分代理软件的去广告规则会拦截这个域名，导致注册失败。请在代理规则中放行 `snssdk.com`，或临时关闭代理后再试。

## 参考的开源项目

本项目站在以下开源项目的肩膀上，在此致谢：

| 项目 | 许可证 | 用途 |
| --- | --- | --- |
| [Jees996/fanqie-novel-downloader](https://github.com/Jees996/fanqie-novel-downloader) | MIT | `src-tauri/src/appapi.rs`、`src-tauri/src/crypto.rs` 由其 `core/appapi.py` 移植为 Rust，包括设备注册、密钥交换、请求签名和正文 AES 解密流程。原版权声明保留在 [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md) 中 |
| [naiyQAQ/fanqie-assistant](https://github.com/naiyQAQ/fanqie-assistant) | GPL-3.0 | 上述项目的 App 网关签名与加解密算法参考了它的公开实现，本项目间接受益 |

以及构建本项目所依赖的 [Tauri](https://github.com/tauri-apps/tauri)、[React](https://github.com/facebook/react)、[Vite](https://github.com/vitejs/vite)、[Ant Design](https://github.com/ant-design/ant-design)、[Tailwind CSS](https://github.com/tailwindlabs/tailwindcss)、[Zustand](https://github.com/pmndrs/zustand) 等项目。

## 免责声明

本项目是**非官方**第三方客户端，与番茄小说及北京字节跳动科技有限公司无任何关联。本项目不存储、不分发任何小说内容，所有数据均由使用者设备直接向官方服务器请求获得。

本项目仅供个人学习与技术研究，**严禁用于商业用途或批量抓取、传播受版权保护的内容**。使用本项目产生的一切后果由使用者自行承担。请支持正版，支持作者。

完整条款见 [DISCLAIMER.md](./DISCLAIMER.md)。如有侵权，请通过 Issues 联系，核实后将第一时间处理。

## 许可证

[MIT](./LICENSE)
