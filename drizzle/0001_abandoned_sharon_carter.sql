ALTER TABLE `sessions` ADD `task_id` text;--> statement-breakpoint
CREATE INDEX `sessions_user_task` ON `sessions` (`user_id`,`task_id`);