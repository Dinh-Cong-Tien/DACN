/**
 * Luyện Viết & Nói VSTEP — /app/writing-speaking
 * Một mục chung cho 2 kỹ năng tự luận (giáo viên chấm theo tiêu chí): chọn Luyện Viết hoặc Luyện Nói,
 * xem trước cấu trúc từng phần thi, số đề đang có; bên dưới là các công cụ chuẩn bị ý / câu (mindmap, luyện dịch, hướng dẫn kỹ năng).
 */
import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpenText, Clock, FileText, Languages, Mic, Network, PenLine } from 'lucide-react';
import { useDocumentTitle } from '@/shared/hooks';
import { PageHeader } from '@/shared/components/ui';
import { usePracticeTasks } from '@/shared/api/learner';
import { cn } from '@/shared/utils';

const SKILLS = [
  {
    to: '/app/writing',
    icon: PenLine,
    title: 'Luyện Viết',
    lead: 'Viết theo đề có bấm giờ, đếm số từ, tự lưu nháp. Giáo viên chấm theo 4 tiêu chí: hoàn thành yêu cầu, bố cục, từ vựng, ngữ pháp.',
    accent: 'text-orange-600 bg-orange-500/10',
    kind: 'writing' as const,
    unit: 'đề viết',
    parts: [
      { name: 'Task 1 · Thư / email', detail: 'Tối thiểu 120 từ', time: '20 phút', note: '1/3 điểm Viết' },
      { name: 'Task 2 · Bài luận', detail: 'Tối thiểu 250 từ', time: '40 phút', note: '2/3 điểm Viết' },
    ],
    cta: 'Vào luyện Viết',
  },
  {
    to: '/app/speaking',
    icon: Mic,
    title: 'Luyện Nói',
    lead: 'Ghi âm câu trả lời ngay trên trình duyệt, nghe lại trước khi nộp. Giáo viên nhận xét phát âm, độ trôi chảy, từ vựng, ngữ pháp.',
    accent: 'text-pink-600 bg-pink-500/10',
    kind: 'speaking' as const,
    unit: 'đề nói',
    parts: [
      { name: 'Part 1 · Tương tác xã hội', detail: 'Trả lời câu hỏi về 2 chủ đề quen thuộc', time: '3 phút', note: '' },
      { name: 'Part 2 · Thảo luận giải pháp', detail: 'Chọn 1 trong 3 phương án, giải thích', time: '4 phút', note: '1 phút chuẩn bị' },
      { name: 'Part 3 · Phát triển chủ đề', detail: 'Nói theo sơ đồ ý + câu hỏi mở rộng', time: '5 phút', note: '1 phút chuẩn bị' },
    ],
    cta: 'Vào luyện Nói',
  },
];

const PREP = [
  { to: '/app/mindmap', icon: Network, title: 'Mindmap chủ đề', text: 'Lấy ý, lý do, ví dụ cho Nói Part 3 và bài luận Task 2.' },
  { to: '/app/translation?nhom=LETTER', icon: Languages, title: 'Luyện dịch thư & bài luận', text: 'Dịch từng câu thư, bài luận mẫu để học cách diễn đạt.' },
  { to: '/vstep?bai=on-ky-nang-viet', icon: BookOpenText, title: 'Hướng dẫn kỹ năng Viết', text: 'Văn phong thư, dàn bài luận 4 đoạn, lỗi hay gặp.' },
  { to: '/vstep?bai=on-ky-nang-noi', icon: BookOpenText, title: 'Hướng dẫn kỹ năng Nói', text: 'Cách trả lời 3 phần thi, mô hình P-E-E.' },
  { to: '/app/mock-tests?exam=VSTEP', icon: FileText, title: 'Đề thi thử có Viết & Nói', text: '98 đề, lọc riêng đề Viết · Nói theo trường.' },
];

const Count: React.FC<{ kind: 'writing' | 'speaking'; unit: string }> = ({ kind, unit }) => {
  const { data, isLoading } = usePracticeTasks(kind, { examType: 'VSTEP', limit: 500 });
  return <span className="tabular-nums">{isLoading ? '…' : `${data?.length ?? 0} ${unit}`}</span>;
};

export const StudentWritingSpeakingPage: React.FC = () => {
  useDocumentTitle('Luyện Viết & Nói VSTEP');
  return (
    <div className="space-y-8">
      <PageHeader crumbs={[{ label: 'VSTEP', to: '/vstep' }, { label: 'Luyện Viết & Nói' }]} title="Luyện Viết & Nói VSTEP" icon={<PenLine />} description="Hai kỹ năng tự luận của đề VSTEP, chiếm 50% tổng điểm. Chọn kỹ năng muốn luyện — bài nộp được giáo viên chấm theo tiêu chí chính thức." />

      <div className="grid gap-5 lg:grid-cols-2">
        {SKILLS.map((s) => (
          <Link key={s.to} to={s.to} className="group flex flex-col rounded-2xl border border-slate-200 bg-white p-6 transition-colors hover:border-slate-400">
            <div className="flex items-start justify-between gap-3">
              <span className={cn('flex h-12 w-12 items-center justify-center rounded-xl', s.accent)}>
                <s.icon className="h-6 w-6" />
              </span>
              <span className="rounded-full bg-slate-500/10 px-2.5 py-1 text-xs font-semibold text-slate-600">
                <Count kind={s.kind} unit={s.unit} />
              </span>
            </div>
            <h2 className="mt-4 font-display text-2xl font-bold text-slate-900 group-hover:text-indigo-700">{s.title}</h2>
            <p className="mt-1 text-[14px] leading-relaxed text-slate-600">{s.lead}</p>
            <ul className="mt-4 flex-1 divide-y divide-slate-200 rounded-xl border border-slate-200">
              {s.parts.map((p) => (
                <li key={p.name} className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-slate-900">{p.name}</span>
                    <span className="block text-[12px] text-slate-500">
                      {p.detail}
                      {p.note && ` · ${p.note}`}
                    </span>
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold tabular-nums text-slate-600">
                    <Clock className="h-3.5 w-3.5" /> {p.time}
                  </span>
                </li>
              ))}
            </ul>
            <span className="mt-5 inline-flex items-center gap-1.5 self-start rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors group-hover:bg-indigo-700">
              {s.cta} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </span>
          </Link>
        ))}
      </div>

      <section>
        <h2 className="mb-3 font-display text-lg font-bold text-slate-900">Chuẩn bị ý và câu trước khi viết, nói</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {PREP.map((p) => (
            <Link key={p.to} to={p.to} className="group rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-slate-400">
              <p.icon className="h-5 w-5 text-indigo-600" />
              <p className="mt-2 text-sm font-semibold text-slate-900 group-hover:text-indigo-700">{p.title}</p>
              <p className="mt-0.5 text-[12px] leading-snug text-slate-500">{p.text}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
};
