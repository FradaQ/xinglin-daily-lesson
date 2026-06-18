# 杏林日课

杏林日课是一款 Duolingo 式的中医自学 Web App 原型，面向零基础学习者。当前版本已经支持课程地图、关卡练习、复习、知识库、个人页、搜索、设置、Supabase 邮箱登录、云端进度同步和内测反馈。

本产品仅用于中医知识学习，不提供诊断、治疗或用药建议。

## 功能

- 中医基础课程地图
- 数据驱动关卡和题库
- 知识卡片库
- 错题和低掌握度复习
- 本地进度保存
- Supabase 登录和云端进度同步
- 答题记录写入 Supabase
- 内测反馈表单

## 本地运行

```bash
npm install
cp .env.example .env
npm run dev -- --port 5174
```

打开：

```text
http://127.0.0.1:5174/
```

## 环境变量

`.env` 需要配置：

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-publishable-or-anon-key
```

不要提交 `.env`，不要把 Supabase secret/service_role key 放进前端。

## Supabase

1. 创建 Supabase project。
2. 在 SQL Editor 执行：

```text
supabase/schema.sql
```

3. 在 Authentication 的 URL Configuration 中设置本地开发地址：

```text
http://127.0.0.1:5174
```

4. 部署后把 Site URL 改成线上域名。

## 构建

```bash
npm run build
```

构建产物在 `dist/`，不要提交。

## 部署

推荐部署到 Vercel、Netlify 或 Cloudflare Pages。

通用配置：

```text
Build Command: npm run build
Output Directory: dist
```

部署平台需要配置：

```text
VITE_SUPABASE_URL
VITE_SUPABASE_ANON_KEY
```

更多步骤见：

```text
docs/launch-checklist.md
```

