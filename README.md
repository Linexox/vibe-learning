# Vibe Learning

想学什么，写一句话。AI 回答你的时候，会一边讲一边把背后的道理画成一张图：有哪几样东西、它们怎么连、背后是哪条规律。看懂了图，你就能自己往下推。

它在自己的电脑上运行，可选择 Claude Code、Codex 或 Oh My Pi。

![首页：写一句想学的](docs/images/home.png)

![一步步翻的图：每页出一个变化，讲它的话就画在旁边](docs/images/step.png)

![翻到最后，整张图连起来](docs/images/answer.png)

## 能做什么

- **每个回答一张 AI 自己画的图**。图上写真名字（术语），每个跟一句大白话。讲的是有先后的事，图会一页一页翻：每页出一个变化，讲它的那句话就画在旁边，像老师在白板上边讲边画。
- **哪段没看懂，选中它接着问**。问答挂在旁边的备注里，备注还能展开成一整页，里面再选中再问。
- **记着你一路是怎么问下来的**。左边的目录、顶上的地图，重点的页可以标颜色。
- **复述**：想看看自己是不是真懂了，用自己的话讲一遍。AI 把你讲的画出来，和正确的对比，改掉想错的地方。改好的图可以收进首页的「思维模型」。
- **都在你自己的电脑上**：学习记录存在本机，提问使用所选模型的登录和额度。

## 启动和选择后端

首页提问框上方、学习页顶栏均显示当前回答工具和模型。点开可选 Codex、OMP 或 Claude Code，从列表选择模型并保存。下一次提问立即生效，设置保存在当前服务；「使用默认模型」跟随该工具的配置。

在包含本文件的仓库目录运行。需要 Node.js 18 以上和一个可单独运行的 CLI。Codex 使用支持 `exec --json`、`mcp list --json` 和功能开关的版本。OMP 指 [Oh My Pi](https://github.com/can1357/oh-my-pi)。先在各自的 CLI 配置模型与登录。

```sh
node serve.mjs backend codex
node serve.mjs
```

学习页默认在 http://127.0.0.1:4178/ 。输入问题、划词追问和复述均在网页内进行。用 `node serve.mjs backend omp` 或 `node serve.mjs backend claude` 切换；下一次开题或提问即生效。单独运行 `node serve.mjs backend` 查看选择，`node serve.mjs stop` 停止服务。

- **Windows 11**：PowerShell 可直接运行上述命令。使用原生 CLI 可执行文件；路径未加入 PATH 时可设置 `VIBE_LEARNING_CODEX_BIN`、`VIBE_LEARNING_OMP_BIN` 或 `VIBE_LEARNING_CLAUDE_BIN` 为绝对路径。也可以把 OMP 的官方二进制放入仓库 `local/bin/omp.exe`。
- **Ubuntu / niri Wayland**：在克隆好的仓库里执行 `bash install.sh`，会为当前用户安装应用菜单入口。菜单引用当前仓库，移动仓库后重新运行。桌面用 `xdg-open` 或 `gio open` 打开浏览器。在 SSH 中可用 `VIBE_LEARNING_NO_OPEN=1 node serve.mjs` 后台启动，再用 SSH 本地转发访问同一端口。调试用 `node serve.mjs run`。
- **macOS**：同样可以从仓库运行。原有 Claude 应用图标安装流程见 `setup.mjs`。
- **模型与数据**：默认使用 Claude。持久选择保存在学习数据根目录的 `settings.json`。未在网页保存前，启动服务时的 `VIBE_LEARNING_BACKEND` 优先。网页保存的后端和模型优先于启动环境；`VIBE_LEARNING_CODEX_MODEL` 和 `VIBE_LEARNING_OMP_MODEL` 可选。使用 `VIBE_LEARNING_HOME`、`VIBE_LEARNING_PORT` 自定义数据目录和端口。

## Codex 和 OMP 参考课件

打开已有学习项目，在对应的 `~/.vibe-learning/<项目>/materials.json` 列出课件。项目目录名就是网页 URL 的第一段。路径可以是绝对路径，也可以相对这个项目目录。

```json
["课件/第1讲.pdf", "课件/课堂笔记.md"]
```

服务在每次提问前提取这些文件的正文并交给选定的模型。支持 UTF-8 TXT、Markdown、带文字层的 PDF。PDF 需要 PATH 中的 `pdftotext`（Ubuntu 软件包为 `poppler-utils`），自动标注页码；扫描件需先 OCR。每项目最多 8 个文件，合计最多 75000 字符。课件内容随请求发给该后端配置的模型服务。

Codex 使用只读沙箱、禁用 shell 和外部 MCP；启用资料工具的请求允许 Codex 的缓存网页搜索。OMP 使用无工具模式。两者均可引用上述课件并在网页中保留问答；模型直接写入项目资料的功能由 Claude 后端提供。Claude 继续使用 `topic.json` 的 `sources`。

## 怎么用

- **打开**：点桌面上的「Vibe Learning」（「应用程序」里也有，可以拖到程序坞），或者在 Claude Code 里打 `/vibe-learning`。
- **学**：在首页写一句想学的东西，按回车。有先后的事，图会分几页，点「下一步」往下翻。
- **追问**：哪一段没看懂，用鼠标选中它，点「问导师」。
- **复述**：鼠标移到回答上，点右上角的复述图标，用自己的话讲一遍。

## 更新

从这个适配分支拉取改动，然后运行 `node serve.mjs`。Linux 菜单入口可用 `bash install.sh` 更新。学习记录存放在数据目录。

## 协议

[MIT](LICENSE)。页面用到的开源库（marked、DOMPurify、KaTeX）和它们的协议见 [`vendor/`](vendor/README.md)。
