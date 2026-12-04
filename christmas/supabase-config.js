/**
 * Supabase 配置（浏览器端只用 publishable 公钥，可安全公开）
 *
 * 项目：sugar-line
 * 表：tree_visits     聚合函数：tree_visit_stats()
 *
 * 换成自己的项目时，只需改下面两行：
 *   Project URL   → Supabase 控制台 → Project Settings → Data API
 *   publishable key → Project Settings → API Keys → Publishable key
 * （旧版 anon public JWT 也可以直接填进来，代码两种都认）
 */
export const SUPABASE_URL = "https://oblpvxkrnpfnanetkzpz.supabase.co";
export const SUPABASE_ANON_KEY = "sb_publishable_qUWvcjrwBF9qfJNA98qNTg_30cztdQe";
