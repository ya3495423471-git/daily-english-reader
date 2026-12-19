# 晨读 · English Reader

一款可安装到安卓桌面的 PWA 英语阅读器，托管在 GitHub Pages。

## 打开和安装

阅读器地址：<https://ya3495423471-git.github.io/daily-english-reader/>

在 Android 手机上用 Chrome 打开上面的地址，再从浏览器菜单选择“安装应用”或“添加到主屏幕”。需要联网首次打开；安装后支持离线读取已缓存文章。不要从电脑的 `file://` 地址安装。

## 阅读功能

- 文章列表、搜索、主题分类、难度筛选和历史归档
- 英文全文、中文概要、词汇卡、句型分析、练习题
- 朗读、字号与主题设置、阅读进度和书签
- 本机保存学习进度，离线时读取已缓存内容

## 每日内容和同步

ChatGPT 的“每日英文外刊精读”任务已设为每天运行，并会把合格文章全文和学习资料提交到本仓库的 `data/feed.json`。任务设定为日本时间 08:00（中国时间 07:00）；任务执行和推送可能略有延迟。当前 feed 在首次成功同步前可能为空。

任务只收录明确允许公开全文再发布的公共领域、CC0、开放许可或已授权材料。若许可要求在阅读器显示原文链接，或转载权不明确，该文章会被跳过。阅读器界面不显示原文链接。符合条件的文章少于 8 篇时，任务会报告实际篇数，不会用许可不明的内容凑数。

阅读器打开时会拉取最新 feed；页面保持打开时约每 15 分钟检查一次。浏览器支持时会申请后台同步，但后台执行由浏览器和手机系统决定，不能保证精确到某一分钟。离线时使用已缓存文章。

如果 GitHub 写入需要人工批准，定时任务可能暂停等待授权；只有提交成功后才会报告已同步。

## 内容格式

`data/feed.json` 是纯 JSON 文件。每篇文章的 `body` 是完整英文正文的段落数组；不要写入原文 URL 或链接字段。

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
      "license": "CC0 1.0",
      "rightsNote": "CC0 1.0; redistribution permitted.",
      "body": ["First full paragraph.", "Second full paragraph."],
      "vocabulary": [{"term": "resilient", "meaning": "有韧性的", "context": "a resilient system"}],
      "sentences": [{"text": "A sample sentence.", "structure": "主句。", "translation": "示例句子。"}],
      "expressions": [{"phrase": "at scale", "meaning": "大规模地"}],
      "questions": [{"question": "What is the passage about?", "answer": "It is about an example.", "explanation": "The first paragraph introduces it."}]
    }
  ]
}
```

## 发布方式

GitHub Actions 会在 `main` 分支更新时发布静态站点。Pages 已配置为使用 GitHub Actions；部署状态可在仓库的 Actions 页面查看。