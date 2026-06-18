# 杏林日课内测上线清单

## 1. Supabase 设置

1. 新建 Supabase 项目。
2. 在 SQL Editor 执行 `supabase/schema.sql`。
3. 在 Authentication -> Providers 打开 Email provider。
4. 如果要用 magic link，确认 Site URL 设置为线上域名，例如：

```text
https://xinglin-your-domain.vercel.app
```

5. 在本地或部署平台配置环境变量：

```text
VITE_SUPABASE_URL=...
VITE_SUPABASE_ANON_KEY=...
```

本项目只使用 anon key。不要把 service role key 放进前端环境变量。

## 2. 本地验证

```bash
npm install
npm run build
npm run dev -- --port 5174
```

没有配置 Supabase 时，App 会使用本地模式。配置后，「我的 -> 内测账号」可以发送邮箱登录链接。

## 3. 部署建议

### GitHub 准备

如果要走 Vercel 自动部署，建议先把项目推到 GitHub：

```bash
git init
git add .
git commit -m "Initial Xinglin Daily MVP"
git branch -M main
git remote add origin <your-github-repo-url>
git push -u origin main
```

提交前确认 `.env`、`node_modules/`、`dist/` 没有被加入 git。

### Vercel

Build Command:

```bash
npm run build
```

Output Directory:

```text
dist
```

Environment Variables:

```text
VITE_SUPABASE_URL
VITE_SUPABASE_ANON_KEY
```

### Netlify / Cloudflare Pages

同样使用：

```bash
npm run build
```

发布目录：

```text
dist
```

## 4. 内测 P0 验证项

- 用户可打开线上页面。
- 未登录时可以本地学习。
- 已登录时进度写入 `user_course_progress`。
- 答题后写入 `user_question_attempts`。
- 反馈提交后写入 `user_feedback`。
- 退出登录后不泄露上一个用户的云端进度。
- RLS 打开后，一个用户不能读写另一个用户的数据。

## 5. 内容与合规

上线前至少人工审核：

- `src/data/lessons.json`
- `src/data/knowledgePoints.json`
- `src/data/questions.json`
- `src/data/knowledgeCards.json`

重点检查：

- 不做个体诊断。
- 不提供治疗或用药建议。
- 涉及辨证、方药、穴位、体质时保留学习用途提示。
