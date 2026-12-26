/**
 * Đổi link media VSTEP ngoài (cdn.thanhnamnguyen.dev) → file đã tải về máy chủ (/api/v1/static/vstep/...) ngay khi trả JSON.
 * Bảng ánh xạ do scripts/mirror-vstep-media.ts ghi ở uploads/vstep-media/.map.json; nạp lại khi file đổi (so mtime).
 * Không sửa DB (DB dùng chung với bản gốc) — chỉ link nào đã tải thành công mới được đổi, còn lại giữ nguyên.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { NextFunction, Request, Response } from 'express';

const HOST = 'cdn.thanhnamnguyen.dev';
const MAP_LOCAL = path.resolve(__dirname, '../../uploads/vstep-media/.map.json');
// Bản sao đi kèm mã nguồn: máy chủ không có thư mục uploads (file media nằm trên S3) vẫn đổi được link
const MAP_FILE = fs.existsSync(MAP_LOCAL) ? MAP_LOCAL : path.resolve(__dirname, '../../assets/vstep-media-map.json');
const URL_RE = /https?:\/\/cdn\.thanhnamnguyen\.dev\/[^"\\\s]+/g;
let cache: { mtime: number; map: Record<string, string>; back?: Map<string, string> } = { mtime: -1, map: {} };

export function mediaMap(): Record<string, string> {
  try {
    const m = fs.statSync(MAP_FILE).mtimeMs;
    if (m !== cache.mtime) cache = { mtime: m, map: JSON.parse(fs.readFileSync(MAP_FILE, 'utf8')) as Record<string, string> };
  } catch {
    cache = { mtime: -1, map: {} };
  }
  return cache.map;
}

/** Thay mọi link đã có bản tự lưu trong một chuỗi JSON */
export const rewriteMediaJson = (json: string, map = mediaMap()) => (json.includes(HOST) ? json.replace(URL_RE, (u) => map[u] ?? u) : json);

export function mediaMirror(_req: Request, res: Response, next: NextFunction) {
  const json = res.json.bind(res);
  res.json = (body: unknown) => {
    const map = mediaMap();
    if (!Object.keys(map).length) return json(body);
    const s = JSON.stringify(body);
    if (s === undefined || !s.includes(HOST)) return json(body);
    if (!res.get('Content-Type')) res.type('application/json; charset=utf-8');
    return res.send(rewriteMediaJson(s, map));
  };
  next();
}

/** Link gốc trên CDN của một tệp đã tự lưu (tên tệp trong /api/v1/static/vstep/<name>) — nguồn dự phòng khi kho S3 lỗi */
export function originalMediaOf(name: string): string | undefined {
  const map = mediaMap();
  if (!cache.back) cache.back = new Map(Object.entries(map).map(([orig, local]) => [local.slice(local.lastIndexOf('/') + 1), orig]));
  return cache.back.get(name);
}
