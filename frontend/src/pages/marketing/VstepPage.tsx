import React from 'react';
import { Link } from 'react-router-dom';
import { usePartsInfo, useTests } from '@/shared/api/catalog';
import { useExamGuides, useRubric } from '@/shared/api/cms';
import { VSTEP_GUIDE_SLUG } from '@/shared/constants/public';
import { useDocumentTitle, useGate } from '@/shared/hooks';
import { ActionLink, CtaStrip } from './shared/PageKit';
import { TestList } from './shared/TestList';
import { ExamGuideView, useGuideSlug } from './shared/ExamGuideView';
import { Callout, DocLayout, DocLink, DocList, DocSection, DocSub, DocTable, examDocNav, shortTitle, type DocTocItem } from './shared/DocLayout';

const LEVELS = [
  { level: 'B1', bac: 'Bậc 3', score: '4.0 – 5.5', who: 'Chuẩn đầu ra tốt nghiệp đại học ở hầu hết các trường', can: 'Nghe thông báo, hội thoại quen thuộc; viết email 120 từ; nói 2–3 phút về đời sống' },
  { level: 'B2', bac: 'Bậc 4', score: '6.0 – 8.0', who: 'Đầu vào/đầu ra thạc sĩ, giáo viên tiếng Anh tiểu học – THCS, nhiều vị trí doanh nghiệp', can: 'Đọc bài học thuật 600–800 từ; viết luận 250 từ có lập luận; thảo luận, phản biện' },
  { level: 'C1', bac: 'Bậc 5', score: '8.5 – 10', who: 'Giáo viên tiếng Anh THPT, giảng viên, nghiên cứu sinh', can: 'Dùng từ vựng học thuật linh hoạt; bài viết mạch lạc, cấu trúc phức; phát triển chủ đề trừu tượng' },
];

const GRADING: Record<string, string> = { Listening: 'Chấm tự động', Reading: 'Chấm tự động', Writing: 'Giáo viên chấm theo 4 tiêu chí', Speaking: 'Giáo viên chấm bản ghi âm' };
const SKILL_VI: Record<string, string> = { Listening: 'Nghe', Reading: 'Đọc', Writing: 'Viết', Speaking: 'Nói' };
const partId = (skill: string) => `phan-${skill.toLowerCase()}`;

/** Tiêu chí chấm Viết (bảng rubrics trong CSDL) — giáo viên chấm theo đúng bộ này */
const RubricTable: React.FC = () => {
  const { data: r } = useRubric('VSTEP_WRITING_T2');
  if (!r) return null;
  return (
    <>
      <p>
        Bài Viết được giáo viên chấm theo bộ tiêu chí <strong>{r.name}</strong> (tối đa {r.scaleMax} điểm). Điểm bài là trung bình có trọng số của các tiêu chí, kèm nhận xét của giáo viên.
      </p>
      <DocTable head={['Tiêu chí', 'Trọng số', 'Mô tả']} rows={r.criteria.map((c) => [c.label, `${Math.round(c.weight * 100)}%`, c.description ?? ''])} />
    </>
  );
};

export const VstepPage: React.FC = () => {
  useDocumentTitle('Giới thiệu kỳ thi VSTEP');
  const gate = useGate();
  const { data: tests = [] } = useTests({ examType: 'VSTEP' });
  const { data: PARTS = [] } = usePartsInfo('VSTEP');
  const { data: GUIDES = [] } = useExamGuides('VSTEP');
  // ?bai=<slug> → đọc bài tìm hiểu kỳ thi ngay trong khung trang
  const bai = useGuideSlug();

  const toc: DocTocItem[] = [
    { id: 'vstep-la-gi', label: '1. VSTEP là gì?', level: 2 },
    { id: 'bac-nang-luc', label: '2. Bậc năng lực', level: 2 },
    { id: 'cau-truc-de-thi', label: '3. Cấu trúc đề thi', level: 2 },
    ...PARTS.map((p) => ({ id: partId(p.skill), label: `Phần ${SKILL_VI[p.skill] ?? p.nameVi} (${p.skill})`, level: 3 as const })),
    { id: 'cach-tinh-diem', label: '4. Cách tính điểm', level: 2 },
    { id: 'tim-hieu-them', label: '5. Tìm hiểu thêm', level: 2 },
    { id: 'de-thi-thu', label: '6. Đề VSTEP trên OrbiLingo', level: 2 },
    { id: 'bat-dau-on', label: '7. Bắt đầu ôn thi', level: 2 },
  ];

  if (bai) return <ExamGuideView exam="VSTEP" slug={bai} guides={GUIDES} />;

  return (
    <DocLayout
      crumbs={[{ label: 'Giới thiệu VSTEP' }]}
      title="Giới thiệu kỳ thi VSTEP"
      lead="Thông tin kỳ thi VSTEP bậc 3–5 (B1, B2, C1): bậc năng lực, cấu trúc đề, cách tính điểm và cách luyện trên OrbiLingo."
      nav={examDocNav('VSTEP', GUIDES)}
      toc={toc}
      actions={
        <>
          <ActionLink to={gate('/onboarding/goal', '/try')}>Làm bài xếp lớp miễn phí</ActionLink>
          <ActionLink to="/mock-tests?exam=VSTEP" variant="secondary">
            Xem đề mẫu
          </ActionLink>
        </>
      }
    >
      <DocSection id="vstep-la-gi" title="1. VSTEP là gì?">
        <p>
          <strong>VSTEP</strong> (Vietnamese Standardized Test of English Proficiency) là bài thi đánh giá năng lực tiếng Anh bậc 3–5 theo Khung năng lực ngoại ngữ 6 bậc dùng cho Việt Nam, tương ứng
          <strong> B1, B2, C1</strong> của khung CEFR. Bài thi gồm đủ <strong>4 kỹ năng</strong>: Nghe, Đọc, Viết và Nói.
        </p>
        <p>Trên OrbiLingo, phần Nghe và Đọc được chấm tự động ngay khi nộp. Viết và Nói được giáo viên chấm theo tiêu chí của Bộ GD&ĐT, có nhận xét từng lỗi để biết lần sau sửa gì.</p>
        <Callout tone="info" title="Xem nhanh">
          <DocList
            items={[
              <>
                <strong>Kỹ năng:</strong> Nghe · Đọc · Viết · Nói
              </>,
              <>
                <strong>Thời gian:</strong> khoảng 172 phút
              </>,
              <>
                <strong>Thang điểm:</strong> 0 – 10 cho mỗi kỹ năng, điểm chung là trung bình 4 kỹ năng
              </>,
              <>
                <strong>Đề trên OrbiLingo:</strong> {tests.length} đề mẫu
              </>,
            ]}
          />
        </Callout>
      </DocSection>

      <DocSection id="bac-nang-luc" title="2. Bậc năng lực">
        <p>Điểm VSTEP là trung bình 4 kỹ năng, làm tròn 0.5. Bảng dưới cho biết mỗi bậc cần bao nhiêu điểm và thường được yêu cầu ở đâu.</p>
        <DocTable
          minWidth={680}
          head={['Bậc', 'Điểm trung bình', 'Thường được yêu cầu cho', 'Cần làm được']}
          rows={LEVELS.map((l) => [
            <>
              {l.level}
              <span className="block text-[12px] font-normal text-slate-500">{l.bac}</span>
            </>,
            <span className="whitespace-nowrap tabular-nums">{l.score}</span>,
            l.who,
            l.can,
          ])}
        />
        <Callout tone="warn" title="Lưu ý">
          Điểm trung bình <strong>dưới 4.0</strong> không được cấp chứng chỉ. Hãy kiểm tra quy định bậc cần đạt của trường hoặc đơn vị bạn trước khi đăng ký thi.
        </Callout>
      </DocSection>

      <DocSection id="cau-truc-de-thi" title="3. Cấu trúc đề thi">
        <p>Theo định dạng đề thi VSTEP.3-5 ban hành kèm Quyết định 729/QĐ-BGDĐT. Thi trên máy tính hoặc giấy tuỳ đơn vị tổ chức.</p>
        {PARTS.map((p) => (
          <DocSub key={p.id} id={partId(p.skill)} title={`Phần ${SKILL_VI[p.skill] ?? p.nameVi} (${p.skill})`}>
            <DocList
              items={[
                <>
                  <strong>Mục đích:</strong> {p.description}
                </>,
                <>
                  <strong>Thời gian:</strong> {p.minutes} phút
                </>,
                <>
                  <strong>{p.skill === 'Writing' || p.skill === 'Speaking' ? 'Số phần:' : 'Số câu hỏi:'}</strong> {p.questions}
                </>,
                <>
                  <strong>Cách chấm trên OrbiLingo:</strong> {GRADING[p.skill]}
                </>,
              ]}
            />
            {p.tips.length > 0 && (
              <Callout tone="tip" title={`Mẹo phần ${SKILL_VI[p.skill] ?? p.nameVi}`}>
                <DocList items={p.tips} />
              </Callout>
            )}
          </DocSub>
        ))}
      </DocSection>

      <DocSection id="cach-tinh-diem" title="4. Cách tính điểm">
        <DocList
          items={[
            'Mỗi kỹ năng được chấm theo thang 0 – 10.',
            'Điểm chung là trung bình cộng 4 kỹ năng, làm tròn đến 0.5.',
            'Bậc năng lực được xét theo điểm chung (xem bảng ở mục 2).',
          ]}
        />
        <RubricTable />
        <p>
          Muốn tự tính nhanh? Dùng <DocLink to="/score-converter">công cụ quy đổi điểm</DocLink> để nhập điểm 4 kỹ năng và xem bậc tương ứng.
        </p>
      </DocSection>

      <DocSection id="tim-hieu-them" title="5. Tìm hiểu thêm">
        <p>Các bài đọc nên xem theo thứ tự trước khi bắt đầu ôn:</p>
        {GUIDES.length ? (
          <ol className="space-y-2">
            {GUIDES.map((g, i) => (
              <li key={g.id}>
                <Link to={`/vstep?bai=${g.slug}`} className="group flex items-start gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 transition hover:border-indigo-400 hover:bg-indigo-500/5">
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
          Xem tất cả ở <DocLink to={`/blog/category/${VSTEP_GUIDE_SLUG}`}>chuyên mục bài viết về VSTEP</DocLink>.
        </p>
      </DocSection>

      <DocSection id="de-thi-thu" title="6. Đề VSTEP trên OrbiLingo">
        <p>
          Đề mẫu theo định dạng chính thức và đề luyện tập theo từng bậc. Xem <DocLink to="/mock-tests?exam=VSTEP">tất cả đề VSTEP</DocLink>.
        </p>
        <TestList tests={tests} />
      </DocSection>

      <DocSection id="bat-dau-on" title="7. Bắt đầu ôn thi">
        <DocList
          ordered
          items={[
            <>
              <strong>Biết mình đang ở đâu:</strong> <DocLink to={gate('/onboarding/goal', '/try')}>Làm bài xếp lớp</DocLink> khoảng 15 phút.
            </>,
            <>
              <strong>Nắm từ vựng theo chủ đề:</strong> <DocLink to={gate('/app/vocabulary?view=vstep', '/auth/register')}>49 chủ đề từ vựng VSTEP</DocLink> có IPA và câu ví dụ.
            </>,
            <>
              <strong>Luyện từng kỹ năng:</strong> <DocLink to="/practice">Nghe & Đọc</DocLink>, <DocLink to={gate('/app/writing', '/auth/register')}>Viết</DocLink>,{' '}
              <DocLink to={gate('/app/speaking', '/auth/register')}>Nói</DocLink>.
            </>,
            <>
              <strong>Thi thử đủ 4 kỹ năng:</strong> <DocLink to="/mock-tests?exam=VSTEP">Vào phòng thi thử</DocLink> để làm quen áp lực thời gian.
            </>,
          ]}
        />
        <CtaStrip title="Không chắc nên thi B1 hay B2?" text="Bài xếp lớp khoảng 15 phút cho biết bậc hiện tại và số tuần cần để lên bậc mục tiêu." action={{ label: 'Làm bài xếp lớp', to: gate('/onboarding/goal', '/try') }} />
      </DocSection>
      {GUIDES[0] && (
        <nav className="flex justify-end border-t border-slate-200 pt-8" aria-label="Chuyển bài">
          <Link to={`/vstep?bai=${GUIDES[0].slug}`} className="group flex flex-col items-end gap-1 rounded-xl border border-slate-200 px-4 py-3 text-right transition hover:border-indigo-400 hover:bg-indigo-500/5 sm:w-1/2">
            <span className="text-[12px] font-semibold text-slate-500">Bài sau →</span>
            <span className="font-semibold text-slate-900 group-hover:text-indigo-700">{shortTitle(GUIDES[0].title)}</span>
          </Link>
        </nav>
      )}
    </DocLayout>
  );
};
