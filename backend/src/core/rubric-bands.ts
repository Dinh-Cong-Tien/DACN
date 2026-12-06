/**
 * Mô tả mức điểm (band descriptors) theo tiêu chí rubric — thang 0–10, 4 mức (bám mô tả năng lực VSTEP / IELTS-style).
 * Rubric trong DB có thể tự khai `bands` trong criteria JSON (ghi đè); không khai → dùng mặc định theo key tiêu chí.
 * Dùng cho: bàn chấm giáo viên (hiện mô tả của mức đang chọn), kiểm định của trưởng bộ môn, prompt AI chấm (giảm lệch AI–GV).
 */
export type Band = { min: number; max: number; text: string };
export type CriterionWithBands = { key: string; label: string; description?: string; desc?: string; weight?: number; bands?: Band[] };

const B = (low: string, mid: string, good: string, top: string): Band[] => [
  { min: 0, max: 3.5, text: low },
  { min: 4, max: 5.5, text: mid },
  { min: 6, max: 7.5, text: good },
  { min: 8, max: 10, text: top },
];

export const DEFAULT_BANDS: Record<string, Band[]> = {
  task: B(
    'Lạc đề hoặc thiếu phần lớn ý được yêu cầu; độ dài thiếu nhiều',
    'Trả lời được một phần yêu cầu; có ý chưa phát triển hoặc lạc ý; độ dài có thể chưa đủ',
    'Đáp ứng đủ các ý của đề, phát triển ý tương đối rõ; đúng thể loại và độ dài',
    'Đáp ứng trọn vẹn, ý phát triển sâu, lập luận / ví dụ thuyết phục; giọng văn phù hợp mục đích'
  ),
  coherence: B(
    'Ý rời rạc, khó theo dõi; gần như không dùng từ nối',
    'Có bố cục nhưng liên kết máy móc / lặp từ nối; chia đoạn chưa hợp lý',
    'Bố cục rõ ràng, đoạn văn mạch lạc; từ nối đa dạng, đôi chỗ chưa tự nhiên',
    'Mạch lạc xuyên suốt, liên kết tự nhiên, chia đoạn hợp lý; người đọc theo dõi dễ dàng'
  ),
  lexical: B(
    'Vốn từ rất hạn chế, sai từ gây hiểu nhầm',
    'Từ vựng đủ diễn đạt ý cơ bản; lặp từ, có lỗi chọn từ / chính tả',
    'Từ vựng khá đa dạng, có collocation phù hợp; lỗi nhỏ không cản trở hiểu',
    'Từ vựng phong phú, chính xác, dùng tự nhiên cả từ ít phổ biến; hầu như không lỗi'
  ),
  grammar: B(
    'Chủ yếu câu đơn, lỗi dày đặc làm khó hiểu',
    'Có câu phức nhưng lỗi thường xuyên; vẫn hiểu được ý chính',
    'Kết hợp câu đơn – phức đa dạng; phần lớn câu không lỗi',
    'Cấu trúc đa dạng, linh hoạt; lỗi hiếm và không hệ thống'
  ),
  fluency: B(
    'Ngắt quãng dài, khó duy trì lời nói; ý rời rạc',
    'Duy trì được lời nói nhưng còn ngập ngừng, lặp lại, tự sửa nhiều',
    'Nói khá trôi chảy, ý có liên kết; đôi lúc ngập ngừng khi tìm từ',
    'Trôi chảy, tự nhiên, phát triển ý mạch lạc; ngập ngừng chỉ để suy nghĩ nội dung'
  ),
  pronunciation: B(
    'Phát âm sai nhiều, người nghe rất khó hiểu',
    'Hiểu được nhưng sai âm / trọng âm thường xuyên, ngữ điệu đều',
    'Phát âm rõ phần lớn, trọng âm – ngữ điệu tương đối đúng; ít ảnh hưởng tiếng mẹ đẻ',
    'Phát âm rõ ràng, trọng âm – nối âm – ngữ điệu tự nhiên, dễ nghe trong suốt bài'
  ),
};
const GENERIC = B('Chưa đạt yêu cầu tối thiểu của tiêu chí', 'Đạt một phần, còn nhiều hạn chế', 'Đạt tốt, còn lỗi nhỏ', 'Xuất sắc, gần như không có hạn chế');

/** Tiêu chí kèm bands (khai trong DB → dùng; không thì mặc định theo key) */
export function withBands<T extends CriterionWithBands>(criteria: T[]): (T & { bands: Band[] })[] {
  return (criteria ?? []).map((c) => ({ ...c, bands: c.bands?.length ? c.bands : (DEFAULT_BANDS[c.key] ?? GENERIC) }));
}

/** Văn bản mô tả mức cho prompt AI */
export const bandsText = (c: CriterionWithBands & { bands: Band[] }) => c.bands.map((b) => `${b.min}–${b.max}: ${b.text}`).join('; ');
