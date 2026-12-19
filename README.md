# 晨读 · English Reader

一款可安装到安卓桌面的 PWA 英语阅读器。当前工作区是前端原型：文章阅读、学习资料、单词本、朗读、主题/字号、进度和离线缓存均已接好。

## 发布到安卓手机

将整个文件夹部署到支持 HTTPS 的静态网站托管服务，然后用 Android Chrome 打开站点，在浏览器菜单中选择“安装应用”或“添加到主屏幕”。在电脑本地通过 `file://` 打开不能安装；开发时可使用本机 HTTP 服务。

## 每日内容同步

阅读器会在启动时请求内容源，网页保持打开时每 15 分钟再检查一次；Android 浏览器支持时也会申请每天一次的后台同步。可在“设置”中填写 JSON 内容源地址；跨域内容源需允许网页通过 CORS 读取。设备离线时会使用已缓存的内容。后台刷新由浏览器和系统决定是否执行，不能保证精确到某一分钟。

现有每日任务把结果发到 ChatGPT 对话，并没有发布到阅读器能访问的 JSON/API 地址。要完成自动同步，需要有一个发布器把每日内容写入这个 JSON 地址，或提供一个兼容的内容 API。前端目前尚未与该任务连接。

## 内容格式

`data/feed.json` 示例结构如下。`body` 是完整英文正文的段落数组；阅读器不显示原文链接，也不读取 `url` 字段。正文应为原创、公共领域、采用允许转载的许可，或已获得发布授权的内容。

```json
{
  "schemaVersion": 1,
  "updatedAt": "2026-12-20T08:00:00+09:00",
  "articles": [
    {
      "id": "2026-12-20-example-01",
      "date": "2026-12-20",
      "title": "An Example English Reading",
      "titleZh": "示例英文阅读",
      "author": "Author Name",
      "publisher": "Publication",
      "publishedAt": "2026-12-19",
      "level": "standard",
      "category": "Science",
      "summaryZh": "中文概要。",
      "license": "CC BY 4.0",
      "rightsNote": "全文按许可条款转载；作者和媒体信息已列于上方。",
      "body": ["First full paragraph.", "Second full paragraph."],
      "vocabulary": [{"term": "resilient", "meaning": "有韧性的", "context": "a resilient system"}],
      "sentences": [{"text": "A sample sentence.", "structure": "主句。", "translation": "示例句子。"}],
      "expressions": [{"phrase": "at scale", "meaning": "大规模地"}],
      "questions": [{"question": "What is the passage about?", "answer": "It is about an example.", "explanation": "The first paragraph introduces it."}]
    }
  ]
}
```

## 当前集成状态

- 自动拉取和本机缓存：前端已实现；需要把每日任务结果发布到可访问的 feed 地址。
- 完整正文：阅读器字段已实现；外刊全文不能在无授权的情况下复制进 feed。可以接入授权/开放许可全文，或让每日任务产出原创英文阅读文章，并附词汇、句型与练习。
- 安卓安装：PWA 配置已就绪；需要 HTTPS 部署后才能在手机安装。

## GitHub Pages 发布

`.github/workflows/pages.yml` 已配置为在 `main` 分支更新时发布静态站点。将本项目放进 GitHub 仓库并推送后，在仓库 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**。GitHub Pages 会把站点公开到网络；请只放入你愿意公开的文章正文。GitHub Free 账户的 Pages 通常需要公开仓库。

要让现有 ChatGPT 每日任务自动更新 `data/feed.json`，需要在 ChatGPT 中连接并授权目标 GitHub 仓库，然后把每日任务改成提交这个 JSON 文件。ChatGPT 的定时任务可以使用已连接的支持应用，但当前连接没有可访问的仓库。Pages 发布工作流只负责发布站点，不会生成或上传每日文章。`DAILY_TASK_PROMPT.md` 提供了适配阅读器的数据要求。

