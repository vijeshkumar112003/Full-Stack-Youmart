import { existsSync } from 'node:fs';
import { z } from 'zod';
import { AppError } from '@youmart/errors';
import { prisma } from '../db';
import { BUILT_IN_VIDEO, mediaFile } from './ad-media';
import { mediaPath } from './ads.service';

// The video in Home's floating window while no paid video ad is live. The admin team can replace
// it (their own video, or an advertiser's), switch it off, or go back to the built-in YouMart one.
// Stored as one row: no row = the built-in video, fileName null = switched off.

const ROW = 'default';
/** The window's video never "ends" (the apps expect an end time on every video). */
const NEVER = '2099-12-31T00:00:00.000Z';
const YOUMART = { name: 'YouMart', headline: 'Shop Easy, Live Better' };

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : undefined));

export const HomeVideoBody = z
  .object({
    fileName: z.string().regex(/^[a-f0-9]{32}\.(mp4|mov)$/),
    layout: z.enum(['PORTRAIT', 'LANDSCAPE']),
    /** An advertiser's video: shown with their name and an "Ad" / "Sponsored" label. */
    sponsored: z.boolean().default(false),
    advertiserName: optionalText(60),
    headline: optionalText(80),
    linkUrl: optionalText(300).pipe(
      z.string().url().startsWith('https://', 'Links must start with https://').optional(),
    ),
  })
  .refine((b) => !b.sponsored || b.advertiserName, {
    message: 'Enter the advertiser’s name.',
    path: ['advertiserName'],
  });
export type HomeVideoBody = z.infer<typeof HomeVideoBody>;

type Row = NonNullable<Awaited<ReturnType<typeof prisma.homeVideo.findUnique>>>;

const findRow = () => prisma.homeVideo.findUnique({ where: { id: ROW } });

const fileExists = (name: string) => {
  const found = mediaFile(name);
  return !!found && existsSync(found.file);
};

function view(row: Row | null) {
  const own = row?.fileName ? row : null;
  const fileName = own?.fileName ?? BUILT_IN_VIDEO;
  return {
    adId: `home-${fileName.slice(0, 32)}`,
    kind: 'VIDEO' as const,
    advertiserName: own?.advertiserName ?? YOUMART.name,
    headline: own?.headline ?? (own?.sponsored ? own.advertiserName! : YOUMART.headline),
    caption: null,
    linkUrl: own?.linkUrl ?? null,
    media: [mediaPath(fileName)],
    layouts: [own?.layout === 'LANDSCAPE' ? ('LANDSCAPE' as const) : ('PORTRAIT' as const)],
    endsAt: NEVER,
    /** YouMart's own video: shown without the "Ad" / "Sponsored" label. */
    house: !own?.sponsored,
  };
}

/** What shoppers see in the window when no paid video ad is live; null = switched off. */
export async function homeVideo() {
  const row = await findRow();
  if (row && !row.fileName) return null;
  // An uploaded file that is gone from the server falls back to the built-in video.
  return view(row?.fileName && fileExists(row.fileName) ? row : null);
}

/** Admin: what is set, and whether its file is still there. */
export async function adminHomeVideo() {
  const row = await findRow();
  return {
    mode: !row ? ('BUILT_IN' as const) : row.fileName ? ('CUSTOM' as const) : ('OFF' as const),
    fileMissing: !!row?.fileName && !fileExists(row.fileName),
    updatedAt: row?.updatedAt.toISOString() ?? null,
    video: await homeVideo(),
  };
}

async function save(data: Omit<Row, 'id' | 'updatedAt'>) {
  await prisma.homeVideo.upsert({
    where: { id: ROW },
    create: { id: ROW, ...data },
    update: data,
  });
  return adminHomeVideo();
}

export async function setHomeVideo(adminId: string, body: HomeVideoBody) {
  const media = await prisma.adMedia.findUnique({ where: { fileName: body.fileName } });
  if (!media?.mimeType.startsWith('video/') || !fileExists(body.fileName)) {
    throw new AppError('VALIDATION_ERROR', 400, 'The video was not found. Please upload it again.');
  }
  return save({
    fileName: body.fileName,
    layout: body.layout,
    sponsored: body.sponsored,
    advertiserName: body.sponsored ? body.advertiserName! : null,
    headline: body.headline ?? null,
    linkUrl: body.linkUrl ?? null,
    updatedBy: adminId,
  });
}

export async function removeHomeVideo(adminId: string) {
  return save({
    fileName: null,
    layout: 'PORTRAIT',
    sponsored: false,
    advertiserName: null,
    headline: null,
    linkUrl: null,
    updatedBy: adminId,
  });
}

/** Back to the built-in YouMart video. */
export async function restoreHomeVideo() {
  await prisma.homeVideo.deleteMany({ where: { id: ROW } });
  return adminHomeVideo();
}
