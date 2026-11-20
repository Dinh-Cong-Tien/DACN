import React from 'react';
import { ExternalLink, Video } from 'lucide-react';
import { cn, roomInfo } from '@/shared/utils';

/** Phòng học online của lớp: biểu tượng camera + nền tảng; có link thì thêm nút "Vào phòng học" (mở tab mới) */
export const OnlineRoom: React.FC<{ room?: string | null; className?: string; linkClassName?: string; showLink?: boolean }> = ({ room, className, linkClassName, showLink = true }) => {
  const { label, href } = roomInfo(room);
  return (
    <span className={cn('inline-flex flex-wrap items-center gap-x-2 gap-y-1', className)}>
      <span className="inline-flex items-center gap-1.5">
        <Video className="h-4 w-4 shrink-0" /> {href ? `Online · ${label}` : label}
      </span>
      {showLink && href && (
        <a href={href} target="_blank" rel="noopener noreferrer" className={cn('inline-flex items-center gap-1 font-semibold underline-offset-2 hover:underline', linkClassName)}>
          Vào phòng học <ExternalLink className="h-3.5 w-3.5" />
        </a>
      )}
    </span>
  );
};
