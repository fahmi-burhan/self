CREATE TABLE `app_rule` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`package_name` text NOT NULL,
	`label` text NOT NULL,
	`mode` text NOT NULL,
	`session_limit_sec` integer NOT NULL,
	`daily_limit_sec` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX `app_rule_package_idx` ON `app_rule` (`package_name`);--> statement-breakpoint
CREATE TABLE `baseline` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`start_day` text NOT NULL,
	`end_day` text NOT NULL,
	`data` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `habit` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`name` text NOT NULL,
	`alias` text,
	`hidden` integer DEFAULT false NOT NULL,
	`kind` text NOT NULL,
	`form` text NOT NULL,
	`source` text DEFAULT 'manual' NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `habit_log` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`habit_id` text NOT NULL,
	`start_at` integer NOT NULL,
	`end_at` integer,
	`note` text,
	FOREIGN KEY (`habit_id`) REFERENCES `habit`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `habit_log_start_idx` ON `habit_log` (`start_at`);--> statement-breakpoint
CREATE TABLE `journal` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`day` text NOT NULL,
	`body` text NOT NULL,
	`prompt` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `journal_day_idx` ON `journal` (`day`);--> statement-breakpoint
CREATE TABLE `notif_sample` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`package_name` text NOT NULL,
	`posted_at` integer NOT NULL,
	`title` text,
	`body` text,
	`expires_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `prayer_log` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`day` text NOT NULL,
	`prayer` text NOT NULL,
	`at` integer NOT NULL,
	`place` text NOT NULL,
	`congregation` integer NOT NULL,
	`qabliyah` integer DEFAULT false NOT NULL,
	`badiyah` integer DEFAULT false NOT NULL,
	`note` text
);
--> statement-breakpoint
CREATE INDEX `prayer_log_day_idx` ON `prayer_log` (`day`);--> statement-breakpoint
CREATE TABLE `reflection` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`week_start` text NOT NULL,
	`gratitude` text,
	`improve` text,
	`intention` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `reflection_week_idx` ON `reflection` (`week_start`);--> statement-breakpoint
CREATE TABLE `setting` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`key` text NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `setting_key_idx` ON `setting` (`key`);--> statement-breakpoint
CREATE TABLE `sleep_log` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`start_at` integer NOT NULL,
	`end_at` integer NOT NULL,
	`kind` text NOT NULL,
	`source` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `sleep_log_end_idx` ON `sleep_log` (`end_at`);--> statement-breakpoint
CREATE TABLE `usage_session` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`package_name` text NOT NULL,
	`label` text NOT NULL,
	`start_at` integer NOT NULL,
	`end_at` integer NOT NULL,
	`intent` text,
	`pip` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE INDEX `usage_session_start_idx` ON `usage_session` (`start_at`);