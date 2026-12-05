# Altitude · 个人网站框架

零依赖的个人网站框架。**内容写在 JSON 里，配色是 4 个渐变节点**；构建脚本会推导整套设计令牌，并逐项校验对比度，不达标直接报错。

产物是纯静态文件，可以丢到任何静态托管上。

> 仓库自带的 `content/` 是作者本人的网站内容（<https://me.xinxian-music.xyz/>）。fork 之后请整体替换成你自己的。

## 30 秒上手

只需要 Node ≥ 18，**不用 `npm install`**。

```bash
git clone https://github.com/meeluu/altitude.git my-site
cd my-site
node build.mjs --serve        # 打开 http://127.0.0.1:4173
```

改 `content/site.json` 里的姓名、邮箱、社交链接，重新构建即可。

| 命令 | 作用 |
|---|---|
| `node build.mjs` | 构建到 `dist/` |
| `node build.mjs --serve` | 构建后本地预览（`--port 8080` 换端口） |
| `node build.mjs --out public` | 指定输出目录 |
| `node build.mjs --force` | 主题对比度不达标时仍然输出（默认直接报错） |
| `.\deploy.ps1` | 构建并上传到 Cloudflare Pages（Windows） |

## 特点

| | |
|---|---|
| 零依赖 | 只用 Node 内置模块，没有构建工具链，没有第三方脚本 |
| 内容与样式分离 | 改内容不用碰 HTML，改配色不用碰 CSS |
| 配色即主题 | 一套主题 = 4 个渐变节点 + 角度 + 明暗模式，其余全部推导 |
| 对比度有保障 | 每套主题 16 项对比度检查（正文 ≥ 4.8:1、控件边框 ≥ 3.1:1），构建时强制 |
| 无 JS 也可读 | 内容在构建时就写进 HTML；JS 只负责配色切换、筛选、动效、复制 |
| 可访问性 | 语义化结构、键盘可达、焦点可见、`prefers-reduced-motion` 全量降级 |
| 零外部请求 | 字体自托管（latin 子集），没有 CDN、没有统计脚本 |

## 目录结构

```
build.mjs                 构建脚本（零依赖）
content/                  ← 改这里
  site.json               身份、导航、社交链接、页脚、SEO、默认配色
  home.json               首屏、档案卡、首页目录入口
  skills.json             技能分组
  projects.json           项目卡片与分类筛选
  experience.json         经历时间线
  notes.json              笔记列表（可为空）
  contact.json            联系页文案
  notes/*.md              笔记正文（可选）
themes/                   ← 配色在这里
  sunrise.json … paper.json
src/                      构建用的渲染代码（一般不用改）
  theme.mjs               主题 → 设计令牌（含对比度审计）
  layout.mjs              页面外壳：head / 页头 / 抽屉 / 配色面板 / 页脚
  pages.mjs               各页面的主体结构
  lib/color.mjs           OKLab 插值、WCAG 对比度、渐变取样
  lib/markdown.mjs        极简 Markdown
assets/                   样式、脚本、字体、图片（构建时原样复制）
examples/                 示例内容与示例主题（不参与构建）
dist/                     构建产物（已 gitignore）
deploy.ps1                构建 + 上传 Cloudflare Pages
.impeccable.md            设计约束：改设计前先读
```

## 改内容

| 想改什么 | 改哪里 |
|---|---|
| 姓名、学校、专业、年级、城市、邮箱、社交链接、页脚 | `content/site.json` |
| 页面标题 / 描述 / 分享卡片 | `content/site.json` 的 `seo` |
| 首屏定位句、简介、按钮、档案卡、首页入口卡 | `content/home.json` |
| 技能、项目、经历、笔记、联系页 | 各自对应的 `content/*.json` |
| 默认配色 | `content/site.json` 的 `defaultTheme` |
| 分享图、图标 | 替换 `assets/img/og.png`、`favicon.svg`、`apple-touch-icon.png` |

几点约定：

- 导航项在 `site.json` 的 `nav` 里，`key` 要和页面文件名对应（`home` / `skills` / `projects` / `experience` / `notes` / `contact`）。
- 技能熟练度：`level` 取 `3`（熟练）、`2`（掌握）、`1`（了解）。
- 项目分类：`filters` 是筛选按钮，`items[].tags` 是每张卡片所属分类，两者文字要一致。
- 邮箱会同时出现在首屏、抽屉、联系页和复制按钮里，只在 `site.json` 改一次。

## 配色

### 换一套

改 `content/site.json` 的 `defaultTheme`，或者在页面右上角点那个圆点临时切换（会记在这台设备的浏览器里）。也可以用 `?theme=low-orbit` 预览任意一套，不写入本地偏好。

### 加一套

在 `themes/` 新建一个 JSON：

```json
{
  "id": "aurora",
  "name": "Aurora",
  "nameZh": "极光",
  "order": 50,
  "index": "—",
  "altitude": "custom",
  "meta": ["自定义主题"],
  "stops": ["#E6F7F1", "#BFE9DC", "#8FD3C7", "#5FB6B0"],
  "angle": 180,
  "mode": "light"
}
```

重新构建即可。脚本会推导页面底色、文字、线条、强调色、首屏天空与文字对比，并逐项校验；不达标会告诉你是哪一项差多少。

| 字段 | 必填 | 说明 |
|---|---|---|
| `id` / `name` | 是 | 标识与显示名；`id` 会被写进 `data-theme` 和地址参数 |
| `stops` | 是 | 4 个十六进制色值，依次对应渐变的 0% / 33% / 67% / 100% |
| `angle` | 是 | CSS 渐变角度，`180` 是自上而下 |
| `mode` | 是 | `light` 或 `dark`，决定页面底色往白还是往黑收 |
| `accent` / `cool` | 否 | 指定强调色 / 次强调色（默认从节点里挑彩度最高的） |
| `tokens` | 否 | 覆盖个别令牌，例如 `{"--paper": "#FAF7F1"}` |
| `order` / `index` / `altitude` / `meta` | 否 | 配色面板里的排序与显示文字 |

### 内置的 8 套

| id | 名称 | 高度 | 模式 |
|---|---|---|---|
| `sunrise` | Sunrise 日出 | 0 m | light |
| `cloud-line` | Cloud Line 云线 | 2 km | light |
| `stratosphere` | Stratosphere 平流层 | 50 km | light |
| `karman-line` | Kármán Line 卡门线 | 100 km | dark |
| `low-orbit` | Low Orbit 近地轨道 | 400 km | dark |
| `orion-nebula` | Orion Nebula 猎户座星云 | 1,344 ly | dark |
| `andromeda` | Andromeda 仙女座星系 | 2.5 Mly | dark |
| `paper` | Paper 纸面（原始编辑风） | — | light |

## 写笔记

`content/notes.json` 的 `items` 里加一项，正文用 Markdown：

```json
{
  "slug": "hello-notes",
  "title": "标题",
  "date": "2026-12-05",
  "tags": ["标签"],
  "summary": "列表里显示的摘要",
  "bodyFile": "notes/hello-notes.md"
}
```

- `body` 可以直接写 Markdown 字符串，也可以用 `bodyFile` 指向 `content/` 下的 `.md` 文件。
- `draft: true` 的条目只在列表里显示为「撰写中」，不生成文章页。
- 列表页有两个以上不同标签时会出现筛选栏。
- 语法支持：标题（正文从 `##` 开始）、段落、粗体 / 斜体 / 行内代码 / 链接、围栏代码块、引用、有序与无序列表、分割线。表格、图片、原始 HTML 不支持。
- 完整示例见 `examples/content/`。

## 部署

`dist/` 是纯静态目录，直接上传即可。

**Cloudflare Pages（当前配置）**

```powershell
.\deploy.ps1
```

脚本会先构建再上传 `dist/`。首次使用需要 `npx wrangler login`；项目名在脚本顶部的 `$Project`。也可以在控制台连接 Git 仓库，构建命令填 `node build.mjs`，输出目录填 `dist`。

**其他平台**

| 平台 | 做法 |
|---|---|
| Vercel | 构建命令 `node build.mjs`，输出目录 `dist`；把 `_headers` 换成 `vercel.json` 的 `headers` |
| Netlify | 构建命令 `node build.mjs`，输出目录 `dist`；`_headers` 可直接用 |
| GitHub Pages | 用 Actions 跑构建后发布 `dist/`；不支持自定义响应头，改样式后链接加 `?v=2` 强制刷新 |

**换域名**：改 `content/site.json` 里的 `siteUrl`，重新构建。

## 设计约束

改设计前先读 `.impeccable.md`。几条硬规则：

- 内容优先：装饰不能降低可读性，行宽 65–75 字符，正文 ≥ 16px。
- 动效只做状态变化与入场，只动 `transform` / `opacity`，`prefers-reduced-motion` 下降级或关闭。
- 颜色全部走令牌，不在样式里写死色值；颜色令牌由 `themes/` 生成，不在 `styles.css` 里。
- 无 JS 也必须可读、可导航。

## 许可与署名

- 框架代码：MIT（见 `LICENSE`）。
- 字体：Bricolage Grotesque、JetBrains Mono，均为 SIL OFL 1.1，许可文本在 `assets/fonts/OFL-*.txt`，已自托管 latin 子集。
- 配色：`themes/` 里 7 套「天空高度」配色取自一套名为 "one cloud, ten skies" 的配色卡片（4 个渐变节点、角度 180°）。我没有找到它的公开出处；如果你从别处拿到，公开发布前请确认授权或在 README 注明来源。`paper` 主题是本项目自带的。系列里还有 3 套（03 / 07 / 10）我没有拿到，补上 JSON 即可。
