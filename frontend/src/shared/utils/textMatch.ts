/**
 * So khớp câu dịch với câu mẫu — chuyển sang @toeic-vstep/shared (logic/text-match.ts) để máy chủ chấm cùng một công thức
 * (luyện dịch: điểm do máy chủ tính, không tin điểm trình duyệt gửi lên).
 */
export { matchSentence, wordsOf, type SentenceMatch, type WordMark } from '@toeic-vstep/shared';
