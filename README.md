![点击 ChatGPT 回答下方的「完整复制」，在 Obsidian 按 ⌘V 粘贴，再切换角度查看公式、流程图和 SVG 投影的变化](docs/full-copy.gif)

*左侧为 Chrome 扩展本地测试版回放，右侧为 Obsidian 实录。图中自动保存三个角度的功能尚未发布。*

# 单篇阅读 · Answer Bridge

把一条 ChatGPT 网页回答保存为离线网页，或将正文、公式、表格、图片和 SVG 一起粘贴到 Obsidian。

**[下载免费 Chrome 扩展](https://github.com/Xielby/answer-bridge/releases/download/1.1.0/answer-bridge-1.1.0.zip)** · [下载 Obsidian 插件](https://github.com/Xielby/gpt-lecture-paste/releases/download/1.2.0/gpt-lecture-paste-1.2.0.zip) · [图文指南](docs/guide.md) · [English](docs/guide.md#english)

## 快速开始

1. 解压扩展 ZIP。在桌面版 Chrome 120+ 打开 `chrome://extensions/`，开启 **开发者模式**，点击 **加载已解压的扩展程序**，选择含 `manifest.json` 的 `answer-bridge` 文件夹。
2. 刷新 ChatGPT 网页，等回答生成完毕。点击回答下方的 **独立阅读**，即可在新标签页查看或导出离线 HTML。
3. 要粘贴到 Obsidian，先[启用 GPT Lecture Paste](https://github.com/Xielby/gpt-lecture-paste#安装)。点击回答下方的 **完整复制**，在笔记空行按 **⌘V** 或 **Ctrl+V**。

ChatGPT 网页和 Codex App 的原生复制可能遗漏图片、分栏或交互源码。**完整复制** 是扩展添加的按钮。

## 交互图表

发布版可以运行自带完整源码的图表。确认来源可信后，点击 **运行交互**。没有源码时，可用 **记录交互** 保存支持的操作，粘贴后只能回放已记录的状态。

[查看图表示例](docs/guide.md#交互图表) · [下载独立阅读器](https://github.com/Xielby/answer-bridge/releases/download/1.1.0/answer-bridge-reader.html) · [权限与隐私](docs/guide.md#权限与隐私) · [开发与测试](docs/guide.md#开发与测试)

Bingyan Liu · [MIT License](LICENSE)
