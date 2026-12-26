/**
 * Kho lưu file tải lên. Khoá (key) dạng "<thư mục>/<tên tệp>", vd "recordings/<uuid>.webm" — trùng đường dẫn trong backend/uploads.
 * - Có S3_BUCKET: lưu trên AWS S3 (bucket private). Phát file bằng 302 → link ký tạm thời (giữ nguyên link /api/v1/... trong DB).
 * - Không có: lưu ổ đĩa backend/uploads như trước (chạy local).
 */
import fs from 'node:fs';
import path from 'node:path';
import type { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { NextFunction, Request, Response } from 'express';
import { CopyObjectCommand, DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from '../config/env';

export const UPLOAD_ROOT = path.resolve(__dirname, '../../uploads');
export const useS3 = !!env.S3_BUCKET;
const s3 = useS3
  ? new S3Client({
      region: env.S3_REGION,
      ...(env.S3_ENDPOINT ? { endpoint: env.S3_ENDPOINT, requestChecksumCalculation: 'WHEN_REQUIRED' as const, responseChecksumValidation: 'WHEN_REQUIRED' as const } : {}),
      ...(env.S3_ACCESS_KEY_ID ? { credentials: { accessKeyId: env.S3_ACCESS_KEY_ID, secretAccessKey: env.S3_SECRET_ACCESS_KEY } } : {}),
    })
  : null;
const Bucket = env.S3_BUCKET;

const local = (key: string) => {
  const p = path.resolve(UPLOAD_ROOT, key);
  if (!p.startsWith(UPLOAD_ROOT + path.sep)) throw new Error('Khoá tệp không hợp lệ');
  return p;
};
const notFoundErr = (e: unknown) => {
  const x = e as { name?: string; $metadata?: { httpStatusCode?: number } };
  return x?.name === 'NotFound' || x?.name === 'NoSuchKey' || x?.$metadata?.httpStatusCode === 404;
};

export async function putFile(key: string, body: Buffer, contentType: string) {
  if (s3) return void (await s3.send(new PutObjectCommand({ Bucket, Key: key, Body: body, ContentType: contentType })));
  const p = local(key);
  await fs.promises.mkdir(path.dirname(p), { recursive: true });
  await fs.promises.writeFile(p, body);
}

/**
 * Ghi tệp lớn (video) theo luồng: dữ liệu chảy thẳng từ request lên S3/B2 hoặc ra đĩa, không giữ cả tệp trong RAM
 * (express.raw 500 MB làm máy chủ 512 MB tràn bộ nhớ). size = Content-Length của request (bắt buộc với PutObject dạng luồng).
 */
export async function putStream(key: string, body: Readable, contentType: string, size: number) {
  if (s3) return void (await s3.send(new PutObjectCommand({ Bucket, Key: key, Body: body, ContentLength: size, ContentType: contentType })));
  const p = local(key);
  await fs.promises.mkdir(path.dirname(p), { recursive: true });
  try {
    await pipeline(body, fs.createWriteStream(p));
  } catch (e) {
    await fs.promises.rm(p, { force: true });
    throw e;
  }
}

/** Kích thước tệp (byte) hoặc null nếu không có */
export async function fileSize(key: string): Promise<number | null> {
  if (s3) {
    try {
      return (await s3.send(new HeadObjectCommand({ Bucket, Key: key }))).ContentLength ?? 0;
    } catch (e) {
      if (notFoundErr(e)) return null;
      throw e;
    }
  }
  const st = await fs.promises.stat(local(key)).catch(() => null);
  return st?.isFile() ? st.size : null;
}

export async function readFile(key: string): Promise<Buffer | null> {
  if (s3) {
    try {
      const r = await s3.send(new GetObjectCommand({ Bucket, Key: key }));
      return Buffer.from(await r.Body!.transformToByteArray());
    } catch (e) {
      if (notFoundErr(e)) return null;
      throw e;
    }
  }
  return fs.promises.readFile(local(key)).catch(() => null);
}

export async function removeFile(key: string) {
  if (s3) return void (await s3.send(new DeleteObjectCommand({ Bucket, Key: key })));
  await fs.promises.rm(local(key), { force: true });
}

export async function moveFile(from: string, to: string) {
  if (s3) {
    await s3.send(new CopyObjectCommand({ Bucket, Key: to, CopySource: `${Bucket}/${encodeURIComponent(from)}` }));
    await s3.send(new DeleteObjectCommand({ Bucket, Key: from }));
    return;
  }
  await fs.promises.rename(local(from), local(to));
}

/** Link ký tạm thời: hiệu lực 12 giờ, dùng lại cùng một link trong 6 giờ để trình duyệt cache được */
const SIGN_TTL = 12 * 3600;
const REUSE_MS = 6 * 3600_000;
const signed = new Map<string, { url: string; at: number }>();
async function signedUrl(key: string, o: { contentType?: string; disposition?: string; cache?: string }) {
  const id = `${key}|${o.contentType ?? ''}|${o.disposition ?? ''}`;
  const hit = signed.get(id);
  if (hit && Date.now() - hit.at < REUSE_MS) return hit.url;
  const url = await getSignedUrl(
    s3!,
    new GetObjectCommand({ Bucket, Key: key, ResponseContentType: o.contentType, ResponseContentDisposition: o.disposition, ResponseCacheControl: o.cache ?? 'private, max-age=21600' }),
    { expiresIn: SIGN_TTL }
  );
  if (signed.size > 20000) signed.clear();
  signed.set(id, { url, at: Date.now() });
  return url;
}

/** Gửi tệp về trình duyệt: S3 → 302 sang link ký (hỗ trợ Range để tua audio/video); local → sendFile */
export async function sendStored(res: Response, key: string, o: { contentType?: string; disposition?: string; cache?: string } = {}) {
  if (s3) {
    res.setHeader('Cache-Control', 'no-store');
    return res.redirect(302, await signedUrl(key, o));
  }
  const headers: Record<string, string> = { 'Cache-Control': o.cache ?? 'public, max-age=604800' };
  if (o.contentType) headers['Content-Type'] = o.contentType;
  if (o.disposition) headers['Content-Disposition'] = o.disposition;
  res.sendFile(local(key), { headers, dotfiles: 'deny' }, (err) => {
    if (err && !res.headersSent) res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Không tìm thấy tệp' } });
  });
}

/** B2 hết hạn mức ngày (403 "cap exceeded") → mọi link ký đều lỗi. Thử 1 request 1 byte, tối đa mỗi 10 phút một lần */
const PROBE_MS = 10 * 60_000;
const probe = { ok: true, at: 0 };
async function storageReachable(key: string) {
  if (!s3 || Date.now() - probe.at < PROBE_MS) return probe.ok;
  probe.at = Date.now();
  try {
    const r = await fetch(await signedUrl(key, {}), { headers: { Range: 'bytes=0-0' }, signal: AbortSignal.timeout(5000) });
    probe.ok = r.status !== 403;
  } catch {
    probe.ok = true; // lỗi mạng tạm thời: vẫn dùng S3
  }
  return probe.ok;
}

const SAFE_NAME = /^[\w.-]+$/;
/** Thay express.static cho một thư mục: GET /<tên tệp> → tệp "<dir>/<tên tệp>".
 *  `fallback(name)` = link gốc của tệp (nếu có): dùng khi kho S3 đang bị khoá do vượt hạn mức */
export const serveDir = (dir: string, cache = 'public, max-age=604800', fallback?: (name: string) => string | undefined) => async (req: Request, res: Response, next: NextFunction) => {
  try {
    const name = decodeURIComponent(req.path.replace(/^\//, ''));
    if (!SAFE_NAME.test(name) || name.startsWith('.')) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Không tìm thấy tệp' } });
    const key = `${dir}/${name}`;
    const alt = s3 && fallback ? fallback(name) : undefined;
    if (alt && !(await storageReachable(key))) {
      res.setHeader('Cache-Control', 'no-store');
      return res.redirect(302, alt);
    }
    if (!s3 && (await fileSize(key)) === null) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Không tìm thấy tệp' } });
    await sendStored(res, key, { cache });
  } catch (e) {
    next(e);
  }
};
