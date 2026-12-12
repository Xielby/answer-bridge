# 单篇阅读 · Answer Bridge 1.1.0

在 ChatGPT 网页中保存**一条完整回答**。可以在独立标签页阅读、导出离线 HTML，或粘贴到 Obsidian。支持公式、表格、代码、分栏、SVG、图片及能取得源码或记录状态的交互组件。

[下载 Chrome 扩展 1.1.0](https://github.com/Xielby/answer-bridge/releases/download/1.1.0/answer-bridge-1.1.0.zip) · [全部版本和示例](https://github.com/Xielby/answer-bridge/releases) · [配套 Obsidian 插件](https://github.com/Xielby/gpt-lecture-paste/releases/latest)

## 快速开始

1. 下载上面的扩展 ZIP，解压到固定位置。在桌面版 Chrome 120 或更高版本打开 `chrome://extensions/`，开启「开发者模式」，点击「加载已解压的扩展程序」，选择含 `manifest.json` 的 `answer-bridge` 文件夹。请保留该文件夹。
2. 刷新 ChatGPT 网页。等目标回答生成完毕，在回答下点击 **独立阅读** 查看，或选择 **完整复制**。
3. 如果要粘贴到 Obsidian，请先启用 [GPT Lecture Paste 1.2.0](https://github.com/Xielby/gpt-lecture-paste/releases/tag/1.2.0) 或更高版本，在笔记空行按 ⌘V 或 Ctrl+V。

ChatGPT 网页和 Codex App 自带的复制功能可能省略图片、多栏布局和交互组件。扩展的「完整复制」需要在 Chrome 的 ChatGPT 网页执行，每次采集一条回答。它无法从剪贴板还原没有复制到的资源，也不直接读取 Codex App。

This Chrome extension captures one ChatGPT web response at a time. Download the release ZIP, unzip it, enable Developer mode at `chrome://extensions/` and load the extracted `answer-bridge` directory. Refresh ChatGPT. Choose **独立阅读** to open the reader or **完整复制** to copy into Obsidian with GPT Lecture Paste 1.2.0 or later.

Bingyan Liu · [MIT License](LICENSE)

## 1.1.0 图片更新

请回到网页版原回答，再点一次 **完整复制** 或 **独立阅读**。旧笔记中缩小过的位图无法通过更新自行恢复。新版仍可使用 GPT Lecture Paste 1.2.0。

- 直接保留常见 UTF-8、百分号编码和 Base64 编码的 SVG。处理矢量图片时会检查活动内容及外部引用，保留原有文字、渐变、路径和局部引用。需要过滤时会给出提示。
- 在同一张图提供多个尺寸时优先尝试较高清的版本。图片随原有分栏和容器缩放，保留图片的裁剪方式及位置。打开阅读页，将指针移到图片卡片上，点 **查看原图** 可查看未裁剪的图片。可放大至 2 倍或 3 倍，按 Esc 返回，多图时可左右切换。
- 复制提示和阅读页左下角的资源清单按图片位置统计。矢量图只统计作为图片嵌入的 SVG。其他原生 SVG 几何元素随图形组件保留。网络图片、引用图标、画面替代或低清、缺失分开计数，低清表示图片本身的像素宽度小于显示需求。
- 临时网络错误会自动重试一次。遇到未取得的资源，可在 ChatGPT 原页的提示中选择 **重新采集**。也可以在独立阅读页点 **补入图片** 或 **替换图片**，选择本地图片后重新保存网页或复制笔记。缺少来源图标时仍保留引用文字。普通的图片打开、收藏和分享按钮不当作交互图表。
- 如果资源本身需要登录、链接过期、跨域访问被拒绝或外部资源不可用，可能仍需手动补图。图片恢复与提取交互脚本分开处理，画布可以只包含当前画面。

## 先试一个例子

下载并解压 [演示文件](https://github.com/Xielby/answer-bridge/releases/download/1.1.0/answer-bridge-examples.zip)，打开 `example.html`。在“内积与夹角”一节点击 **运行交互**，拖动蓝色端点或滑块到 90°，内积会变为 0.000。点击 **复制到 Obsidian**，在笔记空行按 ⌘V，切换到阅读视图后可以再次运行。最后一节是操作回放，可以点击 **换算** 和 **复位** 体验区别。另附可独立打开的图表 HTML 源码。

阅读页可以在明亮、深色、跟随系统之间切换。原图和独立 HTML 保留自己的配色。示例图表按系统外观切换，手动改变阅读页主题时，图表可能保留原来的外观。

## 日常使用

1. 在 Chrome 打开 ChatGPT 网页，等目标回答输出完毕。安装前就打开的页面请先刷新一次。
2. 点击该条回答下方的 **独立阅读**。新标签页只展示这一条回答。在窄窗口中点击左上角的侧栏图标展开目录。
3. 或者点击 **完整复制**，在 Obsidian 笔记的空行按 ⌘V。移开光标，或切换到阅读视图。正文和主要数学公式可以直接编辑，复杂图形作为 gpt-widget 代码块保存在笔记中。
4. 也可以点击 Chrome 工具栏的书本图标，或打开单独的[独立阅读器](https://github.com/Xielby/answer-bridge/releases/download/1.1.0/answer-bridge-reader.html)，直接按 ⌘V。再次粘贴会替换本页。导入前请保存需要保留的内容。支持拖放 Markdown 文件。
5. 页内按 / 搜索，按 Esc 关闭弹窗。在 Aa 菜单里选择浅色、深色或系统外观，调整字号和页宽。点击 **复制到 Obsidian** 右侧的箭头可以保存交互网页、下载 Markdown 或打印。PDF 仅保存当前画面。

如果只需要局部内容，请在一条回答内选中文本，右键选择 **单篇阅读 · 复制选中内容**。选区只含部分组件时可能丢失布局或交互逻辑。普通 Markdown 与原生复制按钮只携带它们实际复制的内容。

## 交互与资源

- **运行交互** 表示带有可尝试运行的 HTML。请确认来源可信后点击。源码在沙箱内打开，网络、外部脚本、表单和扩展接口都受到限制。可通过「源码」按钮另存文本。阅读器可把受支持的滑块、选择和勾选值带入重新导出的网页或笔记。画布内部变量和第三方应用的完整运行状态无法通用地保存。
- **记录交互** 适用于网页中可识别的普通按钮、滑块、单选框和下拉框。先点击记录，在同一回答的图表中操作，每次稍停约半秒，确认计数增加，停止后再复制。回放只覆盖记录到的状态，滑块按近似记录点回放。最多记录 100 个状态或约 12 MB。页面刷新后记录会消失。
- **需核对** 表示有资源或交互逻辑未取得。点击左下角的资源状态查看原因。对缺失的组件，可以在对应位置点击 **补充 HTML** 提供包含完整脚本与数据的本地文件，然后重新复制或保存。没有记录到的原始交互不会根据题目内容猜测生成。
- **支持范围** 包括正文、标题、常用列表、链接、公式、表格、代码、内嵌图像、常见分栏、SVG、原生折叠、可访问的独立 HTML 组件。可复制的画布仅保留当前图。受限嵌入、后台计算、未加载或受登录保护的资源、第三方框架内部状态、外部媒体和部分附件可能仍需原页面。此时不能保证离线复现。没有缺失提示也无法证明网页从未提供给扩展的内容已经保存。
- 阅读页与 Obsidian 的公式引擎和字体有差异。扩展使用页面结构识别回答，若网页改版请先核对正文首尾。单个图片建议不超过 8 MB，图片总量约 24 MB，单个组件解压后不超过 32 MB。大型网页建议分段复制。

## 本机安装与更新

- **Chrome** 解压后把 answer-bridge 文件夹放在固定位置。在 chrome://extensions/ 开启开发者模式，选择「加载未打包的扩展程序」，指定含 manifest.json 的 answer-bridge 目录。已经加载的目录请勿移动或删除。更新后在扩展卡片点击重新加载，并刷新 ChatGPT 网页。
- **Obsidian** 将插件包中的 main.js、styles.css 和 manifest.json 放入目标仓库的 .obsidian/plugins/gpt-lecture-paste 文件夹，在「第三方插件」中开启 GPT Lecture Paste。已经启用的旧版本需要关闭再开启一次或重启 Obsidian。其他普通笔记和原有命令保持可用。
- **独立网页** 可直接双击。它已经包含依赖、公式字体和代码高亮，不需要安装扩展才能查看已导出的回答。

## 权限和隐私

扩展的内容脚本只在 chatgpt.com 及 oaiusercontent.com、oaistatic.com 的授权页面中运行。1.1.0 附加请求 https://images.openai.com/* 用于后台下载回答图片，不向这个域名注入内容脚本。升级时 Chrome 可能要求确认新增站点权限。扩展需要写入剪贴板和添加右键菜单。它不申请全站访问、浏览历史或读取系统剪贴板的权限。手动粘贴时只处理此次粘贴的数据。

仅在指定回答上点击按钮或主动记录时采集内容。为保存图片，扩展可能再次请求原资源地址。在授权的图片域名上，后台仅下载限量的图片数据，不发送登录凭据。对正文已加载的其他 HTTPS 图片，只尝试浏览器允许的跨域读取，不新增这些域名的浏览权限。组件沙箱仍然禁止联网。没有远程分析服务和外部 AI API。扩展阅读页会在当前标签的会话存储可用时保存最近一次导入，便于刷新后恢复。请及时下载需要长期保留的内容。

笔记和 HTML 可能包含原始内容、图片、源码和具时效性的附件链接。分享前请检查文件。仅运行你信任的源码。

## 开发与测试

使用 Node.js 22 或更高版本及 Python 3.9 或更高版本。在仓库根目录执行以下命令。

```sh
npm ci --ignore-scripts
npm run build
PLAYWRIGHT_BROWSERS_PATH="$PWD/.browsers" npx playwright install --no-shell chromium
npm test
```

构建产物包括 `dist/answer-bridge/`、可安装的 ZIP 和独立阅读页。第三方许可随包附带。测试向临时 Chromium 配置加载扩展，使用本地生成的示例，不需要登录 ChatGPT。测试会执行一次剪贴板读写。

Chrome 扩展通过 GitHub Releases 分发。独立阅读无需安装 Obsidian，也无需 API 密钥。
