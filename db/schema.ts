import { sqliteTable, text, integer, primaryKey, index, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';
export const profiles = sqliteTable('profiles', {
 id:text('id').primaryKey(), name:text('name').notNull(), timezone:text('timezone').notNull().default('UTC'),
 onboarded:integer('onboarded').notNull().default(0), goal:integer('goal').notNull().default(120), joined:integer('joined').notNull().default(0), created:integer('created').notNull(),
 leaderboardHidden:integer('leaderboard_hidden').notNull().default(0),
});
export const subjects = sqliteTable('subjects', {
 id:text('id').primaryKey(), userId:text('user_id').notNull(), name:text('name').notNull(), color:text('color').notNull(), icon:text('icon').notNull(), created:integer('created').notNull(),
}, t=>[index('subjects_user').on(t.userId)]);
export const tasks = sqliteTable('tasks', {
 id:text('id').primaryKey(), userId:text('user_id').notNull(), subjectId:text('subject_id'), title:text('title').notNull(), day:text('day').notNull(), time:text('time').notNull().default(''),
 minutes:integer('minutes').notNull().default(25), done:integer('done').notNull().default(0), checklist:text('checklist').notNull().default('[]'), created:integer('created').notNull(),
},t=>[index('tasks_user_day').on(t.userId,t.day)]);
export const resources = sqliteTable('resources', {
 id:text('id').primaryKey(), userId:text('user_id').notNull(), subjectId:text('subject_id').notNull(), name:text('name').notNull(), kind:text('kind').notNull(), size:integer('size').notNull(), key:text('key').notNull(), created:integer('created').notNull(),
},t=>[index('resources_user').on(t.userId)]);
export const sessions = sqliteTable('sessions', {
 id:text('id').primaryKey(), userId:text('user_id').notNull(), subjectId:text('subject_id'), taskId:text('task_id'), status:text('status').notNull(), target:integer('target').notNull(), seconds:integer('seconds').notNull().default(0), lastTick:integer('last_tick').notNull(), created:integer('created').notNull(),
},t=>[index('sessions_user').on(t.userId),index('sessions_user_task').on(t.userId,t.taskId),uniqueIndex('one_active_focus_session').on(t.userId).where(sql`status IN ('running','paused')`)]);
export const focusDaily = sqliteTable('focus_daily', {
 userId:text('user_id').notNull(), day:text('day').notNull(), seconds:integer('seconds').notNull().default(0),
},t=>[primaryKey({columns:[t.userId,t.day]})]);

export const coachSettings = sqliteTable('coach_settings', {
 userId:text('user_id').primaryKey(), availableMinutes:integer('available_minutes'), preferences:text('preferences').notNull().default(''), updated:integer('updated').notNull(),
});
export const subjectContext = sqliteTable('subject_context', {
 userId:text('user_id').notNull(), subjectId:text('subject_id').notNull(), examDate:text('exam_date'), syllabus:text('syllabus').notNull().default(''), weakTopics:text('weak_topics').notNull().default('[]'), updated:integer('updated').notNull(),
},t=>[primaryKey({columns:[t.userId,t.subjectId]})]);
export const learningProgress = sqliteTable('learning_progress', {
 userId:text('user_id').notNull(), subjectId:text('subject_id').notNull(), topic:text('topic').notNull(), status:text('status').notNull(), evidence:text('evidence').notNull(), nextReview:text('next_review'), updated:integer('updated').notNull(),
},t=>[primaryKey({columns:[t.userId,t.subjectId,t.topic]})]);
