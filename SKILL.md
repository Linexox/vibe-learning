---
name: vibe-learning
description: 打开 Vibe Learning：一个在本机网页里学东西的小程序，问一句，AI 边讲边画一张图讲给你听。用户说「/vibe-learning」「打开 Vibe Learning」「打开学习页」「我想学 X」「用 Vibe Learning 学 X」「Vibe Learning 怎么用」「更新 Vibe Learning」「让 Vibe Learning 能读我电脑上的文件」「Vibe Learning 打不开 / 报错」「卸载 Vibe Learning」时使用。
---

# Vibe Learning

这个 skill 所在的文件夹（上面写的 Base directory，一般是 `~/.claude/skills/vibe-learning`）就是整个程序。学是在浏览器的网页里学，Claude Code 只负责打开、更新、修问题。跟用户说话用中文、用大白话，不讲技术细节，除非他问。

下面的命令里，`$VL` 指这个文件夹。

## 打开与切换

在本技能所在的仓库目录运行 `node serve.mjs`。程序启动本机服务并打开学习页。Linux 也可用 `bash install.sh` 安装应用菜单入口。服务已启动时可以直接访问其输出的 URL。

`node serve.mjs backend` 显示当前后端；用户指定切换时运行 `node serve.mjs backend codex`、`omp` 或 `claude`（三选一）。Windows 使用原生可执行文件。自定义路径、远程登录和课件设置见本仓库 README。

## 我想学 X

先照「打开」把服务开起来，等 `curl -s --noproxy '*' http://127.0.0.1:4178/__vl` 有回应，再替他开一个项目（`<他的原话>` 照原样放进 JSON）：

```
curl -s --noproxy '*' -X POST -H 'Content-Type: application/json' -H 'Origin: http://127.0.0.1:4178' -d '{"q":"<他的原话>"}' http://127.0.0.1:4178/api/new
```

拿到 `slug` 后使用当前平台浏览器打开 `http://127.0.0.1:4178/<slug>/?ask=<他的原话，URL 编码>`，页面会自己开始回答这句话。告诉他回答在浏览器里。

## 怎么用（讲给他听）

- 在首页写一句想学的东西，按回车。AI 一边讲一边画图；有先后的事，图会分几页，点「下一步」往下翻。
- 哪一段没看懂，用鼠标选中它，点「问导师」，问答会挂在旁边；还能在旁边接着追问，或者点开成一整页。
- 想看看自己懂没懂：鼠标移到回答上，点右上角的复述图标，用自己的话讲一遍，AI 会把他讲的画出来、帮他改对。改好的图能收进首页的「思维模型」。
- 用的是当前后端配置的模型和额度。学习记录只存在这台电脑的 `~/.vibe-learning/` 里。

## 维护

用 `node serve.mjs stop` 停止服务。更新此适配分支后运行 `node serve.mjs`。学习数据在数据根目录，默认 `~/.vibe-learning/`。开发说明见 AGENTS.md。
