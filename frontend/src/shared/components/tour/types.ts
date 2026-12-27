import type React from 'react';

/** Một bước hướng dẫn: khoanh sáng phần tử có `data-tour="<target>"` và hiện bong bóng chú thích */
export interface TourStep {
  target: string;
  title: string;
  body: string;
  /** ưu tiên hiện bong bóng phía trên / dưới phần tử (mặc định tự chọn theo chỗ trống) */
  placement?: 'top' | 'bottom';
}

/** Màn chào ở bước đầu (không trỏ vào phần tử nào) */
export interface TourWelcome {
  eyebrow: string;
  title: string;
  body: string;
  tiles?: { icon: React.ElementType; label: string; to: string }[];
}

export interface TourDef {
  /** khoá lưu "đã xem" — đổi khoá (vd thêm hậu tố -v2) để hiện lại cho mọi người */
  key: string;
  /** khớp đường dẫn hiện tại */
  match: (pathname: string) => boolean;
  welcome?: TourWelcome;
  steps: TourStep[];
}
