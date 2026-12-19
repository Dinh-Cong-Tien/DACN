import { describe, expect, it } from 'vitest';
import { ensureLocale, LOCALES, lookup, translate, useLangStore } from '@/shared/i18n';

describe('i18n — bảng dịch tải theo nhu cầu', () => {
  it('nút chọn có đủ ngôn ngữ mà chưa cần tải bảng dịch', () => {
    expect(LOCALES.map((l) => l.code)).toEqual(['vi', 'en']);
  });

  it('chưa tải → hiện câu gốc; tải xong → dịch được và ver tăng', async () => {
    expect(translate('en', 'Trang chủ')).toBe('Trang chủ');
    expect(lookup('en', 'Trang chủ')).toBeNull();
    const ver = useLangStore.getState().ver;
    await ensureLocale('en');
    expect(useLangStore.getState().ver).toBe(ver + 1);
    expect(translate('en', 'Trang chủ')).toBe('Home');
    expect(lookup('en', 'Trang chủ')).toBe('Home');
    await ensureLocale('en'); // đã có → không tải lại
    expect(useLangStore.getState().ver).toBe(ver + 1);
  });

  it('tiếng Việt và câu có biến vẫn như cũ', () => {
    expect(translate('vi', 'Có {n} học viên', { n: 3 })).toBe('Có 3 học viên');
    expect(translate('xx', 'Trang chủ')).toBe('Trang chủ');
  });
});
