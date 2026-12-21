-- Business expenses not tied to one order (rent, packaging, salaries...), for Profit & Loss.
CREATE TABLE "orders"."business_expense" (
    "id" TEXT NOT NULL,
    "spent_on" DATE NOT NULL,
    "category" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "note" TEXT,
    "created_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(3),
    CONSTRAINT "business_expense_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "business_expense_spent_on_idx" ON "orders"."business_expense"("spent_on");

DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'orders_svc') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "orders"."business_expense" TO "orders_svc";
  END IF;
END $$;
