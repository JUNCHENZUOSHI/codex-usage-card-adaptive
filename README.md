# Codex Usage Card Adaptive

横竖布局适配与维护 · [Brantley Han](https://github.com/JUNCHENZUOSHI)

**macOS 正式版 v1.0.0 · UI 55**　[下载安装包](https://github.com/JUNCHENZUOSHI/codex-usage-card-adaptive/releases/tag/v1.0.0)

在 Codex 桌面客户端侧栏查看 5 小时和每周剩余额度。宽侧栏横排，窄导航条竖排。空间不足时简化或隐藏，悬停查看重置时间。可用数据取决于账户和客户端。

![横排示例](preview.png)

<details><summary>竖排与悬停详情</summary>

![竖排示例](vertical.png)

</details>

预览使用模拟数据。已通过 Chromium 离线布局测试，包括横竖切换、收起恢复、单额度和双额度。此版本尚未在真实客户端中验证安装、额度读取或重启。客户端改版可能导致失效。

## 安装前请阅读

这是非官方插件，与 OpenAI 无隶属关系。基于 Codex Usage Card macOS 0.9.4 修改，保留原作者 Codex Usage Badge contributors 的 [MIT 许可](LICENSE)。

- 需要已登录的 macOS 客户端和 Node.js 24+（安装脚本优先查找内置版本）。
- 插件会注册用户后台任务，与原版共用安装目录，安装将替换原插件。首次启动可能自动退出并重启客户端一次，请先保存工作。
- 插件通过本机调试端口 127.0.0.1:39222 接入界面。本机其他进程可能通过此端口访问客户端。请勿转发端口。辅助程序未经 Apple 公证，请勿关闭系统安全保护。详见[安全说明](SECURITY.md)。

## 使用

1. 在上方下载页选择名称以 CodexUsageCard-Adaptive 开头的 ZIP，核对 SHA-256 后完整解压。
2. 双击「安装.command」，完成后按 ⌘Q 完全退出客户端，再从原图标启动。
3. 如未显示，运行「诊断.command」。请勿公开原始日志或账户信息。
4. 要移除插件，运行「卸载.command」，然后重启客户端。

## 本地测试

在已安装 Playwright 和 Chromium 的环境中运行 `node check.cjs`。脚本使用模拟侧栏并重新生成预览图。

## 网页版扩展

Chrome 扩展位于 [`web-extension`](web-extension)。在 `chrome://extensions` 开启开发者模式后，选择「加载已解压的扩展程序」。当前网页版扩展为 0.1.8，样式参考桌面客户端。网页版用量接口属于内部接口，可能随网页版本变化。
