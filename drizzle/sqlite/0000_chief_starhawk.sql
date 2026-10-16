CREATE TABLE `cheque_links` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`cheque_id` integer NOT NULL,
	`payment_id` integer NOT NULL,
	FOREIGN KEY (`cheque_id`) REFERENCES `cheques`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`payment_id`) REFERENCES `payments`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `cheque_payment_unique` ON `cheque_links` (`cheque_id`,`payment_id`);--> statement-breakpoint
CREATE TABLE `cheques` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`cheque_number` text NOT NULL,
	`amount` integer NOT NULL,
	`bank_name` text NOT NULL,
	`payee` text NOT NULL,
	`due_date` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`notes` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `custom_reminders` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`title` text NOT NULL,
	`due_date` text NOT NULL,
	`note` text,
	`done` integer DEFAULT false NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `payments` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`plan_id` integer NOT NULL,
	`seq` integer NOT NULL,
	`due_date` text NOT NULL,
	`amount` integer NOT NULL,
	`paid_amount` integer DEFAULT 0 NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`is_annual_fee` integer DEFAULT false NOT NULL,
	`paid_at` integer,
	`notes` text,
	FOREIGN KEY (`plan_id`) REFERENCES `plans`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `plans` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`title` text NOT NULL,
	`principal` integer DEFAULT 0 NOT NULL,
	`interest_rate` integer DEFAULT 0 NOT NULL,
	`installment_count` integer NOT NULL,
	`installment_amount` integer NOT NULL,
	`start_j_year` integer NOT NULL,
	`start_j_month` integer NOT NULL,
	`due_day` integer NOT NULL,
	`first_installment_at_start` integer DEFAULT false NOT NULL,
	`annual_fee` integer DEFAULT 0 NOT NULL,
	`annual_fee_j_month` integer,
	`late_fee` integer DEFAULT 0 NOT NULL,
	`notes` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
