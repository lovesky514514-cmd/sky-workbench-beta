# SKY Workbench 5.0 Beta

轻量化科研工作台 · 公开测试版

[官方网站](https://lovesky514514-cmd.github.io/sky-workbench-web/) · [4.0 源码](https://github.com/lovesky514514-cmd/sky-workbench) · [问题反馈](https://github.com/lovesky514514-cmd/sky-workbench-beta/issues)

本仓库专用于 SKY Workbench 5.0 Beta 的测试版分发与网页工作台部署。发行基线为 Phase 6.1（8083363）。

**发布状态：正在准备部署。** 静态网页、Windows x64 运行包及实机截图待上传，在线体验尚未开放。

## 技术与范围

- Rust / WebAssembly，网页优先、本地优先，AI 可选。
- 科研项目、任务草案、科研记忆、数据分析及可视化。
- COMSOL 6.3 四类历史 MPH 已保存模型和结果的真实只读验证（READ_ONLY）。
- 新求解、参数回写、独立科学审核及 COMSOL 6.4 尚未验证。
- Windows 运行包未签名；用户须自行安装并合法授权 COMSOL。

SKY Workbench 4.0 的源码及科研执行能力保留在主仓库；原生 Rust 桌面版独立研发，不包含在此次 Beta 中。
