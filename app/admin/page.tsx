import { env } from 'cloudflare:workers';
import { notFound } from 'next/navigation';
import { requireChatGPTUser } from '../chatgpt-auth';
import { getAdminStats, isSiteAdmin } from '../lib/site-admin';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Admin · Endsem Comeback', robots: { index: false } };

export default async function AdminPage() {
 const user = await requireChatGPTUser('/admin');
 if (!isSiteAdmin(user)) notFound();

 const stats = env.DB ? await getAdminStats(env.DB) : null;
 const cards = stats ? [
  { label: 'Accounts', value: stats.accounts, detail: 'Profiles created after signing in.' },
  { label: 'Setup completed', value: stats.onboarded, detail: 'Accounts that chose a profile name.' },
  { label: 'On the leaderboard', value: stats.ranked, detail: 'Profiles currently visible in the rankings.' },
  { label: 'Focused in the last 7 days', value: stats.recent_focus, detail: 'Accounts that started a session and recorded focus time.' },
 ] : [];

 return <main className="page-content site-admin">
  <a href="/" className="text-link">← Back to Endsem Comeback</a>
  <div className="page-heading">
   <div><h1>Admin overview</h1><p>Signup and study activity totals</p></div>
  </div>
  {stats ? <dl className="admin-metrics">{cards.map(card => <div className="panel" key={card.label}>
   <dt>{card.label}</dt><dd>{card.value.toLocaleString('en-IN')}<span>{card.detail}</span></dd>
  </div>)}</dl> : <p>Stats are temporarily unavailable. Refresh to try again.</p>}
 </main>;
}
