import type { LocaleDef } from '..';

/**
 * English — bảng dịch (~870 KB) nằm ở ./en/messages.ts, chỉ tải khi người dùng chọn English
 * (chunk riêng, không nằm trong bundle chính). Thêm câu mới: sửa ./en/messages.ts.
 */
const en: LocaleDef = { code: 'en', name: 'English', short: 'EN', load: () => import('./en/messages').then((m) => m.default) };
export default en;
