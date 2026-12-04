/**
 * 访问统计（游客模式 · 无登录）
 * ------------------------------------------------------------------
 * 数据存在 Supabase 的 public.visits 表里，一条记录 = 一次访问。
 * 浏览器端只做两件事：
 *   1) recordVisit()  插入一行（anon 只有 insert 权限，不能读别人）
 *   2) fetchStats()   调 visit_stats() 聚合函数拿总次数 / 今日 / 近 7 天
 *
 * 配置缺失或网络异常时全部静默失败，绝不影响圣诞树本身的任何功能。
 */
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./supabase-config.js";

const URL_BASE = String(SUPABASE_URL || "").replace(/\/+$/, "");
const KEY = String(SUPABASE_ANON_KEY || "");

/** 配置是否可用（没填占位符就当作未启用） */
export function visitsReady() {
  return /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(URL_BASE) && KEY.length > 20;
}

function headers(extra = {}) {
  return {
    apikey: KEY,
    Authorization: `Bearer ${KEY}`,
    "Content-Type": "application/json",
    ...extra,
  };
}

/** 记一次访问。成功返回 true。 */
export async function recordVisit(path = "/", mode = "guest") {
  if (!visitsReady()) return false;
  try {
    const res = await fetch(`${URL_BASE}/rest/v1/tree_visits`, {
      method: "POST",
      headers: headers({ Prefer: "return=minimal" }),
      body: JSON.stringify([
        {
          path: String(path).slice(0, 120),
          mode,
          referrer: (document.referrer || "").slice(0, 300),
          screen: `${window.screen.width}x${window.screen.height}`,
        },
      ]),
      keepalive: true,
    });
    return res.ok;
  } catch (e) {
    return false;
  }
}

/** 只取「圣诞树」这一档（库里建了 visit_stats_split 才有） */
async function fetchTreeOnly() {
  try {
    const res = await fetch(`${URL_BASE}/rest/v1/rpc/visit_stats_split`, {
      method: "POST",
      headers: headers(),
      body: "{}",
    });
    if (!res.ok) return null;
    const rows = await res.json();
    if (!Array.isArray(rows)) return null;
    const row = rows.find((r) => r && r.scope === "tree");
    if (!row) return null;
    return {
      total: Number(row.total || 0),
      today: Number(row.today || 0),
      last7: Array.isArray(row.last7) ? row.last7 : [],
    };
  } catch (e) {
    return null;
  }
}

/** 读聚合统计：{ total, today, week: 7, last7: [{ day, count }] }
 *  优先只算圣诞树这一档；没建分开统计的函数时退回全站总量。 */
export async function fetchStats() {
  if (!visitsReady()) return null;
  const tree = await fetchTreeOnly();
  if (tree) return tree;
  try {
    const res = await fetch(`${URL_BASE}/rest/v1/rpc/tree_visit_stats`, {
      method: "POST",
      headers: headers(),
      body: "{}",
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data) return null;
    return {
      total: Number(data.total || 0),
      today: Number(data.today || 0),
      last7: Array.isArray(data.last7) ? data.last7 : [],
    };
  } catch (e) {
    return null;
  }
}

/** 12345 → 12,345 */
export function fmtNum(n) {
  return Number(n || 0).toLocaleString("zh-CN");
}
