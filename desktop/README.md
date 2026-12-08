<p align="center"><img src="icon.png" width="80" alt="SKY Workbench"></p>
<h1 align="center">SKY Workbench Desktop 5.0 Alpha</h1>
<p align="center">原生 Rust 科研工作站 · 仅供测试</p>

**测试发行声明：本版本仅供技术验证与自愿试用，不是正式生产版本。** 不建议用于唯一的科研数据副本或生产科研任务。软件二进制版本仍为 `5.0.0-dev.3`，本次为 Alpha 验收候选，未重新编译或修改已验收的 EXE。

## 下载

- [Windows x64 EXE](https://raw.githubusercontent.com/lovesky514514-cmd/sky-workbench-beta/main/desktop/sky-workbench-desktop.exe) — 6.95 MiB，直接运行。
- [Windows x64 便携 ZIP](https://raw.githubusercontent.com/lovesky514514-cmd/sky-workbench-beta/main/desktop/SKY-Workbench-Desktop-Windows-x64.zip) — 3.49 MiB，推荐下载，解压后运行 EXE。
- [完整验收源码 ZIP](https://raw.githubusercontent.com/lovesky514514-cmd/sky-workbench-beta/main/desktop/SKY-Workbench-Desktop-Alpha-source.zip) — 含 Cargo.lock、测试、截图、日志。
- [验收报告](DESKTOP-ACCEPTANCE.md) · [SHA-256](SHA256SUMS.txt) · [许可证](LICENSE)

EXE 未签名，可能触发 Windows 安全提示。请核对下载来源及 SHA-256，不要关闭系统安全保护。现有便携包和源码 ZIP 原样保留以便复验；内置旧 README 的开发状态以本页及本次验收报告为准。

## 实测范围

| 项目 | 结果 |
| --- | --- |
| Rust 工作区测试 | 32 项通过 |
| 解析导热 | +8000 W/m²，中点 333.15 K |
| CSV 拟合 | 斜率 2，截距 1，R²=1 |
| 窗口就绪中位数 | 244.22 ms（未清系统文件缓存） |
| 空闲工作集中位数 | 101.53 MiB，未达到 50 MiB 目标 |
| 实机环境 | Windows 11 x64，150% DPI |

支持基础项目管理、科研草案、解析导热、CSV 分析、OBJ 线框预览、科研记忆和单位转换。无需配置 AI 即可启动。**原生桌面版尚未开发 COMSOL 自动检测或适配接口，也未进行 COMSOL 联调**；MPH 读回、商业求解与真实物理场验证均未实现；100%/125% DPI、物理断网启动、完整记忆恢复与崩溃恢复尚未验收。解析结果不等同于商业求解或独立科学认证。

## 实际运行截图

| 概览 | 科研草案 |
| --- | --- |
| ![概览](screenshots/overview.png) | ![科研草案](screenshots/draft.png) |
| **导热计算** | **数据分析** |
| ![导热计算](screenshots/heat.png) | ![数据分析](screenshots/data.png) |
| **模型预览** | **科研记忆** |
| ![模型预览](screenshots/mesh.png) | ![科研记忆](screenshots/memory.png) |
| **单位转换** | **设置** |
| ![单位转换](screenshots/units.png) | ![设置](screenshots/settings.png) |

[网页 Beta](../README.md) · [4.0 源码](https://github.com/lovesky514514-cmd/sky-workbench) · [反馈问题](https://github.com/lovesky514514-cmd/sky-workbench-beta/issues)

原生桌面 Alpha 与网页 Beta 的本地 Runtime 是不同产品，不应互相替换。4.0 科研执行权威不变。
