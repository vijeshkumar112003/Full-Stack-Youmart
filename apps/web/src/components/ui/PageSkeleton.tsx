// Instant placeholders shown the moment a category / product / search link is tapped, while the
// server builds the real page (app/**/loading.tsx). Without them the old page stayed frozen after a
// tap on a phone, so it looked like the tap had not worked.

function Bone({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`animate-pulse rounded-[10px] bg-[#e9edf3] ${className}`} />;
}

function CardBone() {
  return (
    <div className="rounded-[14px] border border-card-border bg-white p-[8px]">
      <Bone className="aspect-square w-full" />
      <Bone className="mt-[10px] h-[12px] w-[90%]" />
      <Bone className="mt-[6px] h-[12px] w-[60%]" />
      <Bone className="mt-[10px] h-[16px] w-[45%]" />
      <Bone className="mt-[10px] h-[34px] w-full" />
    </div>
  );
}

/** Category and search results: (phone) side rail + 2 columns, (desktop) a wide grid. */
export function ListingSkeleton() {
  return (
    <div role="status" aria-label="Loading products" className="mx-auto w-full max-w-[1440px] lg:px-[24px] lg:py-[20px]">
      <span className="sr-only">Loading…</span>
      <div className="flex gap-[10px] lg:gap-[24px]">
        {/* Phone: the sub-category rail. Desktop: the filter sidebar. */}
        <div className="w-[72px] shrink-0 space-y-[14px] border-r border-card-border bg-white px-[8px] py-[10px] lg:w-[260px] lg:rounded-[16px] lg:border lg:p-[16px]">
          {Array.from({ length: 7 }, (_, i) => (
            <div key={i} className="flex flex-col items-center gap-[6px] lg:flex-row">
              <Bone className="size-[48px] shrink-0 rounded-[12px] lg:size-[36px]" />
              <Bone className="h-[10px] w-[48px] lg:w-[140px]" />
            </div>
          ))}
        </div>
        <div className="min-w-0 flex-1 py-[10px] pr-[10px] lg:p-0">
          <Bone className="h-[20px] w-[55%] lg:h-[28px] lg:w-[320px]" />
          <div className="mt-[12px] flex gap-[8px]">
            {Array.from({ length: 4 }, (_, i) => (
              <Bone key={i} className="h-[34px] w-[72px] rounded-full lg:w-[110px]" />
            ))}
          </div>
          <div className="mt-[14px] grid grid-cols-2 gap-[10px] md:grid-cols-3 lg:grid-cols-5 lg:gap-[16px]">
            {Array.from({ length: 10 }, (_, i) => (
              <div key={i} className={i >= 4 ? 'hidden md:block' : ''}>
                <CardBone />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Product page: gallery + title, price and buy buttons. */
export function ProductSkeleton() {
  return (
    <div role="status" aria-label="Loading product" className="mx-auto w-full max-w-[1280px] px-[14px] py-[14px] lg:px-[24px] lg:py-[24px]">
      <span className="sr-only">Loading…</span>
      <div className="grid gap-[18px] lg:grid-cols-[1.1fr_1fr] lg:gap-[32px]">
        <div>
          <Bone className="aspect-square w-full rounded-[18px]" />
          <div className="mt-[10px] flex gap-[8px]">
            {Array.from({ length: 5 }, (_, i) => (
              <Bone key={i} className="size-[56px] rounded-[10px] lg:size-[72px]" />
            ))}
          </div>
        </div>
        <div>
          <Bone className="h-[14px] w-[30%]" />
          <Bone className="mt-[12px] h-[22px] w-[95%] lg:h-[28px]" />
          <Bone className="mt-[8px] h-[22px] w-[70%] lg:h-[28px]" />
          <Bone className="mt-[16px] h-[14px] w-[40%]" />
          <Bone className="mt-[18px] h-[34px] w-[50%]" />
          <div className="mt-[22px] grid grid-cols-2 gap-[10px]">
            <Bone className="h-[46px] w-full rounded-[12px]" />
            <Bone className="h-[46px] w-full rounded-[12px]" />
          </div>
          <div className="mt-[22px] space-y-[10px]">
            {Array.from({ length: 5 }, (_, i) => (
              <Bone key={i} className="h-[12px] w-full" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
