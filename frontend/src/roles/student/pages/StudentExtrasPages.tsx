/**
 * Luyện bổ trợ — một mục chung gom các công cụ luyện nền tảng của từng kỳ thi.
 *   /app/vstep-extras  — Nghe chép chính tả VSTEP · Luyện dịch Việt – Anh · Mindmap chủ đề
 *   /app/toeic-extras  — Nghe chép chính tả TOEIC · Ngữ pháp Part 5–6 · Luyện điểm yếu
 * Mỗi thẻ: luyện kỹ năng nào, khối lượng nội dung và tiến độ của tôi (nếu có). Một component ExtrasHub, dữ liệu theo config.
 */
import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookMarked, Headphones, Languages, Mic, Network, Target } from 'lucide-react';
import { useDocumentTitle } from '@/shared/hooks';
import { PageHeader } from '@/shared/components/ui';
import { useDictationList, useGrammarTopics, useMistakes } from '@/shared/api/learner';
import { useMindmaps, useTranslationLessons } from '@/shared/api/vstepPractice';
import { cn } from '@/shared/utils';
import { useShadowVideos } from '@/shared/api/shadowing';

const shadowTool = (count: number) => ({
  to: '/app/listen-repeat',
  icon: Mic,
  accent: 'text-indigo-600 bg-indigo-500/10',
  title: 'Nghe & nói theo',
  skill: 'Bổ trợ Nghe & Nói',
  text: 'Nghe video YouTube có phụ đề theo từng câu rồi nói đuổi theo người bản xứ; máy nhận giọng và chấm khớp từng từ. Tự thêm video bạn thích.',
  facts: [`${count} video`, 'A2 → C1', 'Phụ đề Anh – Việt'],
});

interface ExtraTool {
  to: string;
  icon: React.ElementType;
  accent: string;
  title: string;
  skill: string;
  text: string;
  facts: string[];
  progress?: string | null;
}

const n = (v: number) => (v ? v.toLocaleString('vi-VN') : '…');

const ExtrasHub: React.FC<{ exam: 'TOEIC' | 'VSTEP'; description: string; tools: ExtraTool[] }> = ({ exam, description, tools }) => (
  <div className="space-y-6">
    <PageHeader crumbs={[{ label: exam, to: exam === 'VSTEP' ? '/vstep' : '/toeic' }, { label: 'Luyện bổ trợ' }]} title={`Luyện bổ trợ ${exam}`} icon={<Network />} description={description} />
    <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
      {tools.map((t) => (
        <Link key={t.to} to={t.to} className="group flex flex-col rounded-2xl border border-slate-200 bg-white p-6 transition-colors hover:border-slate-400">
          <div className="flex items-start justify-between gap-3">
            <span className={cn('flex h-12 w-12 items-center justify-center rounded-xl', t.accent)}>
              <t.icon className="h-6 w-6" />
            </span>
            <span className="rounded-full bg-slate-500/10 px-2.5 py-1 text-xs font-semibold text-slate-600">{t.skill}</span>
          </div>
          <h2 className="mt-4 font-display text-xl font-bold text-slate-900 group-hover:text-indigo-700">{t.title}</h2>
          <p className="mt-1 flex-1 text-[14px] leading-relaxed text-slate-600">{t.text}</p>
          <ul className="mt-4 flex flex-wrap gap-1.5">
            {t.facts.map((f) => (
              <li key={f} className="rounded-md bg-slate-500/[0.08] px-2 py-0.5 text-xs font-semibold tabular-nums text-slate-600">
                {f}
              </li>
            ))}
          </ul>
          {t.progress && <p className="mt-3 text-xs font-semibold text-emerald-700">{t.progress}</p>}
          <span className="mt-5 inline-flex items-center gap-1.5 self-start rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors group-hover:bg-indigo-700">
            Bắt đầu <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </span>
        </Link>
      ))}
    </div>
  </div>
);

export const StudentVstepExtrasPage: React.FC = () => {
  useDocumentTitle('Luyện bổ trợ VSTEP');
  const { data: shadow } = useShadowVideos();
  const { data: dict = [] } = useDictationList();
  const { data: trans = [] } = useTranslationLessons();
  const { data: maps = [] } = useMindmaps();
  const done = trans.reduce((a, l) => a + l.progress.done, 0);
  const total = trans.reduce((a, l) => a + l.progress.total, 0);

  return (
    <ExtrasHub
      exam="VSTEP"
      description="Công cụ luyện nền tảng đi kèm 4 kỹ năng: nghe chép từng câu, dịch câu để viết chuẩn, sơ đồ ý để nói và viết có dàn bài."
      tools={[
        {
          to: '/app/dictation?exam=VSTEP',
          icon: Headphones,
          accent: 'text-sky-600 bg-sky-500/10',
          title: 'Nghe chép chính tả',
          skill: 'Bổ trợ Nghe',
          text: 'Nghe từng câu bằng audio gốc rồi gõ lại; hệ thống chỉ ra từ nghe sót. Luyện bắt âm cuối, nối âm, từ chức năng.',
          facts: [`${n(dict.filter((d) => d.examType === 'VSTEP').length)} bài`, 'A1 → C1', 'Part 1–3 của đề'],
        },
        shadowTool(shadow?.items.length ?? 0),
        {
          to: '/app/translation',
          icon: Languages,
          accent: 'text-emerald-600 bg-emerald-500/10',
          title: 'Luyện dịch Việt – Anh',
          skill: 'Bổ trợ Viết',
          text: 'Dịch câu tiếng Việt sang tiếng Anh, so với câu mẫu từng từ. Ba nhóm: cấu trúc ngữ pháp, dịch thư Task 1, dịch bài luận Task 2.',
          facts: [`${n(trans.length)} bài`, `${n(total)} câu`, 'B1 · B2 · C1'],
          progress: done ? `Đã dịch đạt ${n(done)}/${n(total)} câu` : null,
        },
        {
          to: '/app/mindmap',
          icon: Network,
          accent: 'text-violet-600 bg-violet-500/10',
          title: 'Mindmap chủ đề',
          skill: 'Bổ trợ Nói & Viết',
          text: 'Sơ đồ tư duy song ngữ theo chủ đề hay ra thi: khía cạnh, ý chính, lý do, ví dụ — lên dàn ý nhanh cho Nói Part 3 và bài luận.',
          facts: [`${n(maps.length)} chủ đề`, 'Anh – Việt', '5 khung ý'],
        },
      ]}
    />
  );
};

export const StudentToeicExtrasPage: React.FC = () => {
  useDocumentTitle('Luyện bổ trợ TOEIC');
  const { data: shadow } = useShadowVideos();
  const { data: dict = [] } = useDictationList();
  const { data: grammar = [] } = useGrammarTopics();
  const { data: mistakes = [] } = useMistakes({ resolved: false });
  const toeicDict = dict.filter((d) => (d.examType ?? 'TOEIC') === 'TOEIC');

  return (
    <ExtrasHub
      exam="TOEIC"
      description="Công cụ luyện nền tảng đi kèm Listening & Reading: nghe chép từng câu, nắm chắc ngữ pháp Part 5–6 và luyện lại đúng dạng câu bạn hay sai."
      tools={[
        {
          to: '/app/dictation?exam=TOEIC',
          icon: Headphones,
          accent: 'text-sky-600 bg-sky-500/10',
          title: 'Nghe chép chính tả',
          skill: 'Bổ trợ Listening',
          text: 'Nghe từng câu hội thoại, bài nói rồi gõ lại; hệ thống chỉ ra từ nghe sót. Luyện bắt âm cuối, nối âm, số liệu, tên riêng.',
          facts: [`${n(toeicDict.length)} bài`, 'Part 2–4'],
        },
        shadowTool(shadow?.items.length ?? 0),
        {
          to: '/app/grammar',
          icon: BookMarked,
          accent: 'text-amber-600 bg-amber-500/10',
          title: 'Ngữ pháp Part 5–6',
          skill: 'Bổ trợ Reading',
          text: 'Chủ điểm hay ra trong Part 5–6: từ loại, thì, mệnh đề quan hệ, giới từ, liên từ… mỗi chủ điểm có lý thuyết ngắn và bài tập.',
          facts: [`${n(grammar.length)} chủ điểm`, 'Có bài tập'],
        },
        {
          to: '/app/drills',
          icon: Target,
          accent: 'text-rose-600 bg-rose-500/10',
          title: 'Luyện điểm yếu',
          skill: 'Cá nhân hoá',
          text: 'Tạo lượt luyện từ chính những câu bạn làm sai và dạng câu có tỉ lệ đúng thấp nhất; làm đúng thì câu được gỡ khỏi sổ lỗi.',
          facts: ['Theo dạng câu', 'Theo nguyên nhân sai'],
          progress: mistakes.length ? `${n(mistakes.length)} câu sai đang chờ luyện lại` : null,
        },
      ]}
    />
  );
};
