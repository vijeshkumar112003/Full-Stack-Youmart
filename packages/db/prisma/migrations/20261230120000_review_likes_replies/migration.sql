-- Likes / dislikes on reviews, and customers' replies under them (with likes and reports).
CREATE TABLE "reviews"."review_reaction" (
    "id" TEXT NOT NULL,
    "review_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "value" SMALLINT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "review_reaction_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "review_reaction_review_id_user_id_key" ON "reviews"."review_reaction"("review_id", "user_id");
CREATE INDEX "review_reaction_user_id_idx" ON "reviews"."review_reaction"("user_id");
ALTER TABLE "reviews"."review_reaction" ADD CONSTRAINT "review_reaction_value_check" CHECK ("value" IN (-1, 1));
ALTER TABLE "reviews"."review_reaction" ADD CONSTRAINT "review_reaction_review_id_fkey" FOREIGN KEY ("review_id") REFERENCES "reviews"."review"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "reviews"."review_reply" (
    "id" TEXT NOT NULL,
    "review_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "author_name" VARCHAR(100) NOT NULL,
    "reply_to_name" VARCHAR(100),
    "body" VARCHAR(500) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "hidden_at" TIMESTAMP(3),
    "deleted_at" TIMESTAMP(3),
    CONSTRAINT "review_reply_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "review_reply_review_id_created_at_idx" ON "reviews"."review_reply"("review_id", "created_at");
CREATE INDEX "review_reply_user_id_created_at_idx" ON "reviews"."review_reply"("user_id", "created_at");
ALTER TABLE "reviews"."review_reply" ADD CONSTRAINT "review_reply_review_id_fkey" FOREIGN KEY ("review_id") REFERENCES "reviews"."review"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "reviews"."review_reply_reaction" (
    "id" TEXT NOT NULL,
    "reply_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "value" SMALLINT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "review_reply_reaction_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "review_reply_reaction_reply_id_user_id_key" ON "reviews"."review_reply_reaction"("reply_id", "user_id");
CREATE INDEX "review_reply_reaction_user_id_idx" ON "reviews"."review_reply_reaction"("user_id");
ALTER TABLE "reviews"."review_reply_reaction" ADD CONSTRAINT "review_reply_reaction_value_check" CHECK ("value" IN (-1, 1));
ALTER TABLE "reviews"."review_reply_reaction" ADD CONSTRAINT "review_reply_reaction_reply_id_fkey" FOREIGN KEY ("reply_id") REFERENCES "reviews"."review_reply"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "reviews"."review_reply_report" (
    "id" TEXT NOT NULL,
    "reply_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "review_reply_report_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "review_reply_report_reply_id_user_id_key" ON "reviews"."review_reply_report"("reply_id", "user_id");
CREATE INDEX "review_reply_report_user_id_idx" ON "reviews"."review_reply_report"("user_id");
ALTER TABLE "reviews"."review_reply_report" ADD CONSTRAINT "review_reply_report_reply_id_fkey" FOREIGN KEY ("reply_id") REFERENCES "reviews"."review_reply"("id") ON DELETE CASCADE ON UPDATE CASCADE;

DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'reviews_svc') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
      "reviews"."review_reaction", "reviews"."review_reply",
      "reviews"."review_reply_reaction", "reviews"."review_reply_report"
    TO "reviews_svc";
  END IF;
END $$;
