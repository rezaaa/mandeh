CREATE TYPE "public"."cheque_status" AS ENUM('pending', 'deposited', 'paid', 'bounced', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."payment_status" AS ENUM('pending', 'partial', 'paid');--> statement-breakpoint
CREATE TABLE "cheque_links" (
	"id" serial PRIMARY KEY NOT NULL,
	"cheque_id" integer NOT NULL,
	"payment_id" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cheques" (
	"id" serial PRIMARY KEY NOT NULL,
	"cheque_number" text NOT NULL,
	"amount" bigint NOT NULL,
	"bank_name" text NOT NULL,
	"payee" text NOT NULL,
	"due_date" date NOT NULL,
	"status" "cheque_status" DEFAULT 'pending' NOT NULL,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "custom_reminders" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"due_date" date NOT NULL,
	"note" text,
	"done" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "payments" (
	"id" serial PRIMARY KEY NOT NULL,
	"plan_id" integer NOT NULL,
	"seq" integer NOT NULL,
	"due_date" date NOT NULL,
	"amount" bigint NOT NULL,
	"paid_amount" bigint DEFAULT 0 NOT NULL,
	"status" "payment_status" DEFAULT 'pending' NOT NULL,
	"is_annual_fee" boolean DEFAULT false NOT NULL,
	"paid_at" timestamp,
	"notes" text
);
--> statement-breakpoint
CREATE TABLE "plans" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"principal" bigint DEFAULT 0 NOT NULL,
	"interest_rate" integer DEFAULT 0 NOT NULL,
	"installment_count" integer NOT NULL,
	"installment_amount" bigint NOT NULL,
	"start_j_year" integer NOT NULL,
	"start_j_month" integer NOT NULL,
	"due_day" integer NOT NULL,
	"first_installment_at_start" boolean DEFAULT false NOT NULL,
	"annual_fee" bigint DEFAULT 0 NOT NULL,
	"annual_fee_j_month" integer,
	"late_fee" bigint DEFAULT 0 NOT NULL,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "cheque_links" ADD CONSTRAINT "cheque_links_cheque_id_cheques_id_fk" FOREIGN KEY ("cheque_id") REFERENCES "public"."cheques"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cheque_links" ADD CONSTRAINT "cheque_links_payment_id_payments_id_fk" FOREIGN KEY ("payment_id") REFERENCES "public"."payments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_plan_id_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."plans"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "cheque_payment_unique" ON "cheque_links" USING btree ("cheque_id","payment_id");