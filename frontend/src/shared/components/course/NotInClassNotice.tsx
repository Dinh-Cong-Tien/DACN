import React from 'react';
import { Lock } from 'lucide-react';
import { ApiError } from '@/shared/api/client';
import { Button, EmptyState } from '@/shared/components/ui';

/** API trả 403 NOT_IN_CLASS: học viên mở khoá không thuộc lớp mình đang học */
export const isNotInClass = (e: unknown) => e instanceof ApiError && e.code === 'NOT_IN_CLASS';

/** Khoá học chỉ dành cho học viên trong lớp → hướng dẫn nhập mã lớp */
export const NotInClassNotice: React.FC<{ className?: string }> = ({ className }) => (
  <EmptyState
    className={className}
    icon={<Lock />}
    title="Khoá học này dành cho học viên trong lớp"
    description="Bạn chỉ học được khoá của lớp mình đang tham gia. Nhập mã lớp giáo viên cung cấp để vào lớp, khoá học của lớp sẽ hiện trong mục Khoá học."
    action={
      <div className="flex flex-wrap justify-center gap-2">
        <Button to="/app/classes">Nhập mã lớp</Button>
        <Button to="/courses" variant="ghost">
          Khoá học của tôi
        </Button>
      </div>
    }
  />
);
