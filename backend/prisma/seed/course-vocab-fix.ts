/**
 * Sửa mục "Từ vựng" (lessons.knowledge.vocab → flashcard của khoá) ở các bài bị gán từ không khớp nội dung bài.
 * Trước đây gói ngữ pháp dùng chung (data/lesson-knowledge/grammar.ts) gán cùng 1 danh sách cho mọi bài khớp tên:
 *   7 bài danh từ/tính từ = "equipment, applicant, approval, professional"; 3 bài bị động = "deliver, postpone, require".
 * Nay mỗi bài có bộ từ riêng minh hoạ đúng điểm ngữ pháp của bài, xếp theo thứ tự học trong lộ trình.
 *
 * Chạy: npx tsx prisma/seed/course-vocab-fix.ts [--apply]   (khớp theo slug khoá + tên bài; chạy lại an toàn)
 * lesson-knowledge.ts gọi applyCourseVocabFixes(true) sau khi điền kiến thức → chạy lại gói chung không làm mất bản sửa.
 * Chỉ thay mảng vocab, giữ nguyên các mục kiến thức khác của bài.
 */
import { Prisma } from '@prisma/client';
import { prisma } from './lib';
import type { LessonKnowledge } from '../../src/modules/catalog/lesson-knowledge';
import { articleTree } from './data/lesson-knowledge/articles';

type V = { word: string; ipa: string; pos: string; meaningVi: string; example: string };
const v = (line: string): V => {
  const [word, ipa, pos, meaningVi, example] = line.split(' | ').map((s) => s.trim());
  return { word, ipa, pos, meaningVi, example };
};

const FIXES: { course: string; title: string; vocab: string[] }[] = [
  {
    course: 'luyen-thi-toeic',
    title: 'Bài tập cụm danh từ',
    vocab: [
      'application form | /ˌæplɪˈkeɪʃn fɔːm/ | n.phr | mẫu đơn đăng ký | Please fill in the application form online.',
      'customer satisfaction | /ˌkʌstəmə ˌsætɪsˈfækʃn/ | n.phr | sự hài lòng của khách hàng | Customer satisfaction is our top priority.',
      'quarterly report | /ˈkwɔːtəli rɪˈpɔːt/ | n.phr | báo cáo quý | The quarterly report will be released next week.',
      'detailed proposal | /ˈdiːteɪld prəˈpəʊzl/ | n.phr | bản đề xuất chi tiết | Please submit a detailed proposal by Friday.',
      'significant increase | /sɪɡˈnɪfɪkənt ˈɪŋkriːs/ | n.phr | sự gia tăng đáng kể | There was a significant increase in online sales.',
      'equipment | /ɪˈkwɪpmənt/ | n | thiết bị (không đếm được) | The new office equipment arrived this morning.',
    ],
  },
  {
    course: 'luyen-thi-toeic',
    title: 'Bài tập vị trí danh từ',
    vocab: [
      'applicant | /ˈæplɪkənt/ | n | người nộp đơn | Each applicant must submit a résumé.',
      'approval | /əˈpruːvl/ | n | sự chấp thuận | The plan needs approval from the director.',
      'attendance | /əˈtendəns/ | n | sự tham dự | Attendance at the safety meeting is mandatory.',
      'assistance | /əˈsɪstəns/ | n | sự hỗ trợ | Thank you for your assistance with the project.',
      'renovation | /ˌrenəˈveɪʃn/ | n | sự cải tạo | The renovation of the lobby is now complete.',
      'compliance | /kəmˈplaɪəns/ | n | sự tuân thủ | All branches must ensure compliance with the new rules.',
    ],
  },
  {
    course: 'luyen-thi-toeic',
    title: '(Nâng cao) Hai danh từ đứng cạnh nhau',
    vocab: [
      'job opening | /ˈdʒɒb ˌəʊpənɪŋ/ | n.phr | vị trí đang tuyển | There is a job opening in the marketing department.',
      'sales figures | /ˈseɪlz ˌfɪɡəz/ | n.phr | số liệu doanh số | Sales figures rose by ten percent last quarter.',
      'registration fee | /ˌredʒɪˈstreɪʃn fiː/ | n.phr | phí đăng ký | The registration fee includes lunch and materials.',
      'customer feedback | /ˈkʌstəmə ˈfiːdbæk/ | n.phr | phản hồi của khách hàng | We changed the design based on customer feedback.',
      'safety regulations | /ˈseɪfti ˌreɡjuˈleɪʃnz/ | n.phr | quy định an toàn | All staff must follow the safety regulations.',
      'expiration date | /ˌekspəˈreɪʃn deɪt/ | n.phr | ngày hết hạn | Check the expiration date on your membership card.',
    ],
  },
  {
    course: 'luyen-thi-toeic',
    title: '(Nâng cao) Danh từ số ít không đứng một mình',
    vocab: [
      'receipt | /rɪˈsiːt/ | n | biên lai, hoá đơn | Please keep a receipt for your records.',
      'discount | /ˈdɪskaʊnt/ | n | khoản giảm giá | Members receive a discount on all items.',
      'permit | /ˈpɜːmɪt/ | n | giấy phép | You need a permit to park in this area.',
      'estimate | /ˈestɪmət/ | n | bản ước tính, báo giá | The contractor sent us an estimate for the repairs.',
      'representative | /ˌreprɪˈzentətɪv/ | n | người đại diện | A representative will contact you within 24 hours.',
      'refund | /ˈriːfʌnd/ | n | khoản hoàn tiền | The customer asked for a refund.',
    ],
  },
  {
    course: 'luyen-thi-toeic',
    title: '(Nâng cao) Danh từ đuôi al và ive',
    vocab: [
      'arrival | /əˈraɪvl/ | n | sự đến nơi | Please call us on arrival at the airport.',
      'proposal | /prəˈpəʊzl/ | n | bản đề xuất | The board accepted the proposal.',
      'renewal | /rɪˈnjuːəl/ | n | sự gia hạn | Your contract is due for renewal in May.',
      'objective | /əbˈdʒektɪv/ | n | mục tiêu | Our main objective is to reduce costs.',
      'alternative | /ɔːlˈtɜːnətɪv/ | n | phương án thay thế | We need an alternative to the current supplier.',
      'executive | /ɪɡˈzekjətɪv/ | n | giám đốc điều hành, lãnh đạo | The executive approved the new budget.',
    ],
  },
  {
    course: 'luyen-thi-toeic',
    title: 'Bài tập danh từ tổng hợp',
    vocab: [
      'information | /ˌɪnfəˈmeɪʃn/ | n | thông tin (không đếm được) | For more information, please visit our website.',
      'professional | /prəˈfeʃənl/ | n | người làm nghề chuyên môn | The seminar is designed for healthcare professionals.',
      'acceptance | /əkˈseptəns/ | n | sự chấp nhận | We received your letter of acceptance.',
      'performance | /pəˈfɔːməns/ | n | hiệu suất, thành tích | Her performance this year has been excellent.',
      'investment | /ɪnˈvestmənt/ | n | khoản đầu tư | The new software is a good investment.',
      'reliability | /rɪˌlaɪəˈbɪləti/ | n | độ tin cậy | Customers value the reliability of our service.',
    ],
  },
  {
    course: 'luyen-thi-toeic',
    title: '4 vị trí tính từ đứng trước danh từ',
    vocab: [
      'available | /əˈveɪləbl/ | adj | có sẵn, rảnh | The conference room is available this afternoon.',
      'temporary | /ˈtemprəri/ | adj | tạm thời | We hired temporary staff for the holiday season.',
      'reliable | /rɪˈlaɪəbl/ | adj | đáng tin cậy | We need a reliable supplier.',
      'competitive | /kəmˈpetətɪv/ | adj | cạnh tranh | The company offers a competitive salary.',
      'considerable | /kənˈsɪdərəbl/ | adj | đáng kể | The project required a considerable amount of time.',
      'comprehensive | /ˌkɒmprɪˈhensɪv/ | adj | toàn diện, đầy đủ | New employees receive comprehensive training.',
    ],
  },
  {
    course: 'luyen-thi-toeic',
    title: 'Luyện tập chuyển động từ từ chủ động sang bị động',
    vocab: [
      'inform | /ɪnˈfɔːm/ | v | thông báo | Employees will be informed of the changes next week.',
      'notify | /ˈnəʊtɪfaɪ/ | v | thông báo chính thức | Winners will be notified by email.',
      'install | /ɪnˈstɔːl/ | v | lắp đặt | New printers were installed on every floor.',
    ],
  },
  {
    course: 'luyen-thi-toeic',
    title: 'Cách làm bài tập dạng chủ động bị động',
    vocab: [
      'schedule | /ˈʃedjuːl/ | v | lên lịch | The interview is scheduled for 10 a.m.',
      'approve | /əˈpruːv/ | v | phê duyệt | The budget was approved by the manager.',
      'renovate | /ˈrenəveɪt/ | v | cải tạo, tu sửa | The hotel is being renovated this month.',
    ],
  },
  {
    course: 'luyen-thi-toeic',
    title: 'Bài tập chủ động bị động',
    vocab: [
      'ship | /ʃɪp/ | v | gửi hàng, vận chuyển | Your order has been shipped.',
      'cancel | /ˈkænsl/ | v | huỷ | The flight was cancelled because of the storm.',
      'conduct | /kənˈdʌkt/ | v | tiến hành | A customer survey will be conducted next month.',
    ],
  },
  {
    course: 'luyen-thi-vstep',
    title: 'Giới từ thời gian và nơi chốn',
    vocab: [
      'next to | /ˈnekst tuː/ | prep | ngay bên cạnh | The bank is next to the post office.',
      'between | /bɪˈtwiːn/ | prep | ở giữa (hai vật / hai mốc) | The café is open between 7 a.m. and 10 p.m.',
      'opposite | /ˈɒpəzɪt/ | prep | đối diện | My school is opposite the park.',
      'in front of | /ɪn ˈfrʌnt əv/ | prep | phía trước | Let’s meet in front of the cinema.',
      'until | /ənˈtɪl/ | prep | cho đến khi | The library is open until 9 p.m.',
      'during | /ˈdjʊərɪŋ/ | prep | trong suốt (khoảng thời gian) | Please turn off your phone during the exam.',
      'since | /sɪns/ | prep | từ (một mốc thời gian) | I have lived here since 2020.',
      'by | /baɪ/ | prep | trước, chậm nhất là (hạn) | Please send the form by Friday.',
    ],
  },
];

export async function applyCourseVocabFixes(APPLY: boolean) {
  console.log(APPLY ? '== Từ vựng bài học: GHI CSDL ==' : '== Từ vựng bài học: XEM TRƯỚC (thêm --apply để ghi) ==');
  for (const f of FIXES) {
    const lessons = await prisma.lesson.findMany({
      where: { title: f.title, deletedAt: null, section: { course: { slug: f.course } } },
      select: { id: true, knowledge: true },
    });
    if (lessons.length !== 1) { console.log(`!! ${f.course} · "${f.title}": tìm thấy ${lessons.length} bài — bỏ qua`); continue; }
    const k = (lessons[0].knowledge ?? {}) as Record<string, unknown>;
    const before = Array.isArray(k.vocab) ? (k.vocab as V[]).map((x) => x.word).join(', ') : '(trống)';
    const vocab = f.vocab.map(v);
    console.log(`${f.title}\n   cũ: ${before}\n   mới: ${vocab.map((x) => x.word).join(', ')}`);
    const next = { ...k, vocab } as unknown as LessonKnowledge;
    // cây mạo từ lấy danh từ của chính bài → tính lại theo bộ từ mới
    if (Array.isArray(k.articles)) next.articles = articleTree(next);
    if (APPLY) await prisma.lesson.update({ where: { id: lessons[0].id }, data: { knowledge: next as unknown as Prisma.InputJsonValue } });
  }
}

if (require.main === module) {
  applyCourseVocabFixes(process.argv.includes('--apply'))
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
