/**
 * Tách mỗi trang thành chunk riêng (code splitting theo route) — trang chỉ tải khi mở lần đầu.
 *   const Page = lazyPage(() => import('@/roles/x/Page'), 'Page')
 * Tải chunk thất bại (thường do vừa deploy bản mới, chunk cũ không còn) → tải lại trang 1 lần để lấy bản mới;
 * vẫn lỗi thì để RouteError hiển thị.
 */
import React, { Suspense } from 'react';

const RELOAD_KEY = 'orbi:chunk-reload';

export function isChunkError(e: unknown) {
  const m = String((e as Error)?.message ?? e);
  return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|ChunkLoadError/i.test(m);
}

/** Lỗi tải chunk → reload 1 lần / phiên (tránh vòng lặp reload) */
export function reloadOnceForChunk(e: unknown): boolean {
  if (!isChunkError(e)) return false;
  try {
    if (sessionStorage.getItem(RELOAD_KEY)) return false;
    sessionStorage.setItem(RELOAD_KEY, '1');
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}

export const PageLoader: React.FC = () => (
  <div className="flex min-h-[40vh] items-center justify-center" role="status" aria-live="polite">
    <span className="h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-indigo-600" aria-hidden />
    <span className="sr-only">Đang tải trang…</span>
  </div>
);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function lazyPage<M extends Record<string, any>, K extends keyof M>(load: () => Promise<M>, name: K): React.FC<React.ComponentProps<M[K]>> {
  const L = React.lazy(() =>
    load().then(
      (m) => {
        try {
          sessionStorage.removeItem(RELOAD_KEY);
        } catch {
          /* bỏ qua */
        }
        return { default: m[name] };
      },
      (e) => {
        reloadOnceForChunk(e);
        throw e;
      }
    )
  );
  const Page: React.FC<React.ComponentProps<M[K]>> = (props) => (
    <Suspense fallback={<PageLoader />}>
      <L {...props} />
    </Suspense>
  );
  Page.displayName = `Lazy(${String(name)})`;
  return Page;
}
