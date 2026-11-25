export type FocusDay={day:string;seconds:number};
export type ProfileStatsInput={today:string;days:7|30;goalMinutes:number;daily:FocusDay[];sessions:{count:number;finished:number;seconds:number};tasks:{total:number;done:number};subjects:{id:string|null;name:string;seconds:number}[];recent:Record<string,unknown>[];resources:number};
export const addStudyDays=(day:string,n:number)=>new Date(Date.parse(day+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
export function buildProfileStats(input:ProfileStatsInput){
 const {today,days}=input;const byDay=new Map<string,number>();for(const row of input.daily)byDay.set(row.day,(byDay.get(row.day)||0)+Math.max(0,Number(row.seconds)||0));
 const active=[...byDay.keys()].filter(day=>day<=today&&(byDay.get(day)||0)>0).sort();let longest=0,run=0,last='';for(const day of active){run=last&&addStudyDays(last,1)===day?run+1:1;longest=Math.max(longest,run);last=day;}
 let current=0,cursor=(byDay.get(today)||0)>0?today:addStudyDays(today,-1);while((byDay.get(cursor)||0)>0){current++;cursor=addStudyDays(cursor,-1);}
 const from=addStudyDays(today,1-days),previousFrom=addStudyDays(from,-days);const chart=Array.from({length:days},(_,i)=>{const day=addStudyDays(from,i);return {day,seconds:byDay.get(day)||0};});
 const periodSeconds=chart.reduce((n,row)=>n+row.seconds,0),previousSeconds=[...byDay].filter(([d])=>d>=previousFrom&&d<from).reduce((n,[,s])=>n+s,0);
 const total=[...byDay.values()].reduce((n,s)=>n+s,0);const best=active.map(day=>({day,seconds:byDay.get(day)||0})).sort((a,b)=>b.seconds-a.seconds||b.day.localeCompare(a.day))[0]||null;
 const subjects=input.subjects.filter(s=>s.seconds>0).sort((a,b)=>b.seconds-a.seconds);const subjectTotal=subjects.reduce((n,s)=>n+s.seconds,0);
 // Allocate rounding remainders so the displayed subject percentages total 100%.
 const shares=subjects.map(s=>s.seconds/subjectTotal*100),rounded=shares.map(Math.floor);
 const remainder=100-rounded.reduce((sum,share)=>sum+share,0);
 shares.map((share,index)=>({index,fraction:share-rounded[index]})).sort((a,b)=>b.fraction-a.fraction||a.index-b.index).slice(0,remainder).forEach(({index})=>rounded[index]++);
 const heatmap=Array.from({length:84},(_,i)=>{const day=addStudyDays(today,i-83);return {day,seconds:byDay.get(day)||0};});
 return {today,days,totals:{seconds:total,active_days:active.length,current_streak:current,longest_streak:longest,sessions:input.sessions.count,finished_sessions:input.sessions.finished,average_session_seconds:input.sessions.count?Math.round(input.sessions.seconds/input.sessions.count):0,tasks:input.tasks.total,completed_tasks:input.tasks.done,task_completion_percent:input.tasks.total?Math.round(input.tasks.done/input.tasks.total*100):0,resources:input.resources,best_day:best},period:{from,to:today,seconds:periodSeconds,previous_seconds:previousSeconds,difference_seconds:periodSeconds-previousSeconds,change_percent:previousSeconds?Math.round((periodSeconds-previousSeconds)/previousSeconds*100):null,active_days:chart.filter(d=>d.seconds>0).length,average_daily_seconds:Math.round(periodSeconds/days),goal_days:chart.filter(d=>d.seconds>=input.goalMinutes*60).length},chart,heatmap,subjects:subjects.map((s,index)=>({...s,share:rounded[index]})),recent:input.recent};
}
export type ProfileStats=ReturnType<typeof buildProfileStats>;
