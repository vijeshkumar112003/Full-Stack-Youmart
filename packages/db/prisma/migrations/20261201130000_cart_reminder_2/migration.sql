-- v1.20 the second "still in your cart" reminder (about a day after leaving checkout).
ALTER TABLE "notifications"."checkout_nudge" ADD COLUMN "second_sent_at" TIMESTAMP(3);
