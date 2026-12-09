CREATE TABLE `monitor_gap` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`start_at` integer NOT NULL,
	`end_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `monitor_gap_start_idx` ON `monitor_gap` (`start_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `usage_session_pkg_start_idx` ON `usage_session` (`package_name`,`start_at`);