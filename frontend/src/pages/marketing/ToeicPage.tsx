import React from 'react';
import { Link } from 'react-router-dom';
import { usePartsInfo, useTests } from '@/shared/api/catalog';
import { useExamGuides, useScoreTable } from '@/shared/api/cms';
import { TOEIC_GUIDE_SLUG } from '@/shared/constants/public';
import { useDocumentTitle, useGate } from '@/shared/hooks';
import type { PartInfo } from '@/shared/api/catalog';
import { ActionLink, CtaStrip } from './shared/PageKit';
import { TestList } from './shared/TestList';
import { ExamGuideView, useGuideSlug } from './shared/ExamGuideView';
import { Callout, DocLayout, DocLink, DocList, DocSection, DocSub, DocTable, examDocNav, shortTitle, type DocTocItem } from './shared/DocLayout';
import { appLocale } from '@/shared/i18n';

const partAnchor = (p: PartInfo) => p.id.toLowerCase().replace('_', '-');

/** Một Part trong mục Cấu trúc đề: mô tả + lưu ý của giáo viên */
const PartBlock: React.FC<{ p: PartInfo }> = ({ p }) => (
  <div id={partAnchor(p)} className="scroll-mt-24 rounded-xl border border-slate-200 bg-white p-5">
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h4 className="font-bold text-slate-900">
        {p.name}: {p.nameVi}
      </h4>
      <span className="text-[13px] tabular-nums text-slate-500">
        {p.questions} câu{p.minutes ? ` · nên dành ~${p.minutes} phút` : ''}
      </span>
    </div>
    <p className="mt-2 text-[15px] text-slate-700">{p.description}</p>
    {p.tips.length > 0 && (
      <div className="mt-3">
        <p className="text-[13px] font-semibold text-slate-900">Giáo viên lưu ý:</p>
        <ul className="mt-1.5 list-disc space-y-1 pl-5 text-[14px] text-slate-600 marker:text-slate-400">
          {p.tips.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </div>
    )}
  </div>
);

export const ToeicPage: React.FC = () => {
  useDocumentTitle('Giới thiệu kỳ thi TOEIC');
  const gate = useGate();
  const { data: PARTS = [] } = usePartsInfo('TOEIC');
  const { data: allTests = [] } = useTests({ examType: 'TOEIC' });
  const { data: GUIDES = [] } = useExamGuides('TOEIC');
  // ?bai=<slug> → đọc bài tìm hiểu kỳ thi ngay trong khung trang
  const bai = useGuideSlug();
  const { data: SCORE_TABLE = [] } = useScoreTable();
  const tests = allTests.slice(0, 6);
  const bankTotal = PARTS.reduce((a, p) => a + (p.bankCount ?? 0), 0);
  const listening = PARTS.filter((p) => p.skill === 'Listening');
  const reading = PARTS.filter((p) => p.skill === 'Reading');

  const toc: DocTocItem[] = [
    { id: 'toeic-la-gi', label: '1. TOEIC là gì?', level: 2 },
    { id: 'cau-truc-de-thi', label: '2. Cấu trúc đề thi', level: 2 },
    { id: 'phan-listening', label: 'Phần Nghe (Listening)', level: 3 },
    { id: 'phan-reading', label: 'Phần Đọc (Reading)', level: 3 },
    { id: 'thang-diem', label: '3. Thang điểm & quy đổi', level: 2 },
    { id: 'ngan-hang-cau-hoi', label: '4. Ngân hàng câu hỏi', level: 2 },
    { id: 'tim-hieu-them', label: '5. Tìm hiểu thêm', level: 2 },
    { id: 'de-thi-thu', label: '6. Đề TOEIC trên OrbiLingo', level: 2 },
    { id: 'bat-dau-on', label: '7. Bắt đầu ôn thi', level: 2 },
  ];

  if (bai) return <ExamGuideView exam="TOEIC" slug={bai} guides={GUIDES} />;

  return (
    <DocLayout
      crumbs={[{ label: 'Giới thiệu TOEIC' }]}
      title="Giới thiệu kỳ thi TOEIC"
      lead="Thông tin kỳ thi TOEIC Listening & Reading: cấu trúc 7 Part, thang điểm 10–990, quy đổi sang CEFR/VSTEP và cách luyện trên OrbiLingo."
      nav={examDocNav('TOEIC', GUIDES)}
      toc={toc}
      actions={
        <>
          <ActionLink to={gate('/onboarding/goal', '/try')}>Làm bài xếp lớp miễn phí</ActionLink>
          <ActionLink to="/mock-tests?exam=TOEIC" variant="secondary">
            Xem đề thi thử
          </ActionLink>
        </>
      }
    >
      <DocSection id="toeic-la-gi" title="1. TOEIC là gì?">
        <p>
          <strong>TOEIC Listening & Reading</strong> là bài thi đánh giá khả năng dùng tiếng Anh trong môi trường làm việc và đời sống hằng ngày. Bài thi gồm <strong>200 câu trắc nghiệm</strong> chia
          thành 2 kỹ năng Nghe và Đọc, tổng cộng <strong>7 Part</strong>.
        </p>
        <p>Trên OrbiLingo, bạn luyện từng Part với giải thích sau mỗi câu, thi thử full test đúng 120 phút, nộp bài là có điểm quy đổi 10–990 và biết Part nào đang kéo điểm xuống.</p>
        <Callout tone="info" title="Xem nhanh">
          <DocList
            items={[
              <>
                <strong>Số câu:</strong> 200 câu (Listening 100 · Reading 100)
              </>,
              <>
                <strong>Thời gian:</strong> 120 phút (Listening ~45 phút · Reading 75 phút)
              </>,
              <>
                <strong>Thang điểm:</strong> 10 – 990
              </>,
              <>
                <strong>Đề trên OrbiLingo:</strong> {allTests.filter((t) => (t as { kind?: string }).kind !== 'MINI').length} đề full test
              </>,
            ]}
          />
        </Callout>
      </DocSection>

      <DocSection id="cau-truc-de-thi" title="2. Cấu trúc đề thi">
        <p>7 Part, chia hai kỹ năng. Audio phần Listening chỉ phát một lần; phần Reading bạn tự phân bổ thời gian.</p>
        <DocTable
          head={['Part', 'Tên phần', 'Kỹ năng', 'Số câu']}
          rows={PARTS.map((p) => [
            <a href={`#${partAnchor(p)}`} className="text-indigo-700 hover:underline">
              {p.name}
            </a>,
            p.nameVi,
            p.skill,
            <span className="tabular-nums">{p.questions}</span>,
          ])}
        />
        <DocSub id="phan-listening" title="Phần Nghe (Listening) · 100 câu · ~45 phút">
          {listening.map((p) => (
            <PartBlock key={p.id} p={p} />
          ))}
        </DocSub>
        <DocSub id="phan-reading" title="Phần Đọc (Reading) · 100 câu · 75 phút">
          {reading.map((p) => (
            <PartBlock key={p.id} p={p} />
          ))}
        </DocSub>
        <Callout tone="tip" title="Lưu ý">
          Sau mỗi bài làm trên OrbiLingo, phiếu điểm cho biết tỉ lệ đúng từng Part và đưa Part yếu vào <DocLink to={gate('/app/learning-path', '/auth/register')}>lộ trình cá nhân</DocLink>.
        </Callout>
      </DocSection>

      <DocSection id="thang-diem" title="3. Thang điểm & quy đổi">
        <p>Quy đổi theo CEFR và Khung năng lực ngoại ngữ 6 bậc của Việt Nam. Chỉ mang tính tham khảo, mỗi trường có quy định riêng.</p>
        <DocTable
          minWidth={640}
          head={['CEFR', 'TOEIC (L+R)', 'VSTEP', 'IELTS', 'Mô tả']}
          rows={SCORE_TABLE.map((r) => [r.cefr, <span className="tabular-nums">{r.toeic}</span>, r.vstep, <span className="tabular-nums">{r.ielts}</span>, <span className="text-slate-500">{r.description}</span>])}
        />
        <p>
          Muốn quy đổi một mức điểm cụ thể? Mở <DocLink to="/score-converter">công cụ quy đổi điểm</DocLink>.
        </p>
      </DocSection>

      <DocSection id="ngan-hang-cau-hoi" title="4. Ngân hàng câu hỏi">
        <p>
          OrbiLingo hiện có <strong>{bankTotal.toLocaleString(appLocale())} câu</strong> đã duyệt, dùng cho luyện Part và đề thi thử.
        </p>
        <DocTable
          head={['Part', 'Kỹ năng', 'Số câu trong ngân hàng']}
          rows={PARTS.map((p) => [p.name, p.skill, <span className="tabular-nums">{(p.bankCount ?? 0).toLocaleString(appLocale())}</span>])}
        />
        <p>
          Xem câu hỏi mẫu ở <DocLink to="/question-bank">ngân hàng câu hỏi</DocLink>.
        </p>
      </DocSection>

      <DocSection id="tim-hieu-them" title="5. Tìm hiểu thêm">
        <p>Các bài đọc nên xem theo thứ tự trước khi bắt đầu ôn:</p>
        {GUIDES.length ? (
          <ol className="space-y-2">
            {GUIDES.map((g, i) => (
              <li key={g.id}>
                <Link to={`/toeic?bai=${g.slug}`} className="group flex items-start gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 transition hover:border-indigo-400 hover:bg-indigo-500/5">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-[12px] font-bold text-white">{i + 1}</span>
                  <span className="min-w-0">
                    <span className="block font-semibold text-slate-900 group-hover:text-indigo-700">{g.title}</span>
                    <span className="block text-[13px] text-slate-500">{g.readMin} phút đọc</span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-slate-500">Đang tải bài viết…</p>
        )}
        <p>
          Xem tất cả ở <DocLink to={`/blog/category/${TOEIC_GUIDE_SLUG}`}>chuyên mục bài viết về TOEIC</DocLink>.
        </p>
      </DocSection>

      <DocSection id="de-thi-thu" title="6. Đề TOEIC trên OrbiLingo">
        <p>
          Đề full test 200 câu, có audio, đáp án và lời giải. Đề miễn phí làm được ngay sau khi đăng ký. Xem <DocLink to="/mock-tests?exam=TOEIC">tất cả đề TOEIC</DocLink>.
        </p>
        <TestList tests={tests} />
      </DocSection>

      <DocSection id="bat-dau-on" title="7. Bắt đầu ôn thi">
        <DocList
          ordered
          items={[
            <>
              <strong>Biết mình đang ở đâu:</strong> làm <DocLink to={gate('/onboarding/goal', '/try')}>bài xếp lớp</DocLink> khoảng 15 phút.
            </>,
            <>
              <strong>Học từ vựng theo chủ đề:</strong> <DocLink to={gate('/app/vocabulary?view=topic', '/auth/register')}>từ vựng TOEIC</DocLink> theo ngữ cảnh hay gặp trong đề.
            </>,
            <>
              <strong>Luyện từng Part:</strong> <DocLink to={gate('/app/dictation', '/auth/register')}>nghe chép chính tả</DocLink> cho Part 1–4, <DocLink to={gate('/app/grammar', '/auth/register')}>ngữ pháp</DocLink> và{' '}
              <DocLink to={gate('/app/reading', '/auth/register')}>Reading</DocLink> cho Part 5–7.
            </>,
            <>
              <strong>Thi thử full test:</strong> vào <DocLink to="/mock-tests?exam=TOEIC">phòng thi thử</DocLink> để làm quen 120 phút.
            </>,
          ]}
        />
        <CtaStrip title="Chưa biết mình đang ở mức nào?" text="Bài xếp lớp ngắn khoảng 15 phút, có điểm ước lượng và lộ trình tới ngày thi." action={{ label: 'Làm bài xếp lớp', to: gate('/onboarding/goal', '/try') }} />
      </DocSection>
      {GUIDES[0] && (
        <nav className="flex justify-end border-t border-slate-200 pt-8" aria-label="Chuyển bài">
          <Link to={`/toeic?bai=${GUIDES[0].slug}`} className="group flex flex-col items-end gap-1 rounded-xl border border-slate-200 px-4 py-3 text-right transition hover:border-indigo-400 hover:bg-indigo-500/5 sm:w-1/2">
            <span className="text-[12px] font-semibold text-slate-500">Bài sau →</span>
            <span className="font-semibold text-slate-900 group-hover:text-indigo-700">{shortTitle(GUIDES[0].title)}</span>
          </Link>
        </nav>
      )}
    </DocLayout>
  );
};
