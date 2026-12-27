/**
 * Hướng dẫn theo trang cho học viên mới — mỗi trang một TourDef; phần tử đích gắn `data-tour="<target>"`.
 * Bước nào không tìm thấy phần tử (đang ẩn, màn hình nhỏ, chưa có dữ liệu) thì tự bỏ qua.
 */
import { BookA, BookOpen, ClipboardList, FileText, GraduationCap, Layers, Map, TrendingUp } from 'lucide-react';
import type { TourDef } from './types';

const HEADER_STEPS: TourDef['steps'] = [
  { target: 'nav:TOEIC', title: 'Khu TOEIC', body: 'Giới thiệu kỳ thi, luyện Reading, từ vựng TOEIC, luyện bổ trợ và đề thi thử chuẩn ETS — rê chuột vào để mở menu.' },
  { target: 'nav:VSTEP', title: 'Khu VSTEP', body: 'Luyện Nghe – Đọc theo dạng bài, Viết – Nói có giáo viên chấm, từ vựng 49 chủ đề và đề thi thử VSTEP.' },
  { target: 'nav:Khoá học', title: 'Khoá học', body: 'Các khoá có lộ trình bài giảng video, bài tập và flashcard. Khoá của lớp bạn tham gia sẽ mở để học.' },
  { target: 'nav:Công cụ', title: 'Công cụ học tập', body: 'Lộ trình cá nhân, Sổ tay lỗi sai, lịch ôn tập, tiến độ, Từ điển Anh – Việt và quy đổi điểm.' },
  { target: 'search', title: 'Tìm nhanh mọi thứ', body: 'Bấm hoặc nhấn Ctrl + K để tìm bài học, đề thi, từ vựng và mở nhanh bất kỳ trang nào.' },
  { target: 'bell', title: 'Thông báo', body: 'Bài tập giáo viên giao, kết quả chấm Viết – Nói, nhắc lịch học và huy hiệu mới hiện ở đây.' },
  { target: 'user-menu', title: 'Góc học tập của bạn', body: 'Hồ sơ, mục tiêu, lớp học, từ đã lưu, cài đặt — và nút "Xem hướng dẫn trang này" nếu muốn xem lại.' },
];

export const TOURS: TourDef[] = [
  {
    key: 'home',
    match: (p) => p === '/',
    welcome: {
      eyebrow: 'Chào mừng đến OrbiLingo',
      title: 'Bạn muốn luyện gì hôm nay?',
      body: 'Luyện TOEIC & VSTEP theo lộ trình riêng: bài giảng, luyện từng Part, đề thi thử, từ vựng và sổ tay lỗi sai. Mỗi khu vực đều có hướng dẫn ngắn khi bạn mở lần đầu.',
      tiles: [
        { icon: Map, label: 'Lộ trình', to: '/app/learning-path' },
        { icon: Layers, label: 'Luyện tập', to: '/app/practice' },
        { icon: FileText, label: 'Thi thử', to: '/app/mock-tests' },
        { icon: GraduationCap, label: 'Khoá học', to: '/courses' },
        { icon: BookOpen, label: 'Từ vựng', to: '/app/vocabulary' },
        { icon: BookA, label: 'Từ điển', to: '/dictionary' },
        { icon: ClipboardList, label: 'Lỗi sai', to: '/app/mistakes' },
        { icon: TrendingUp, label: 'Tiến độ', to: '/app/progress' },
      ],
    },
    steps: [
      ...HEADER_STEPS,
      { target: 'dash-continue', title: 'Học tiếp ngay', body: 'Mở lại đúng bài bạn đang học dở, hoặc vào làm một đề thi thử.' },
      { target: 'dash-stats', title: 'Số liệu hôm nay', body: 'Chuỗi ngày học liên tục, điểm đề gần nhất và số mục cần ôn hôm nay theo lịch ôn ngắt quãng.' },
      { target: 'dash-plan', title: 'Kế hoạch hôm nay', body: 'Hệ thống tự xếp việc cần làm mỗi ngày theo mục tiêu và ngày thi của bạn. Làm hết là giữ được nhịp.' },
      { target: 'dash-tests', title: 'Đề thi gợi ý', body: 'Đề hợp với mục tiêu của bạn. Nộp bài là có điểm quy đổi, câu sai tự vào Sổ tay lỗi sai.' },
      { target: 'dash-courses', title: 'Khoá học gợi ý', body: 'Gợi ý theo khoá bạn đã xem, đang học hoặc theo dõi.' },
      { target: 'chat', title: 'Trợ lý Orbi', body: 'Hỏi về ngữ pháp, nghĩa từ, cách làm bài hay cách dùng web — trả lời ngay, cần thì chuyển cho đội hỗ trợ.' },
    ],
  },
  {
    key: 'practice',
    match: (p) => p === '/app/practice',
    steps: [
      { target: 'practice-tabs', title: 'Chọn kỳ thi', body: 'Chuyển giữa TOEIC và VSTEP — danh sách phần thi bên dưới đổi theo.' },
      { target: 'practice-stats', title: 'Bức tranh luyện tập', body: 'Số câu có sẵn, độ chính xác trung bình, số câu đã luyện và lỗi sai đang chờ ôn.' },
      { target: 'practice-reading', title: 'Reading chuyên sâu', body: 'Điểm Reading ước tính, Part 5 theo chủ điểm và luyện tốc độ — đúng chỗ đang mất điểm.' },
      { target: 'practice-parts', title: 'Luyện từng Part', body: 'Bấm một Part để làm: có phản hồi ngay, giải thích chi tiết và lưu câu sai tự động.' },
    ],
  },
  {
    key: 'mock-tests',
    match: (p) => p === '/app/mock-tests',
    steps: [
      { target: 'mock-filter', title: 'Lọc đề', body: 'Chọn Full Test 200 câu, đề Mini / theo Part hoặc chỉ đề miễn phí. Với VSTEP, lọc theo trường và kỹ năng.' },
      { target: 'mock-list', title: 'Vào thi như thật', body: 'Bấm giờ thật, audio phát một lần. Nộp bài có điểm quy đổi, xem lại từng câu kèm giải thích.' },
    ],
  },
  {
    key: 'vocabulary',
    match: (p) => p === '/app/vocabulary',
    steps: [
      { target: 'vocab-review', title: 'Ôn thẻ đến hạn', body: 'Thuật toán ôn ngắt quãng FSRS báo đúng lúc cần ôn từng từ — mỗi ngày ôn hết thẻ đến hạn là nhớ lâu.' },
      { target: 'vocab-stats', title: 'Sổ từ của bạn', body: 'Tổng số từ, số từ đã thuộc, số thẻ cần ôn hôm nay và chuỗi ngày học.' },
      { target: 'vocab-modes', title: 'Chọn cách học', body: 'Bộ từ TOEIC / VSTEP theo chủ đề, từ trong đề thi, từ bạn đã lưu, tự thêm từ hay nghe chép chính tả.' },
    ],
  },
  {
    key: 'courses',
    match: (p) => p === '/courses',
    steps: [
      { target: 'courses-reco', title: 'Gợi ý cho bạn', body: 'Khoá hợp với bạn, dựa trên khoá đã xem, đang học và theo dõi.' },
      { target: 'courses-tracks', title: 'Chọn mảng', body: 'Lọc khoá theo TOEIC, VSTEP hay tiếng Anh phổ thông.' },
      { target: 'courses-list', title: 'Danh sách khoá', body: 'Bấm vào khoá để xem lộ trình bài học. Khoá của lớp bạn mở để học ngay; khoá khác có thể bấm Theo dõi.' },
    ],
  },
  {
    key: 'dictionary',
    match: (p) => p === '/dictionary',
    steps: [
      { target: 'dict-search', title: 'Tra từ', body: 'Gõ từ tiếng Anh hoặc nghĩa tiếng Việt. Gõ sai chính tả cũng tra được — từ điển tự hiểu từ bạn muốn tìm.' },
      { target: 'dict-try', title: 'Thử ngay', body: 'Mỗi mục từ có phát âm UK/US, ví dụ song ngữ, hình ảnh, cách dùng, lỗi hay gặp và câu thật trong đề thi.' },
    ],
  },
  {
    key: 'lesson',
    match: (p) => /^\/app\/courses\/[^/]+(\/lessons\/[^/]+)?$/.test(p),
    steps: [
      { target: 'lesson-steps', title: '3 bước của một bài', body: 'Xem bài giảng → làm bài tập → ôn flashcard. Đạt bài tập là hoàn thành bài và mở bài tiếp theo.' },
      { target: 'lesson-player', title: 'Bài giảng', body: 'Video hoặc nội dung lý thuyết của bài. Hệ thống nhớ chỗ bạn đang xem để lần sau xem tiếp.' },
      { target: 'lesson-outline', title: 'Nội dung khoá học', body: 'Toàn bộ bài theo từng chương, kèm tiến độ. Bấm một bài để chuyển nhanh.' },
    ],
  },
  {
    key: 'shadowing',
    match: (p) => p === '/app/listen-repeat',
    steps: [
      { target: 'shadow-filter', title: 'Chọn video', body: 'Lọc theo trình độ A2 → C1, theo kênh, hoặc xem video bạn tự thêm và video đang luyện dở.' },
      { target: 'shadow-list', title: 'Bấm một video để luyện', body: 'Mỗi video đã có phụ đề theo câu kèm bản dịch. Thanh xanh cho biết bạn đã nói theo được bao nhiêu câu.' },
      { target: 'shadow-add', title: 'Thêm video bạn thích', body: 'Dán link YouTube tiếng Anh bất kỳ — AI nghe và chép phụ đề theo câu trong khoảng 1 phút.' },
    ],
  },
  {
    key: 'shadowing-player',
    match: (p) => /^\/app\/listen-repeat\/[^/]+$/.test(p),
    steps: [
      { target: 'shadow-sentence', title: 'Câu đang luyện', body: 'Nghe câu mẫu, rồi bấm "Nói theo" và nói đuổi. Từ nói đúng hiện xanh, từ sai hoặc sót hiện đỏ, kèm điểm khớp.' },
      { target: 'shadow-controls', title: 'Nghe – nói – đổi câu', body: 'Phím tắt: Space nghe câu, M nói theo / dừng, ← → đổi câu. Nghe lại giọng mình để so với mẫu.' },
      { target: 'shadow-options', title: 'Tuỳ chỉnh cách luyện', body: 'Chậm lại 0.5×–0.75×, ẩn phụ đề để nghe chay, lặp một câu, hoặc bật Tự động: nghe → nói → chấm → sang câu tiếp.' },
      { target: 'shadow-transcript', title: 'Toàn bộ phụ đề', body: 'Bấm câu bất kỳ để nghe ngay. "Phát liên tục" cho video chạy và phụ đề sáng theo. Điểm tốt nhất từng câu được lưu lại.' },
    ],
  },
];

export const tourFor = (pathname: string) => TOURS.find((t) => t.match(pathname));
