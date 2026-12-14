-- Meaningful order numbers: YM-<YYMMDD>-<running number>, e.g. YM-261214-1000. The running number
-- comes from this counter, which starts at 1000 and goes up by one per order (never repeats, even
-- for orders placed at the same moment). Older orders keep their existing numbers.
CREATE SEQUENCE IF NOT EXISTS "orders"."order_number_seq" START WITH 1000 INCREMENT BY 1 MINVALUE 1000;
DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'orders_svc') THEN
    GRANT USAGE, SELECT ON SEQUENCE "orders"."order_number_seq" TO "orders_svc";
  END IF;
END $$;
