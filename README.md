# Signal Weekly

简体中文 GitHub 热门项目周榜与科技前沿简报。项目周榜按 GitHub Trending weekly 页面显示的本周新增 Stars 排序；科技简报通过 DeepSeek Search/Fetch 检索，再由 DeepSeek 模型归纳。无数据库配置时，网站以演示数据运行。

## 本地运行

需要 Node.js 20.9 或更新版本。

```sh
npm install
cp .env.example .env.local
npm run dev
```

浏览器打开 `http://localhost:3000`。`DATABASE_URL` 留空时使用内置演示数据。真实发布需要 PostgreSQL、DeepSeek API key 和 `CRON_SECRET`。

## 周更配置

设置以下服务器环境变量：

- `DATABASE_URL`：PostgreSQL 连接字符串。首次请求时自动创建所需表。
- `DEEPSEEK_API_KEY`：DeepSeek API key，用于 Search、Fetch 和 chat completion。
- `DEEPSEEK_BASE_URL`：可选，默认为 `https://api.deepseek.com`。
- `DEEPSEEK_MODEL`：可选，默认为 `deepseek-chat`。
- `CRON_SECRET`：用于保护发布接口的长随机密钥。
- `TRENDING_LANGUAGES`：可选，逗号分隔的 GitHub Trending 语言路径，默认为 `python,c++,typescript,rust,go,java`。

配置外部定时服务每周一 09:00 新加坡时间（周一 01:00 UTC）发送：

```sh
curl -X POST "$APP_URL/api/weekly/run" \
  -H "Authorization: Bearer $CRON_SECRET"
```

更新任务按周幂等；若已有已发布版本，会返回 `already_published`。失败任务可再次触发；进程意外退出后，`running` 租约在 30 分钟后过期并允许重试。每次执行最多发起 6 次 DeepSeek Search 和 12 次 Fetch，页面查询不调用 AI API。

## 接口

- `GET /api/weekly`：读取最新已发布周次。支持 `week`、`language`、`domain`、`minStars`、`q`。
- `POST /api/weekly/run`：触发周更新，需要 `Authorization: Bearer <CRON_SECRET>`。

## 验证

```sh
npm run typecheck
npm run build
```
