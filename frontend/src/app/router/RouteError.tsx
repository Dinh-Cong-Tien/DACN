/**
 * Trang lỗi chung của router (errorElement ở route gốc): một trang bị lỗi khi render không làm trắng cả ứng dụng.
 * Lỗi tải chunk (vừa deploy bản mới) → tự tải lại 1 lần; lỗi khác → thông báo + nút tải lại / về trang chủ.
 */
import React, { useEffect } from 'react';
import { isRouteErrorResponse, useRouteError } from 'react-router-dom';
import { AlertTriangle, Home, RotateCcw } from 'lucide-react';
import { isChunkError, reloadOnceForChunk } from './lazyPage';

export const RouteError: React.FC = () => {
  const err = useRouteError();
  const chunk = isChunkError(err);
  useEffect(() => {
    if (chunk) reloadOnceForChunk(err);
    else console.error(err);
  }, [err, chunk]);
  const notFound = isRouteErrorResponse(err) && err.status === 404;
  return (
    <main className="flex min-h-screen items-center justify-center bg-paper p-6">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center" role="alert">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/15 text-amber-700">
          <AlertTriangle className="h-6 w-6" />
        </span>
        <h1 className="mt-4 font-display text-xl font-bold text-slate-900">{notFound ? 'Không tìm thấy trang' : chunk ? 'Đã có phiên bản mới' : 'Trang gặp sự cố'}</h1>
        <p className="mt-2 text-sm text-slate-500">
          {notFound ? 'Đường dẫn không tồn tại hoặc đã được đổi.' : chunk ? 'Ứng dụng vừa được cập nhật — tải lại trang để dùng bản mới.' : 'Một phần của trang không hiển thị được. Dữ liệu bài làm đã lưu không bị ảnh hưởng — thử tải lại trang.'}
        </p>
        <div className="mt-5 flex flex-col-reverse justify-center gap-2 sm:flex-row">
          <a href="/" className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50">
            <Home className="h-4 w-4" /> Về trang chủ
          </a>
          <button type="button" onClick={() => window.location.reload()} className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800">
            <RotateCcw className="h-4 w-4" /> Tải lại trang
          </button>
        </div>
      </div>
    </main>
  );
};
