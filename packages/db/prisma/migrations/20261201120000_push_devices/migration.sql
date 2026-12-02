-- v1.20 phones that receive push notifications (Expo push tokens).
CREATE TABLE "notifications"."push_device" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "last_seen_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "push_device_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "push_device_token_key" ON "notifications"."push_device"("token");
CREATE INDEX "push_device_user_id_idx" ON "notifications"."push_device"("user_id");
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "notifications"."push_device" TO "notifications_svc";
