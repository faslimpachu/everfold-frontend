'use client';

/**
 * Makes a phone photo uploadable before it leaves the browser.
 *
 * - Requests to the API pass through the storefront host (Vercel), which refuses bodies over ~4.5 MB, while a
 *   recent iPhone photo is 3-12 MB. Larger photos are re-encoded as JPEG at full resolution (quality first,
 *   size last), which keeps them sharp enough to print.
 * - iPhones save HDR camera shots as a multi-picture JPEG ("MPO"), and some files arrive as HEIC. Both are
 *   re-encoded to a plain JPEG.
 * Anything the browser can't decode is sent unchanged and the server explains what is wrong.
 */

export const UPLOAD_BODY_LIMIT = 4 * 1024 * 1024; // under the host's 4.5 MB request limit, with room for the form
const IOS_CANVAS_MAX_PIXELS = 16_000_000; // iOS Safari refuses larger canvases

const PLAIN_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

function isHeic(file: File): boolean {
  return /image\/hei[cf]/i.test(file.type) || /\.hei[cf]$/i.test(file.name);
}

/** A JPEG carrying extra pictures (MPF segment, used for iPhone HDR gain maps). */
async function isMultiPictureJpeg(file: File): Promise<boolean> {
  if (file.type !== 'image/jpeg' && !/\.jpe?g$/i.test(file.name)) return false;
  const head = new Uint8Array(await file.slice(0, 128 * 1024).arrayBuffer());
  for (let i = 0; i < head.length - 3; i++) {
    if (head[i] === 0x4d && head[i + 1] === 0x50 && head[i + 2] === 0x46 && head[i + 3] === 0x00) return true; // "MPF\0"
  }
  return false;
}

export async function needsPreparing(file: File): Promise<boolean> {
  if (isHeic(file)) return true;
  if (file.size > UPLOAD_BODY_LIMIT) return true;
  if (!PLAIN_TYPES.includes(file.type) && !/\.(jpe?g|png|webp)$/i.test(file.name)) return false; // let the server refuse it
  return isMultiPictureJpeg(file);
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('decode'));
    };
    img.src = url; // browsers apply the photo's EXIF rotation when drawing an <img>
  });
}

function toBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
}

/** Returns the file to upload: the original when it is fine as it is, otherwise a plain JPEG under the limit. */
export async function preparePhoto(file: File): Promise<File> {
  if (!(await needsPreparing(file))) return file;
  let img: HTMLImageElement;
  try {
    img = await loadImage(file);
  } catch {
    return file;
  }
  let w = img.naturalWidth;
  let h = img.naturalHeight;
  if (!w || !h) return file;
  const fit = Math.min(1, Math.sqrt(IOS_CANVAS_MAX_PIXELS / (w * h)));
  w = Math.floor(w * fit);
  h = Math.floor(h * fit);

  const canvas = document.createElement('canvas');
  const name = `${file.name.replace(/\.[^.]+$/, '') || 'photo'}.jpg`;
  try {
    for (let attempt = 0; attempt < 8; attempt++) {
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return file;
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      for (const quality of [0.92, 0.86, 0.8]) {
        const blob = await toBlob(canvas, quality);
        if (!blob) return file;
        if (blob.size <= UPLOAD_BODY_LIMIT) return new File([blob], name, { type: 'image/jpeg', lastModified: file.lastModified });
      }
      w = Math.floor(w * 0.85);
      h = Math.floor(h * 0.85);
    }
  } finally {
    canvas.width = 0; // release the bitmap memory at once (iOS keeps it otherwise)
    canvas.height = 0;
  }
  return file;
}
