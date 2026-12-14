-- WhatsApp questions with reply buttons, and when a customer confirmed their order there.
ALTER TABLE "orders"."order" ADD COLUMN "customer_confirmed_at" TIMESTAMP(3);

CREATE TABLE "notifications"."whatsapp_question" (
    "id" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "user_id" TEXT,
    "order_id" TEXT,
    "order_number" TEXT,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "answer" TEXT,
    "answered_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "whatsapp_question_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "whatsapp_question_phone_status_created_at_idx" ON "notifications"."whatsapp_question"("phone", "status", "created_at");
CREATE INDEX "whatsapp_question_order_id_idx" ON "notifications"."whatsapp_question"("order_id");

DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'notifications_svc') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "notifications"."whatsapp_question" TO "notifications_svc";
  END IF;
END $$;
