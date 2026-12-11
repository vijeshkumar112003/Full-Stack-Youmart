-- Ads: the advertiser picks PORTRAIT or LANDSCAPE for each photo / video, and the ad is shown in
-- that shape. One entry per media file, same order. NULL (older ads) = the original look:
-- photos landscape, video portrait.
ALTER TABLE "sellers"."ad_campaign" ADD COLUMN "media_layouts" JSONB;
