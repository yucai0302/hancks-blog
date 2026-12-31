# Hancks ' s blog

**中文** | [English](#english)

## 项目简介

仿照 [trinkle23897.github.io](https://trinkle23897.github.io/) 的纸墨极简风格搭建的个人知识博客静态站。纯静态 HTML / CSS / JS，无需构建，所有文章数据打包在 `data.js` 中，双击 `index.html` 或任意静态服务器即可运行。

## 预览

![桌面端](docs/screenshots/desktop.png)

![移动端](docs/screenshots/mobile.png)

## 功能

- **文章列表**：标题、摘要、日期、分类、预计阅读时长与阅读次数
- **归档**：按「年份 → 月份」分组的时间线视图
- **分类**：按分类标签筛选并显示各分类文章数
- **文章详情**：Markdown 渲染（代码高亮 + KaTeX 数学公式）、右侧吸附目录、上一篇 / 下一篇导航
- **HTML 作品**：内嵌 iframe 展示独立 HTML 交互作品，支持新窗口打开
- **搜索**：原生对话框，按 `/` 或 `Ctrl/Cmd + K` 打开，可搜标题、简介与正文
- **Github 项目**：展示仓库列表，实时拉取 GitHub API 的 star / fork 数据，按 star 降序、创建时间倒序排列
- **关于页**：左侧个人介绍 + 右侧圆角方形头像，联系方式（支持复制微信号）
- **明暗模式**：跟随系统偏好并支持手动切换，偏好保存在本地
- **阅读量统计**：打开文章时通过公开计数器服务（Abacus）自动 +1 并实时刷新，`data.js` 中的 views 作为历史基数
- **点赞**：页脚点赞按钮（当前为本地模拟演示数据）

> 点赞目前为本地模拟演示数据；阅读量已接入真实计数。

## 快速开始

```bash
# 方式一：直接打开
# 双击 index.html 即可

# 方式二：起一个本地静态服务器
python -m http.server 4173
# 打开 http://localhost:4173
```

在线地址：<https://hancks-blog.traesite.cn>

## 目录结构

```text
.
├── index.html            # 入口页面与搜索对话框
├── demo.css              # 纸墨极简风格样式（明暗两套配色）
├── demo.js               # hash 路由、页面渲染、搜索、目录、主题切换
├── data.js               # 文章与项目数据（71 篇文章 + 13 个仓库）
├── images/
│   └── avatar.jpg        # 关于页头像
├── favicon.svg           # 站点图标（H' 墨色方块，另配 favicon.ico / apple-touch-icon.png）
├── vendor/               # 本地化依赖：marked / highlight.js / KaTeX
└── docs/screenshots/     # README 截图
```

## License

MIT

---

<a id="english"></a>

# Hancks ' s blog (English)

## Overview

A personal knowledge blog static site with a paper-and-ink minimalist style, modeled after [trinkle23897.github.io](https://trinkle23897.github.io/). It is plain static HTML / CSS / JS with no build step; all article data is bundled in `data.js`. Open `index.html` directly or serve it with any static server.

## Preview

![Desktop](docs/screenshots/desktop.png)

![Mobile](docs/screenshots/mobile.png)

## Features

- **Post list**: title, summary, date, category, estimated reading time and view count
- **Archive**: chronological view grouped by year and month
- **Categories**: filter by category label with per-category counts
- **Post page**: Markdown rendering (syntax highlighting + KaTeX math), right-side sticky table of contents, previous / next navigation
- **HTML works**: standalone HTML projects embedded in an iframe, with an open-in-new-window link
- **Search**: native dialog opened with `/` or `Ctrl/Cmd + K`, searching titles, summaries and full text
- **Github projects**: repository list fetching live star / fork data from the GitHub API, sorted by stars descending then creation time descending
- **About page**: intro text on the left and a rounded-square avatar on the right, contact details with one-click copy for WeChat ID
- **Light / dark mode**: follows system preference and supports manual toggle, saved locally
- **View counting**: opening a post increments a public counter (Abacus) by 1 and refreshes the number live; `views` in `data.js` serves as the historical baseline
- **Likes**: footer like button (currently simulated locally for demo)

> Likes are still simulated locally; view counts are backed by real counting.

## Quick start

```bash
# Option 1: open directly
# Double-click index.html

# Option 2: serve with a local static server
python -m http.server 4173
# Open http://localhost:4173
```

Live site: <https://hancks-blog.traesite.cn>

## Project structure

```text
.
├── index.html            # Entry page and search dialog
├── demo.css              # Paper-and-ink minimalist styles (light and dark themes)
├── demo.js               # Hash router, page rendering, search, TOC, theme toggle
├── data.js               # Article and repository data (71 posts + 13 repos)
├── images/
│   └── avatar.jpg        # About page avatar
├── favicon.svg           # Site icon (ink square with H', plus favicon.ico / apple-touch-icon.png)
├── vendor/               # Local dependencies: marked / highlight.js / KaTeX
└── docs/screenshots/     # README screenshots
```

## License

MIT
