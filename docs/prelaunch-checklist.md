# 内测前检查清单

## 必做

- [ ] `.env` 只保存在本地或部署平台环境变量中。
- [ ] `.gitignore` 已忽略 `node_modules/`、`dist/`、`.env`。
- [ ] Supabase 已执行 `supabase/schema.sql`。
- [ ] Supabase Authentication Site URL 已配置。
- [ ] `npm run build` 通过。
- [ ] 邮箱 magic link 登录可用。
- [ ] `user_course_progress` 能写入记录。
- [ ] `user_question_attempts` 能写入答题记录。
- [ ] 内测反馈能写入 `user_feedback`。

## 内容审核

- [ ] 关卡文案不包含诊疗建议。
- [ ] 题目解析不暗示用户自诊自疗。
- [ ] 涉及辨证、方药、穴位、体质时保留安全提示。
- [ ] 中医专业顾问至少审核首批关卡。

## 内测运营

- [ ] 准备 30-100 名种子用户名单。
- [ ] 明确内测周期，建议 7-14 天。
- [ ] 收集反馈分类：内容看不懂、题目有误、节奏问题、功能问题、建议。
- [ ] 每 2-3 天查看一次 Supabase 反馈和答题错误率。

