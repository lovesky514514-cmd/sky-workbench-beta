<p align="center"><img src="icon.png" width="96" alt="SKY Workbench"></p>

<h1 align="center">SKY Workbench 5.0 Beta</h1>

<p align="center">轻量化科研工作台 · 公开测试版</p>
<p align="center"><a href="https://lovesky514514-cmd.github.io/sky-workbench-beta/">在线体验</a> · <a href="https://raw.githubusercontent.com/lovesky514514-cmd/sky-workbench-beta/main/downloads/SKY-Workbench-Phase6.1-Windows-x64.zip">网页 Runtime</a> · <a href="https://raw.githubusercontent.com/lovesky514514-cmd/sky-workbench-beta/main/desktop/SKY-Workbench-Desktop-Windows-x64.zip">桌面 Alpha ZIP</a> · <a href="https://raw.githubusercontent.com/lovesky514514-cmd/sky-workbench-beta/main/desktop/sky-workbench-desktop.exe">桌面 EXE</a> · <a href="https://lovesky514514-cmd.github.io/sky-workbench-web/">官方网站</a> · <a href="https://github.com/lovesky514514-cmd/sky-workbench">4.0 源码</a> · <a href="https://github.com/lovesky514514-cmd/sky-workbench-beta/issues">问题反馈</a></p>
<p align="center"><img src="https://img.shields.io/badge/version-v5.0.0--beta.1-3D5BDB" alt="Version"> <img src="https://img.shields.io/badge/platform-Web%20%2F%20Windows-586579" alt="Platform"> <img src="https://img.shields.io/badge/core-Rust%20%2F%20WASM-586579" alt="Core"></p>

基于 Phase 6.1（`8083363`）的公开测试候选版本。网页优先、本地优先、AI 可选。支持科研项目管理、任务草案、数据分析、科研记忆和基础可视化；安装本地组件后，可读取 COMSOL 6.3 MPH 已保存模型与结果。

## 原生桌面 Alpha（仅供测试）

[下载 EXE](https://raw.githubusercontent.com/lovesky514514-cmd/sky-workbench-beta/main/desktop/sky-workbench-desktop.exe) · [便携 ZIP（推荐）](https://raw.githubusercontent.com/lovesky514514-cmd/sky-workbench-beta/main/desktop/SKY-Workbench-Desktop-Windows-x64.zip) · [完整源码](https://raw.githubusercontent.com/lovesky514514-cmd/sky-workbench-beta/main/desktop/SKY-Workbench-Desktop-Alpha-source.zip) · [桌面验收报告](desktop/DESKTOP-ACCEPTANCE.md) · [SHA-256](desktop/SHA256SUMS.txt)

原生 Rust/egui Windows x64 版本已完成一轮实机验收。EXE 6.95 MiB，便携 ZIP 3.49 MiB。**尚未实现 COMSOL 检测或接口接入，未进行 COMSOL 联调**，不能替代网页配套 Runtime 或 4.0 的科研执行能力。EXE 未签名，仅供测试，不建议用于生产科研任务。

### 桌面端实机截图

| 概览 | 科研草案 |
| --- | --- |
| ![概览](desktop/screenshots/overview.png) | ![科研草案](desktop/screenshots/draft.png) |
| **导热计算** | **数据分析** |
| ![导热计算](desktop/screenshots/heat.png) | ![数据分析](desktop/screenshots/data.png) |
| **模型预览** | **科研记忆** |
| ![模型预览](desktop/screenshots/mesh.png) | ![科研记忆](desktop/screenshots/memory.png) |
| **单位转换** | **软件设置** |
| ![单位转换](desktop/screenshots/units.png) | ![软件设置](desktop/screenshots/settings.png) |

## 网页 Beta 实际运行截图

<p align="center"><img src="screenshots/landing.png" width="92%" alt="5.0 官网入口（Phase 6.1 原始截图）"></p>

| 科研项目 | 科研工作区 |
| --- | --- |
| ![项目首页](screenshots/home.png) | ![科研工作区](screenshots/workspace.png) |
| **工作流** | **数据分析** |
| ![工作流](screenshots/workflow.png) | ![数据分析](screenshots/analysis.png) |

## COMSOL 真实模型读回

以下为 Phase 6.1 在 COMSOL 6.3 build 290 本机读取历史 MPH 文件时的原始截图。均为 READ_ONLY 已保存场值，不代表新版执行了求解或完成独立科学审核。

| Heat：二维稳态传热 | Cooling：三维冷却 |
| --- | --- |
| ![Heat](screenshots/model-Heat.png) | ![Cooling](screenshots/model-Cooling.png) |
| **TDS：二维扩散** | **SOLID：三维拉伸** |
| ![TDS](screenshots/model-TDS.png) | ![SOLID](screenshots/model-SOLID.png) |

<details><summary>科研记忆截图</summary>

![科研记忆](screenshots/memory.png)

</details>

## 使用方式

- 网页：使用电脑浏览器访问在线体验。无需安装 AI 或 COMSOL 即可使用基础功能；手机仅显示电脑访问提示。
- 原生桌面 Alpha：下载便携 ZIP，解压后运行 `sky-workbench-desktop.exe`。无需安装 Runtime；当前不支持 COMSOL。
- 网页配套 Runtime：下载并解压 Windows x64 ZIP，在可信环境中通过 PowerShell 运行 `install.ps1`，再从网页确认启动本地工作台或运行已安装的 `sky-launcher.exe`。此包未签名，包含运行组件与脚本，不是单文件安装程序。
- COMSOL：自行安装并合法授权 COMSOL 6.3，打开本地工作台读取 MPH。当前单文件上限 32 MiB；标量读回限已验证范围。
- 卸载：退出本地 Runtime，在安装目录运行 `uninstall.ps1`；脚本保留项目数据。测试前请备份重要项目，不使用唯一的生产科研数据副本。

## 当前边界

| 功能 | 状态 |
| --- | --- |
| 网页、项目、记忆、分析、任务草案 | 已完成本机浏览器自测 |
| Windows 协议唤醒及项目迁移 | 已完成 Windows 本机自测 |
| COMSOL 6.3 四种历史模型 | READ_ONLY |
| 合成 Heat 示例 | MOCK |
| 新求解、参数回写、独立科学审核、COMSOL 6.4 | NOT_RUN |
| 原生 Rust 桌面版 | [5.0 Alpha 独立测试版](desktop/README.md)，不包含在网页发行包 |

4.0 源码及完整科研执行能力继续保留于主仓库。软件不包含 COMSOL 本体或许可证；与 COMSOL AB 无隶属关系。

## 版本与校验

- Windows 运行包 SHA-256：`3905c229f2ee548d95808494026206b65e3b6f15cbec782df27974485f90287e`
- 原始 Phase 6.1 Pages ZIP SHA-256：`a86a43e0a7cbd6fc2effa24c4acf7542053c4e62a55445b7bc5f8a16e29efc8d`
- 本仓库静态文件在原始发行包基础上调整 Beta 标识、下载入口及缓存版本；增加桌面 Alpha 独立下载及截图。原始截图和二进制未修改。
- 线上部署和新发布入口需另行验收。

报告中 Chrome/Edge/Firefox 的本机回环 gzip 冷启动传输量低于 166 KiB（工作台），不是 GitHub Pages 在线测速结果。
