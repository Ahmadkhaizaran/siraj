-- Siraj 2.0: personal accounts by email. Adds three new tables; nothing existing changes.
CREATE TABLE IF NOT EXISTS siraj."member_accounts" (
  "user_id" text PRIMARY KEY NOT NULL REFERENCES siraj."users" ("id"),
  "email" text NOT NULL,
  "lang" text NOT NULL DEFAULT 'ar',
  "created_at" text NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "member_accounts_email_unique" ON siraj."member_accounts" ("email");
ALTER TABLE siraj."member_accounts" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS siraj."email_codes" (
  "email" text NOT NULL,
  "purpose" text NOT NULL,
  "code_hash" text NOT NULL,
  "payload" text NOT NULL,
  "attempts" bigint NOT NULL DEFAULT 0,
  "expires_at" bigint NOT NULL,
  "created_at" text NOT NULL,
  PRIMARY KEY ("email","purpose")
);
ALTER TABLE siraj."email_codes" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS siraj."personal_data" (
  "user_id" text PRIMARY KEY NOT NULL REFERENCES siraj."users" ("id"),
  "data" text NOT NULL,
  "updated_at" bigint NOT NULL
);
ALTER TABLE siraj."personal_data" ENABLE ROW LEVEL SECURITY;
