/**
 * Trợ lý chat AI (Gemini) — dùng khi câu hỏi không khớp FAQ.
 * Kiến thức: FAQ (đã thay số liệu thật), bản đồ trang của web, hồ sơ học viên (nếu đăng nhập), lịch sử trò chuyện gần nhất.
 * Trả lời được: câu hỏi về web/gói/cách học + câu hỏi tiếng Anh (ngữ pháp, nghĩa từ, mẹo TOEIC/VSTEP).
 * Không chắc / cần xử lý tài khoản-thanh toán → handoff = true (chuyển nhân viên), không bịa.
 */
import { prisma } from '../../lib/prisma';
import { GeminiError, geminiEnabled, geminiJson } from '../../lib/gemini';

export type SupportLink = { label: string; to: string };
export type AiReply = { texts: string[]; links?: SupportLink[]; handoff: boolean };
export type ChatTurn = { from: 'user' | 'bot'; text: string };

/** Trang AI được phép gợi ý (link ngoài danh sách bị loại) */
const PAGES: { to: string; label: string; desc: string }[] = [
  { to: '/app/learning-path', label: 'Lộ trình', desc: 'lộ trình cá nhân theo mục tiêu điểm và ngày thi, kế hoạch hôm nay' },
  { to: '/app/mock-tests', label: 'Đề thi thử TOEIC', desc: 'đề full 200 câu / mini, chấm điểm quy đổi' },
  { to: '/app/practice', label: 'Luyện theo Part', desc: 'luyện từng Part 1–7 có giải thích ngay' },
  { to: '/app/reading', label: 'Luyện Reading', desc: 'Part 5 theo chủ điểm, Part 7, Speed Part 5, mô phỏng Reading' },
  { to: '/app/vocabulary', label: 'Từ vựng & Flashcard', desc: 'bộ từ theo chủ đề, flashcard FSRS, trắc nghiệm, gõ từ, nghe – viết' },
  { to: '/app/grammar', label: 'Ngữ pháp', desc: 'chủ điểm ngữ pháp có bảng công thức, luyện 10 câu theo chủ điểm' },
  { to: '/app/dictation', label: 'Nghe chép chính tả', desc: 'nghe từng câu và gõ lại' },
  { to: '/app/mistakes', label: 'Sổ tay lỗi sai', desc: 'câu làm sai tự lưu, ôn lại theo lịch' },
  { to: '/app/review', label: 'Lịch ôn', desc: 'thẻ từ và câu sai đến hạn ôn hôm nay' },
  { to: '/app/drills', label: 'Luyện điểm yếu', desc: 'bộ câu bám sát lỗi hay mắc' },
  { to: '/app/progress', label: 'Tiến độ', desc: 'điểm dự đoán, độ chính xác theo Part, thời gian học' },
  { to: '/app/writing', label: 'Luyện Viết VSTEP', desc: 'Task 1 thư, Task 2 bài luận, bấm giờ' },
  { to: '/app/speaking', label: 'Luyện Nói VSTEP', desc: '3 phần thi Nói' },
  { to: '/app/translation', label: 'Luyện dịch Việt → Anh', desc: 'dịch câu theo cấu trúc ngữ pháp' },
  { to: '/app/classes', label: 'Lớp của tôi', desc: 'vào lớp bằng mã mời, bài tập giáo viên giao' },
  { to: '/app/settings', label: 'Cài đặt', desc: 'hồ sơ, mục tiêu, thông báo, mật khẩu' },
  { to: '/pricing', label: 'Bảng giá', desc: 'các gói và quyền lợi' },
  { to: '/try', label: 'Học thử', desc: 'học thử 5 phút không cần tài khoản' },
  { to: '/auth/register', label: 'Đăng ký', desc: 'tạo tài khoản miễn phí' },
  { to: '/contact', label: 'Liên hệ', desc: 'gửi yêu cầu hỗ trợ' },
];
const ALLOWED = new Map(PAGES.map((p) => [p.to, p.label]));

/** Hạn mức AI mỗi ngày (bộ nhớ trong — đủ để chặn lạm dụng, reset khi khởi động lại) */
const DAILY = { user: 40, guest: 12 };
const used = new Map<string, { day: string; n: number }>();
export function takeQuota(key: string, guest: boolean): boolean {
  const day = new Date().toISOString().slice(0, 10);
  const u = used.get(key);
  const n = u && u.day === day ? u.n : 0;
  if (n >= (guest ? DAILY.guest : DAILY.user)) return false;
  if (used.size > 20_000) used.clear();
  used.set(key, { day, n: n + 1 });
  return true;
}

async function profileOf(userId?: string) {
  if (!userId) return 'Người hỏi: khách chưa đăng nhập.';
  const [u, g] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { fullName: true } }),
    prisma.learningGoal.findFirst({ where: { userId, isActive: true }, orderBy: { updatedAt: 'desc' }, select: { examType: true, targetScore: true, targetLevel: true, targetDate: true, currentLevel: true, minutesPerDay: true } }),
  ]);
  const goal = g ? `mục tiêu ${g.examType} ${g.targetScore ?? g.targetLevel ?? ''}${g.targetDate ? `, ngày thi ${g.targetDate.toISOString().slice(0, 10)}` : ''}${g.currentLevel ? `, trình độ hiện tại ${g.currentLevel}` : ''}, học ${g.minutesPerDay} phút/ngày` : 'chưa đặt mục tiêu';
  return `Người hỏi: học viên đã đăng nhập, tên ${u?.fullName ?? 'học viên'}, ${goal}.`;
}

export async function aiReply(opts: { text: string; history: ChatTurn[]; faqs: { q: string; a: string }[]; userId?: string }): Promise<AiReply | null> {
  if (!geminiEnabled()) return null;
  // Giờ Việt Nam lúc nhận tin (để AI trả lời đúng "mấy giờ / hôm nay thứ mấy")
  const now = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date());
  const system = [
    'Bạn là "Orbi" — trợ lý chat của OrbiLingo, nền tảng luyện thi TOEIC & VSTEP cho người Việt. Trả lời bằng tiếng Việt, thân thiện, xưng "mình" – gọi "bạn", ngắn gọn (tối đa ~120 từ), đi thẳng vào ý.',
    'Bạn được trả lời 2 loại câu hỏi: (1) về OrbiLingo: chức năng, gói, cách học, cách dùng web — CHỈ dựa vào KIẾN THỨC bên dưới, không bịa giá/số liệu/chính sách; (2) về tiếng Anh và kỳ thi TOEIC/VSTEP: ngữ pháp, nghĩa từ, giải thích câu, mẹo làm bài, lên kế hoạch ôn — trả lời chính xác như giáo viên, có ví dụ ngắn.',
    'handoff = true khi: câu hỏi về web mà KIẾN THỨC không có thông tin; cần xử lý tài khoản/thanh toán/hoàn tiền/lỗi kỹ thuật cụ thể; người dùng muốn gặp nhân viên. Khi đó nói ngắn rằng bạn đã chuyển câu hỏi cho đội hỗ trợ — KHÔNG đoán.',
    'Câu hỏi ngoài phạm vi (không liên quan học tiếng Anh hay OrbiLingo): từ chối lịch sự, gợi ý quay lại việc học; handoff = false.',
    'links: tối đa 2 trang liên quan, chỉ chọn "to" trong BẢN ĐỒ TRANG; không cần thì để mảng rỗng. texts: 1–4 đoạn ngắn (mỗi phần tử là 1 bong bóng chat), không dùng markdown, không dùng ký tự **.',
    'Chỉ chào ở tin đầu tiên của cuộc trò chuyện; các tin sau trả lời thẳng, không mở đầu bằng "Chào bạn".',
    opts.userId
      ? 'Người hỏi đã đăng nhập: đội hỗ trợ đã có thông tin tài khoản — KHÔNG xin email/số điện thoại.'
      : 'Người hỏi là khách: khi cần nhân viên hỗ trợ, nhắc để lại email.',
    `Thời gian hiện tại (giờ Việt Nam, GMT+7): ${now}. Hỏi giờ / ngày / thứ → trả lời đúng theo mốc này (nêu cả giờ:phút), rồi có thể gợi ý việc học.`,
    '',
    'KIẾN THỨC (FAQ):',
    ...opts.faqs.map((f) => `- H: ${f.q}\n  Đ: ${f.a}`),
    '',
    'BẢN ĐỒ TRANG:',
    ...PAGES.map((p) => `- ${p.to} — ${p.label}: ${p.desc}`),
    '',
    await profileOf(opts.userId),
  ].join('\n');
  const convo = opts.history
    .slice(-10)
    .map((t) => `${t.from === 'user' ? 'Người dùng' : 'Orbi'}: ${t.text}`)
    .join('\n');
  const prompt = `${convo ? `Hội thoại trước đó:\n${convo}\n\n` : ''}Tin nhắn mới của người dùng: ${opts.text}`;
  const ask = (model?: string) =>
    geminiJson<{ texts: string[]; links?: { to: string }[]; handoff: boolean }>({
      model,
      system,
      prompt,
      temperature: 0.3,
      timeoutMs: 20_000,
      schema: {
        type: 'OBJECT',
        properties: {
          texts: { type: 'ARRAY', items: { type: 'STRING' } },
          links: { type: 'ARRAY', items: { type: 'OBJECT', properties: { to: { type: 'STRING' } }, required: ['to'] } },
          handoff: { type: 'BOOLEAN' },
        },
        required: ['texts', 'handoff'],
      },
    });
  try {
    // model nhẹ (nhanh, hạn mức lớn) trước; lỗi thì dùng model mặc định
    const { data } = await ask('gemini-3.1-flash-lite').catch((e) => (e instanceof GeminiError && e.code === 'NOT_CONFIGURED' ? Promise.reject(e) : ask()));
    const texts = (data.texts ?? []).map((t) => t.replace(/\*\*/g, '').trim()).filter(Boolean).slice(0, 4);
    if (!texts.length) return null;
    const links = (data.links ?? []).map((l) => l.to).filter((to, i, a) => ALLOWED.has(to) && a.indexOf(to) === i).slice(0, 2).map((to) => ({ to, label: ALLOWED.get(to)! }));
    return { texts, links: links.length ? links : undefined, handoff: !!data.handoff };
  } catch {
    return null; // AI lỗi / hết lượt → để FAQ fallback xử lý
  }
}
