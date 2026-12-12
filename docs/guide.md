# 单篇阅读使用指南

[返回首页](../README.md) · [下载扩展](https://github.com/Xielby/answer-bridge/releases/latest) · [安装 Obsidian 插件](https://github.com/Xielby/gpt-lecture-paste#安装)

## 找到「完整复制」

等回答生成完毕，在原生操作图标下方找到扩展添加的这一排按钮。**完整复制** 在最左边，每次复制一条回答。

![Chrome 中回答下方新增的完整复制、独立阅读和记录交互按钮](chrome-copy.png)

## 网页图片和 SVG

下图展示同一条示例回答粘贴前后的效果。左栏是 [NASA 的地球照片](https://images.nasa.gov/details/as17-148-22727)，右栏是 SVG 入射角示意图。

| Chrome 中的回答 | Obsidian 阅读视图 |
| --- | --- |
| ![网页照片和矢量示意图并排显示](chrome-media.png) | ![粘贴后保留了分栏、图片、图注和公式](obsidian-media.png) |

复制提示会列出已保存、低清和缺失的图片。图片链接过期、需要登录或不允许跨域访问时，回到原页点 **重新采集**。也可在独立阅读页选择 **补入图片** 或 **替换图片**，再重新复制。更新插件后，旧笔记里的低清位图仍需重新采集。

![复制结果中网络图片和矢量图各保存一张，无低清或缺失图片](chrome-receipt.png)

## 交互图表

| Chrome 中的原图 | Obsidian 中的预览 |
| --- | --- |
| ![带夹角滑块的单位向量图](chrome-angle.png) | ![图表上方的运行交互和源码按钮](obsidian-angle-preview.png) |

**附带源码时**，确认来源可信后点击 **运行交互**。下图展示拖动滑块时向量、投影和内积的变化。可[下载交互示例和源码](https://github.com/Xielby/answer-bridge/releases/download/1.1.0/answer-bridge-examples.zip)，解压并打开 `example.html` 试用。

![Obsidian 中拖动夹角滑块，内积从正数变为零，再变为负数](obsidian-slider.gif)

**没有源码时**，Answer Bridge 1.1.0 支持先点 **记录交互**，操作图表并确认计数增加，再停止记录并点 **完整复制**。只能回放成功记录的状态，部分控件可能只保留外观。依赖服务器计算的图表仍需打开原网页。如果有完整的本地 HTML 文件，可在独立阅读页选择 **补充 HTML**。

## 独立阅读

点击 **独立阅读**，在新标签页用目录定位小节、检查资源或查看原图。右上角可以 **复制到 Obsidian**、保存离线 HTML 或下载 Markdown。再次粘贴会替换当前内容，请先保存。

![独立阅读页的目录、可交互向量图和复制到 Obsidian 按钮](reader-demo.png)

## 安装与更新

扩展通过 GitHub Releases 免费分发。解压后保留 `answer-bridge` 文件夹，Chrome 会从这个位置加载扩展。更新时用新版文件替换旧文件，在 `chrome://extensions/` 的扩展卡片上点击重新加载，再刷新 ChatGPT 网页。

- **只复制一部分**。在同一条回答中选中文字，右键选择 **单篇阅读 · 复制选中内容**。只选取组件的一部分可能丢失布局或交互。
- **离线查看**。双击已导出的 HTML 即可查看。也可以把笔记拖入[独立阅读器](https://github.com/Xielby/answer-bridge/releases/download/1.1.0/answer-bridge-reader.html)。打印为 PDF 时只保留当前画面。
- **内容过大**。建议把较长的回答分段复制。单张图片上限约 8 MB，图片总量约 24 MB，单个组件解压后上限为 32 MB。

## 权限与隐私

扩展在 `chatgpt.com`、`*.oaiusercontent.com` 和 `*.oaistatic.com` 上运行内容脚本。它使用剪贴板写入和右键菜单权限，另可从 `images.openai.com` 下载回答图片。保存图片时可能再次请求原始地址。扩展不申请浏览历史或剪贴板读取权限。

点击复制、独立阅读或记录交互时，扩展处理所选回答。阅读页可能在当前标签的会话存储中保留最近一次导入。扩展没有使用统计，不向 AI 服务发送内容。交互源码在限制联网的沙箱中运行。导出文件可能包含原始图片、源码和附件链接，分享前请检查。

## 开发与测试

使用 Node.js 22+ 和 Python 3.9+，在仓库根目录运行以下命令。

```sh
npm ci --ignore-scripts
npm run build
PLAYWRIGHT_BROWSERS_PATH="$PWD/.browsers" npx playwright install --no-shell chromium
npm test
```

构建输出在 `dist/`。测试使用临时 Chromium 配置和本地示例，会读写测试剪贴板。

## English

[Download Answer Bridge](https://github.com/Xielby/answer-bridge/releases/latest), unzip it and load the extracted folder in Chrome's developer mode. Reload ChatGPT. Choose **独立阅读** for the standalone reader or **完整复制** to paste a single response into Obsidian with [GPT Lecture Paste](https://github.com/Xielby/gpt-lecture-paste). The homepage GIF uses a local test build. Version 1.1.0 requires manual recording for supported controls without portable source code.
