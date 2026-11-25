CREATE TABLE `coach_settings` (
	`user_id` text PRIMARY KEY NOT NULL,
	`available_minutes` integer,
	`preferences` text DEFAULT '' NOT NULL,
	`updated` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `learning_progress` (
	`user_id` text NOT NULL,
	`subject_id` text NOT NULL,
	`topic` text NOT NULL,
	`status` text NOT NULL,
	`evidence` text NOT NULL,
	`next_review` text,
	`updated` integer NOT NULL,
	PRIMARY KEY(`user_id`, `subject_id`, `topic`)
);
--> statement-breakpoint
CREATE TABLE `subject_context` (
	`user_id` text NOT NULL,
	`subject_id` text NOT NULL,
	`exam_date` text,
	`syllabus` text DEFAULT '' NOT NULL,
	`weak_topics` text DEFAULT '[]' NOT NULL,
	`updated` integer NOT NULL,
	PRIMARY KEY(`user_id`, `subject_id`)
);
