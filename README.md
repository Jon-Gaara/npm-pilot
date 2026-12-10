# npm-pilot

你的 npm 依赖管理驾驶舱 —— 一个基于 Tauri 的桌面端 npm 包管理工具。

![Tauri](https://img.shields.io/badge/Tauri-2.x-24C8DB?logo=tauri&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![Rust](https://img.shields.io/badge/Rust-1.97+-DEA584?logo=rust&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-green)

## ✨ 功能特性

- **本地项目 / 全局环境双模式** —— 既可管理单个项目的 `package.json` 依赖，也可管理系统全局安装的 CLI 工具包，并在欢迎页提供最近打开项目快捷入口
- **内置三套视觉主题** —— 提供 **深邃石墨蓝**、**清爽极简浅色**、**暖曜黑钛** 三套主题，支持顶栏一键轮换与设置中心预览切换，自动持久化记忆
- **设置中心与 npm 目标源管理** —— 默认读取本机 `.npmrc` 环境源，支持一键切换 npm 官方主站、淘宝 / 腾讯 / 华为镜像或自定义私服 URL；默认仅对软件内查询与安装注入 `--registry`（不污染系统配置），也可按需一键同步写入系统全局 `.npmrc`
- **SemVer 2.0 精确版本比较与防降级** —— 严格比较语义化版本号与预发布标签，支持升级到 `wanted` 或 `latest` 并标记 `major` 跨大版本升级，避免镜像同步滞后导致本地高版本被误报或误降级
- **安装、卸载与批量操作** —— 支持指定版本号、`dependencies` / `devDependencies` / `--no-save` 与 `--save-exact` 默认偏好；支持单包及批量升级/卸载与可配置的卸载二次确认
- **筛选、排序与实时统计** —— 侧边栏展示全部依赖、可更新版本与 Major 跨版本实时计数徽标；顶栏支持实时搜索及按名称 / 版本跨度 / 依赖类型排序
- **实时终端日志与环境维护** —— 流式展示 npm 命令输出（可在设置中控制是否自动展开）；设置中心提供 Node / npm / 全局 prefix 路径诊断、一键复制路径以及清理 npm 缓存

## ⌨️ 快捷键

| 快捷键 | 功能 |
|--------|------|
| `Ctrl / ⌘ + K` | 聚焦包名搜索框 |
| `Ctrl / ⌘ + R` | 重新检查当前模式下的依赖更新 |
| `Ctrl / ⌘ + I` | 打开「安装新包」抽屉 |
| `Ctrl / ⌘ + ,` | 打开 / 关闭设置中心 |
| `Esc` | 关闭当前弹窗或抽屉 |

## 🛠️ 技术栈

| 层 | 技术 |
|----|------|
| 桌面框架 | [Tauri 2](https://tauri.app/) |
| 前端 | React 19 + TypeScript |
| 状态管理 | Zustand |
| 样式 | Tailwind CSS 4 |
| 后端 | Rust (tokio, serde) |

## 📦 环境要求

- Windows 10 / 11 或 macOS 12+（Apple Silicon / Intel 通用）
- [Node.js](https://nodejs.org/) (>= 18) + npm
- [Rust](https://www.rust-lang.org/) (stable)
  - Windows 需安装 [Visual Studio Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/)（C++ 工作负载）
  - macOS 需安装 Xcode Command Line Tools（`xcode-select --install`）

## 🚀 开发

```bash
# 安装前端依赖
npm install

# 启动开发模式（热重载）
npm run tauri dev
```

## 🔨 构建安装包

```bash
npm run tauri build
```

构建产物位于 `src-tauri/target/release/bundle/`：
- Windows：`nsis/*.exe`（安装程序）、`msi/*.msi`（企业部署包）
- macOS：`dmg/*.dmg`（通用磁盘映像）、`macos/npm-pilot.app`

> **macOS 首次打开提示**：由于开源 Release 构建未进行 Apple 付费公证签名，若 macOS 提示“无法验证开发者”或“已损坏”，拖入 `/Applications` 后在终端执行一次以下命令即可正常打开：
> ```bash
> xattr -cr /Applications/npm-pilot.app
> ```

## 🧪 测试

```bash
# 前端单元测试（Vitest）
npm run test

# Rust 单元测试
cd src-tauri && cargo test
```

## 📁 项目结构

```
npm-pilot/
├── src/                      # 前端 (React + TypeScript)
│   ├── components/           # UI 组件（欢迎页、工作台、表格、抽屉、设置中心）
│   ├── stores/               # Zustand 状态管理（项目、依赖、设置、终端、UI）
│   ├── hooks/                # 自定义 hooks（日志流、快捷键）
│   ├── utils/                # SemVer 2.0 版本比较工具
│   └── types/                # TypeScript 类型定义
├── src-tauri/                # 后端 (Rust)
│   ├── src/commands/         # Tauri 命令（环境、项目、查询、安装、卸载、配置、脚本白名单）
│   └── src/npm.rs            # npm 进程流式执行封装
└── ...
```

## 🔒 安全

- **严格输入白名单校验** —— 包名、版本号与自定义 Registry URL 均经过严格字符校验（拒绝空白及 shell/cmd 特殊元字符），配合参数数组调用，防范命令注入
- **安装脚本安全确认与白名单管理** —— 安装/升级前自动检测 `preinstall` / `install` / `postinstall` 生命周期脚本并弹窗确认，支持在设置中心可视化查看、新增与移除用户级 `allow-scripts` 白名单
- **严格 CSP** —— 窗口启用 `default-src 'self'` 内容安全策略

## 📄 许可证

[MIT](LICENSE)
