export type Subject={exam_date:string|null;focus_seconds:number;id:string;name:string;color:string;icon:string};
export type Item={id:string;text:string;done:boolean};
export type Task={focus_seconds:number;id:string;title:string;subject_id:string|null;day:string;time:string;minutes:number|null;done:number;checklist:Item[]};
export type Resource={id:string;name:string;subject_id:string;kind:string;size:number;created:number};
export type Session={task_id:string|null;id:string;status:string;target:number;seconds:number;last_tick:number;subject_id:string|null};
export type Data={profile:{name:string;timezone:string;goal:number;created:number;onboarded:number;leaderboard_hidden:number};subjects:Subject[];tasks:Task[];resources:Resource[];focus:{day:string;seconds:number}[];session:Session|null;today:string;server_now:number};
