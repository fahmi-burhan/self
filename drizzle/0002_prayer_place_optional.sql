PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_prayer_log` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`day` text NOT NULL,
	`prayer` text NOT NULL,
	`at` integer NOT NULL,
	`place` text,
	`congregation` integer,
	`qabliyah` integer DEFAULT false NOT NULL,
	`badiyah` integer DEFAULT false NOT NULL,
	`note` text
);
--> statement-breakpoint
INSERT INTO `__new_prayer_log`("id", "created_at", "updated_at", "deleted_at", "day", "prayer", "at", "place", "congregation", "qabliyah", "badiyah", "note") SELECT "id", "created_at", "updated_at", "deleted_at", "day", "prayer", "at", "place", "congregation", "qabliyah", "badiyah", "note" FROM `prayer_log`;--> statement-breakpoint
DROP TABLE `prayer_log`;--> statement-breakpoint
ALTER TABLE `__new_prayer_log` RENAME TO `prayer_log`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `prayer_log_day_idx` ON `prayer_log` (`day`);