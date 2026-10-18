'use client';

import { useRouter } from 'next/navigation';
import { useId, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { savePhoto } from '@/server/actions/account';

/** Draws the picture onto a canvas and re-encodes it as JPEG, which drops location and camera metadata. */
async function reencode(file: File, max = 512): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('encode'))), 'image/jpeg', 0.85));
}

/** Optional profile photo (architecture: "Files"; product decision OD-21: avatar by default). */
export function PhotoPicker({ hasPhoto }: { hasPhoto: boolean }) {
  const id = useId();
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function upload(file: File) {
    setMsg(null);
    start(async () => {
      try {
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('type');
        const blob = await reencode(file);
        const r = await fetch('/api/uploads/avatar', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type: 'image/jpeg', size: blob.size }) });
        if (!r.ok) throw new Error('presign');
        const { url, key } = (await r.json()) as { url: string; key: string };
        const put = await fetch(url, { method: 'PUT', headers: { 'content-type': 'image/jpeg' }, body: blob });
        if (!put.ok) throw new Error('upload');
        if (!(await savePhoto({ key })).ok) throw new Error('save');
        router.refresh();
      } catch {
        setMsg('That photo didn’t upload. Use a JPEG, PNG or WebP under 2 MB.');
      }
    });
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <div className="flex flex-wrap gap-2">
        <label htmlFor={id} className="cursor-pointer rounded-full border-2 border-ctl px-4 py-2 text-label font-semibold hover:bg-tint">
          {pending ? 'Uploading…' : hasPhoto ? 'Change photo' : 'Add a photo'}
        </label>
        <input id={id} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={pending} onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
        {hasPhoto && (
          <Button
            variant="quiet"
            size="sm"
            disabled={pending}
            onClick={() =>
              start(async () => {
                await savePhoto({ key: null });
                router.refresh();
              })
            }
          >
            Remove photo
          </Button>
        )}
      </div>
      {msg && (
        <p role="alert" className="text-small font-semibold text-err">
          {msg}
        </p>
      )}
    </div>
  );
}
