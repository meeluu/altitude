# examples/

这里的内容**不会**被构建脚本读取，只是给你参考的样板。想用的话复制到对应目录再重新构建。

| 文件 | 复制到 | 作用 |
|---|---|---|
| `content/notes.json` | `content/notes.json` | 一份带两篇笔记（其中一篇是草稿）的笔记配置 |
| `content/notes/hello-notes.md` | `content/notes/hello-notes.md` | 笔记正文，演示支持的 Markdown 语法 |
| `themes/aurora.json` | `themes/aurora.json` | 一个自定义主题，演示「4 个渐变节点 + 明暗模式」怎么写 |

## 笔记怎么写

`content/notes.json` 的 `items` 里每一项：

| 字段 | 必填 | 说明 |
|---|---|---|
| `slug` | 是 | 文章地址 `/notes/<slug>`，只能用小写字母、数字和连字符 |
| `title` | 是 | 标题 |
| `date` | 是 | `YYYY-MM-DD`，用于排序、列表显示和 sitemap |
| `summary` | 是 | 列表里的摘要，同时是文章页的 meta description |
| `tags` | 否 | 标签数组；两个以上不同标签时列表页会出现筛选栏 |
| `body` | 二选一 | 直接写 Markdown 字符串 |
| `bodyFile` | 二选一 | 指向 `content/` 下的 `.md` 文件，例如 `notes/hello-notes.md` |
| `draft` | 否 | `true` 时只在列表里显示为「撰写中」，不生成文章页 |

## 主题怎么加

在 `themes/` 里新建一个 JSON，填 `id`、`name`、`stops`（4 个十六进制色值）、`angle`、`mode`（`light` 或 `dark`）即可。
构建脚本会自己推导整套颜色令牌，并逐项校验对比度；不达标会直接报错，告诉你哪一项不够。

可选字段：

| 字段 | 作用 |
|---|---|
| `accent` | 指定强调色（默认取 4 个节点里彩度最高的那个） |
| `cool` | 指定次强调色（默认取色相相差 30° 以上的节点；没有就用强调色的互补色） |
| `tokens` | 覆盖个别令牌，例如 `{"--paper": "#FAF7F1"}`，用于微调 |
| `order` | 在配色面板里的排序，越小越靠前 |
| `index` / `altitude` / `meta` | 面板和首屏读数里显示的文字 |
