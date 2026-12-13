# 十页 · 日常诗集

纯静态站点，没有构建步骤、没有后端、没有外部依赖（字体也已自托管）。把整个目录传到任意静态托管上就能跑。

线上：<https://shang925818.github.io/-/>

## 目录

```
.
├── index.html          首页（全部内容都在这一个文件里）
├── 404.html            找不到页面时的样子
├── styles.css          全部样式，宣纸 + 墨 + 一点朱砂
├── script.js           手机菜单、日夜切换、阅读进度、寻诗/体裁筛选、本地题诗
├── fonts.css           自托管字体声明（按本页用字裁剪过）
├── fonts/              本页用字的裁切分片（约 210 KB）+ fonts/full/ 完整兜底分片（4.4 MB，冷字才下载）
├── robots.txt
└── tools/
    └── rebuild-fonts.py  加了新诗之后补字用
```

## 本地预览

```bash
python3 -m http.server 8000
# 打开 http://127.0.0.1:8000
```

直接双击 `index.html` 也能看，但 404 页和根路径链接只有在 http 下才正常。

## 部署：GitHub Pages（现在用的）

```bash
git add -A
git commit -m "改版说明"
git push
```

推上去约 35 秒自动重建，刷新 <https://shang925818.github.io/-/> 就能看到。
（需要仓库的推送权限：SSH key 或 token；token 用完记得去
<https://github.com/settings/tokens> 删掉。）

换域名、换托管也简单：整个目录扔到 Cloudflare Pages / Netlify 都行，构建命令留空、输出目录填 `/`。

## 加一首诗

在 `index.html` 里 `<div class="poems__list">` 内部、末尾小印 `<p class="poems__seal">` 之前，复制一整块：

```html
<article id="题目" class="poem-entry reveal">
  <h3 class="poem-entry__title"><a href="#题目">题目</a></h3>
  <p class="poem-entry__body">
    <span class="line">第一句，</span>
    <span class="line">第二句。</span>
  </p>
  <p class="poem-entry__meta">五言 · 新吟</p>
</article>
```

三件事别忘：

1. `id` 和 `href="#..."` 要一致，而且不能用空格；同名的话后面加 `-二`。
2. 顶部 `<nav class="poems__index">` 里补一行 `<a href="#题目">题目</a>`，不然点开目录看不到。目录默认收起、不编号，题名自己换行。
3. **诗句一行一个 `<span class="line">`**，不要用 `<br>`，也不要把两句写在一行里。

五言/短句给 `<article>` 多加一个 `poem-entry--short` 类，字号和字距会宽一点，不会折行。
标题旁的诗数、页脚「共 N 首」是脚本自己数的，加了诗不用改。


## 寻诗与题诗（本地草稿）

- 作品标题下有体裁筛选（全部 / 五言 / 七言 / 词 / 自度曲）和「寻一句诗」搜索；只在当前页面里筛，不动诗本身。
- 顶栏（手机在菜单里）的「题诗」打开一张纸：诗题、体裁、日子、正文、小记。
- 收录的草稿只存在这台手机的 `localStorage`（键 `shiye-drafts`），别人看不见。列表顶部带「本地」小印，可改、可删。
- 体裁是一格自由文字（默认七言），想写「五古」「小令」都行；自定义的体裁会直接出现在筛选条里，不用另点「其他」。
- 「导出草稿」下载 JSON，字段跟页面上的诗一致，可以直接发给我收进正式诗集。
- 清空：浏览器设置里清站点数据，或在控制台执行 `localStorage.removeItem('shiye-drafts')`。


## 发布到网站

诗写在本地后，有两种上线方式：

1. **直接发布（需要 GitHub Token）**：在「题诗」里点「发布到网站」，或点草稿旁的「发布」。填 `owner/repo`、分支、Token。
   页面会读线上 `index.html`，把这诗和目录里的一行链接写进去，提交一次 commit；约半分钟 GitHub Pages 自动重建。
   - Token 建议用 fine-grained，只给这个仓库 **Contents 读写**；只存在本机 `localStorage`（键 `shiye-publish`），随时可在 GitHub 撤销。
   - 第一次用之前，先把当前这版 `index.html` 传上去；否则线上还是旧版。
2. **不给 Token**：点「下载新版 index.html」，得到改好的整页，自己传回仓库根目录覆盖。

发布只会加一个 `<article>` 和目录里一行 `<a>`，不动样式，也不动别的诗。

## 管理已发布的诗

菜单里有一项「管理」：点一下，每首诗题注旁出现「改 / 删」，再点一下收起，平时不占地方。没填 Token 时点「改 / 删」会先弹出设置让你填。

- **改**：打开题诗表单，预填这首；保存后向 GitHub 提交一次替换。
- **删**：确认后提交一次删除；线上约半分钟消失，历史里还能找回。

两个动作都只改线上 `index.html`，不动本地文件。

## 加了新字之后：补字体

字体分两层：页面用到的字裁成小分片（约 210 KB，正常打开只下这些）；字体里还有的冷僻字放在 `fonts/full/`，页面上真出现时才按分片下载。所以现在新诗里的生僻字也能用文楷，不会退回系统楷体。

补一次就好：

```bash
pip install fonttools brotli     # 只需一次
python3 tools/rebuild-fonts.py
```

它会重新扫描 `index.html`、`404.html`、`script.js` 和输入框占位文字，重新裁剪并核对覆盖，最后告诉你「缺字：0 个」。完整分片会留在 `fonts/full/`，一起提交。跑完把 `fonts/` 和 `fonts.css` 一起提交。

## 字体与许可

字体是 [LXGW 文楷](https://github.com/lxgw/LxgwWenKai)，SIL Open Font License 1.1，允许自托管、修改、再分发，**保留许可文件即可**（`fonts/OFL.txt`，别删）。

## 几个坑

- **别在子路径部署。** `404.html` 里有一行 `<base href="/-/">`（GitHub Pages 的仓库名就是一个 `-`）。换到别的子路径时把这行改掉；根域名就写 `/`。
- **zip 的层级**：打包时要让 `index.html` 在压缩包**根目录**，而不是外面多套一层文件夹，否则很多托管会显示目录列表而不是首页。
- **改了样式记得改版本号**：`index.html` / `404.html` 里 `styles.css?v=...`、`script.js?v=...` 各有一个日期串，改完一起改，否则手机缓存看不到新样式。
- **夜间模式**：默认跟随系统，右上角小钮可手动切；手动选过会记在 `localStorage` 的 `shiye-theme` 里。想恢复「跟着系统走」，清掉这个 key 即可。
- **打印**：Ctrl/Cmd + P 会隐藏导航和悬浮按钮，一首一首不会跨页断开，可以直接印成小册子。
