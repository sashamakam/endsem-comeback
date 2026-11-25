import { env } from 'cloudflare:workers';
import type { ChatGPTUser } from '../chatgpt-auth';

export function isSiteAdmin(user: ChatGPTUser | null) {
 const ownerEmail = env.ADMIN_EMAIL?.trim().toLowerCase();
 return !!ownerEmail && user?.email.toLowerCase() === ownerEmail;
}

export async function getAdminStats(db: D1Database) {
 const weekStart = Math.floor(Date.now() / 1000) - 7 * 86400;
 return db.prepare(`SELECT
  COUNT(*) AS accounts,
  COUNT(CASE WHEN onboarded = 1 THEN 1 END) AS onboarded,
  COUNT(CASE WHEN onboarded = 1 AND leaderboard_hidden = 0 THEN 1 END) AS ranked,
  (SELECT COUNT(DISTINCT user_id) FROM sessions WHERE created >= ? AND seconds > 0) AS recent_focus
 FROM profiles`).bind(weekStart).first<{
  accounts: number; onboarded: number; ranked: number; recent_focus: number;
 }>();
}
