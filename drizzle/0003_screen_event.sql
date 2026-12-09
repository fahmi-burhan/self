CREATE TABLE `screen_event` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`at` integer NOT NULL,
	`on` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `screen_event_at_idx` ON `screen_event` (`at`,`on`);