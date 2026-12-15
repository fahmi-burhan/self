CREATE TABLE `news_feedback` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`item_id` text NOT NULL,
	`choice` text NOT NULL,
	`reasons` text NOT NULL,
	`at` integer NOT NULL,
	`sent_at` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX `news_feedback_item_idx` ON `news_feedback` (`item_id`);--> statement-breakpoint
CREATE TABLE `news_item` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`day` text NOT NULL,
	`rank` integer NOT NULL,
	`category` text NOT NULL,
	`title` text NOT NULL,
	`summary` text NOT NULL,
	`url` text NOT NULL,
	`sources` text NOT NULL,
	`outside` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `news_item_day_idx` ON `news_item` (`day`,`rank`);