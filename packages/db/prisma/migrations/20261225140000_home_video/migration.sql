-- The video in Home's floating window when no paid video ad is live (Admin -> Advertisements).
-- One row at most: no row = the built-in YouMart video, file_name NULL = switched off.
CREATE TABLE "sellers"."home_video" (
    "id" TEXT NOT NULL,
    "file_name" TEXT,
    "layout" TEXT NOT NULL DEFAULT 'PORTRAIT',
    "sponsored" BOOLEAN NOT NULL DEFAULT false,
    "advertiser_name" TEXT,
    "headline" TEXT,
    "link_url" TEXT,
    "updated_by" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "home_video_pkey" PRIMARY KEY ("id")
);

DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'sellers_svc') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "sellers"."home_video" TO "sellers_svc";
  END IF;
END $$;
