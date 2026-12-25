'use client';

import { useEffect, useRef, useState } from 'react';
import { RotateCcw, Trash2, Upload } from 'lucide-react';
import { API_URL } from '@/lib/api';
import { detectLayout } from '@/lib/ads';
import { adminFetch, fmtDateTime, type AdminHomeVideo } from '@/lib/admin';
import { Badge, Button, Card, ErrorNote, Field, inputClass, useAdminData, useToast } from './ui';

const PATH = '/admin/sellers/ads/home-video';
const MAX_MB = 60;

/**
 * Admin -> Advertisements: the video in Home's floating window. A paid video ad takes the window by
 * itself while it is live; the rest of the time this one plays. It can be replaced (YouMart's own
 * video or an advertiser's), removed, or set back to the built-in YouMart video.
 */
export function HomeVideoCard() {
  const toast = useToast();
  const { data, setData, error } = useAdminData(() => adminFetch<AdminHomeVideo>(PATH), []);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [sponsored, setSponsored] = useState(false);
  const [name, setName] = useState('');
  const [headline, setHeadline] = useState('');
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState<'save' | 'remove' | 'restore' | null>(null);
  const picker = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!file) return setPreview(null);
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const pick = (chosen: File | undefined) => {
    if (!chosen) return;
    if (!['video/mp4', 'video/quicktime'].includes(chosen.type)) {
      toast.fail(new Error('Choose an MP4 or MOV video.'));
    } else if (chosen.size > MAX_MB * 1024 * 1024) {
      toast.fail(new Error(`Videos can be up to ${MAX_MB} MB.`));
    } else {
      setFile(chosen);
      setSponsored(false);
      setName('');
      setHeadline('');
      setLink('');
    }
  };

  const run = async (kind: 'save' | 'remove' | 'restore', done: string, work: () => Promise<AdminHomeVideo>) => {
    setBusy(kind);
    try {
      setData(await work());
      setFile(null);
      toast.ok(done);
    } catch (failure) {
      toast.fail(failure);
    } finally {
      setBusy(null);
    }
  };

  const save = () =>
    run('save', 'This video now plays on Home', async () => {
      const layout = await detectLayout(file!, 'PORTRAIT');
      const { fileName } = await adminFetch<{ fileName: string }>(`${PATH}/upload`, { method: 'POST', body: file });
      return adminFetch<AdminHomeVideo>(PATH, {
        method: 'PUT',
        body: {
          fileName,
          layout,
          sponsored,
          advertiserName: sponsored ? name : undefined,
          headline: headline || undefined,
          linkUrl: link || undefined,
        },
      });
    });

  const remove = () => {
    if (!window.confirm('Remove this video from Home? No video will play there until you add one or a paid video ad is live.')) return;
    void run('remove', 'Video removed from Home', () => adminFetch<AdminHomeVideo>(PATH, { method: 'DELETE' }));
  };
  const restore = () =>
    run('restore', 'The YouMart video plays on Home again', () => adminFetch<AdminHomeVideo>(`${PATH}/restore`, { method: 'POST' }));

  const playing = data?.video ?? null;
  const src = preview ?? (playing ? `${API_URL}${playing.media[0]}` : null);

  return (
    <Card title="Default video on Home" className="mb-[14px]">
      <div className="flex flex-wrap gap-[16px] p-[16px]">
        <div className="flex h-[176px] w-[99px] shrink-0 items-center justify-center overflow-hidden rounded-[12px] bg-[#0f172a] text-center text-[12px] text-white/70">
          {src ? <video key={src} src={src} controls muted playsInline preload="metadata" className="size-full object-contain" /> : 'No video'}
        </div>
        <div className="flex min-w-[240px] flex-1 flex-col gap-[10px] text-[13px] text-[#5d6b85]">
          {error && <ErrorNote message={error} />}
          <p>
            Plays in the small window on Home (website and app). A paid video ad takes its place automatically while it is live, then this one comes back.
          </p>
          {file ? (
            <>
              <label className="flex items-center gap-[8px] text-[13.5px] font-semibold text-[#0b1b3f]">
                <input type="checkbox" checked={sponsored} onChange={(e) => setSponsored(e.target.checked)} className="size-[16px] accent-[#0142aa]" />
                This is an advertiser’s video (shows the “Sponsored” label)
              </label>
              <div className="grid grid-cols-1 gap-[10px] md:grid-cols-3">
                {sponsored && (
                  <Field label="Advertiser name">
                    <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} className={inputClass} />
                  </Field>
                )}
                <Field label="Headline (optional)">
                  <input value={headline} onChange={(e) => setHeadline(e.target.value)} maxLength={80} className={inputClass} />
                </Field>
                <Field label="Link (optional)">
                  <input value={link} onChange={(e) => setLink(e.target.value)} maxLength={300} placeholder="https://" className={inputClass} />
                </Field>
              </div>
              <div className="flex flex-wrap gap-[8px]">
                <Button variant="primary" icon={Upload} busy={busy === 'save'} disabled={sponsored && !name.trim()} onClick={() => void save()}>
                  Play this video on Home
                </Button>
                <Button disabled={busy === 'save'} onClick={() => setFile(null)}>
                  Cancel
                </Button>
              </div>
            </>
          ) : data ? (
            <>
              <div className="flex flex-wrap items-center gap-[8px]">
                {data.mode === 'OFF' ? (
                  <Badge tone="grey">Removed: nothing plays</Badge>
                ) : (
                  <Badge tone="green">{data.mode === 'BUILT_IN' || data.fileMissing ? 'YouMart video' : 'Your uploaded video'}</Badge>
                )}
                {playing && !playing.house && <span className="font-semibold text-[#0b1b3f]">Sponsored by {playing.advertiserName}</span>}
                {data.updatedAt && <span>Changed {fmtDateTime(data.updatedAt)}</span>}
              </div>
              {data.fileMissing && (
                <p className="text-[#991b1b]">The uploaded video is no longer on the server, so the YouMart video is playing. Please upload it again.</p>
              )}
              <div className="flex flex-wrap gap-[8px]">
                <Button variant="primary" icon={Upload} disabled={!!busy} onClick={() => picker.current?.click()}>
                  Upload another video
                </Button>
                {data.mode !== 'BUILT_IN' && (
                  <Button icon={RotateCcw} busy={busy === 'restore'} disabled={!!busy} onClick={() => void restore()}>
                    Use the YouMart video
                  </Button>
                )}
                {data.mode !== 'OFF' && (
                  <Button icon={Trash2} busy={busy === 'remove'} disabled={!!busy} onClick={remove}>
                    Remove video
                  </Button>
                )}
              </div>
            </>
          ) : null}
          <input
            ref={picker}
            type="file"
            accept="video/mp4,video/quicktime"
            className="hidden"
            onChange={(e) => {
              pick(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </div>
      </div>
      {toast.node}
    </Card>
  );
}
