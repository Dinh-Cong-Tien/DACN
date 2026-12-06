import { describe, expect, it } from 'vitest';
import { csvCell, toCsv } from './csv';

describe('csvCell', () => {
  it('chặn công thức ở ô chữ', () => {
    expect(csvCell('=HYPERLINK("http://x")')).toBe(`"'=HYPERLINK(""http://x"")"`);
    expect(csvCell('+84 912')).toBe(`"'+84 912"`);
    expect(csvCell('@SUM(A1)')).toBe(`"'@SUM(A1)"`);
    expect(csvCell('-cmd')).toBe(`"'-cmd"`);
  });
  it('giữ số, số âm dạng chữ, rỗng', () => {
    expect(csvCell(-5)).toBe('"-5"');
    expect(csvCell('-5')).toBe('"-5"');
    expect(csvCell('-2.5%')).toBe('"-2.5%"');
    expect(csvCell(null)).toBe('""');
    expect(csvCell('Nguyễn Văn A')).toBe('"Nguyễn Văn A"');
  });
  it('BOM + CRLF', () => {
    expect(toCsv([['a', 1], ['b', 2]])).toBe('\ufeff"a","1"\r\n"b","2"');
  });
});
