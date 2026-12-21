-- The delivery date an admin fixes before sending the WhatsApp "confirm your order".
ALTER TABLE "orders"."order" ADD COLUMN "delivery_date" DATE,
ADD COLUMN "delivery_confirm_sent_at" TIMESTAMP(3);

-- The admins' shipping sheet per order (was kept in Excel).
CREATE TABLE "orders"."order_shipping_sheet" (
    "order_id" TEXT NOT NULL,
    "amount_received_date" DATE,
    "bank_name" TEXT,
    "supplier_name" TEXT,
    "supplier_phone" TEXT,
    "amazon_order" TEXT,
    "amazon_delivery_date" DATE,
    "amazon_price" DECIMAL(12,2),
    "pickup_address" TEXT,
    "shipping_service" TEXT,
    "shipping_date" DATE,
    "courier_amount" DECIMAL(12,2),
    "total" DECIMAL(12,2),
    "notes" TEXT,
    "updated_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "order_shipping_sheet_pkey" PRIMARY KEY ("order_id")
);
ALTER TABLE "orders"."order_shipping_sheet" ADD CONSTRAINT "order_shipping_sheet_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"."order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Ads paid by card / UPI (Razorpay) instead of the wallet.
CREATE TABLE "payments"."ad_payment" (
    "id" TEXT NOT NULL,
    "ad_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "status" "payments"."WalletTopupStatus" NOT NULL DEFAULT 'CREATED',
    "razorpay_order_id" TEXT,
    "razorpay_payment_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ad_payment_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ad_payment_ad_id_idx" ON "payments"."ad_payment"("ad_id");
CREATE INDEX "ad_payment_razorpay_order_id_idx" ON "payments"."ad_payment"("razorpay_order_id");

DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'orders_svc') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "orders"."order_shipping_sheet" TO "orders_svc";
  END IF;
  IF EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'payments_svc') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "payments"."ad_payment" TO "payments_svc";
  END IF;
END $$;
