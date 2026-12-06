/**
 * Tính & quy đổi điểm — /score-converter
 *   1. Tính điểm theo đúng cách chấm của kỳ thi (không phải tra bảng):
 *        TOEIC  — số câu đúng Listening / Reading → điểm từng phần theo bảng quy đổi của hệ thống → tổng 10–990
 *        VSTEP  — điểm 4 kỹ năng → trung bình làm tròn 0,5 → bậc 3 / 4 / 5
 *        IELTS  — band 4 kỹ năng → band tổng theo quy tắc làm tròn của IELTS
 *      → trình độ CEFR, vị trí trên thang A1–C2, điểm tương đương ở kỳ thi khác.
 *   2. Bảng quy đổi = chọn mục tiêu: bấm một trình độ → điểm cần đạt ở từng kỳ thi + khoảng cách từ điểm vừa tính.
 *   Hai chuẩn quy đổi TOEIC (chỉ cột TOEIC khác nhau, IELTS / TOEFL / VSTEP giống nhau):
 *     VN  — mức thị trường Việt Nam hay dùng (chuẩn đầu ra nhiều trường, tuyển dụng): B1 ≈ 450, B2 ≈ 600, C1 ≈ 850 — mặc định
 *     ETS — mức ETS / Thông tư 23/2021 (tính trên Listening + Reading): B1 từ 550, B2 từ 785, C1 từ 945 (bảng score.equivalences)
 */
import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Flag, Info, Target } from 'lucide-react';
import { useScoreConversion, useScoreTable } from '@/shared/api/cms';
import type { ScoreRow } from '@/shared/types';
import { useDocumentTitle } from '@/shared/hooks';
import { cn } from '@/shared/utils';
import { DEFAULT_VSTEP_BANDS, ieltsOverall, minFor, overallHalf, rowFor, toeicPart, vstepLevel, vstepNext, type ScoreExam, type ToeicTable, type VstepBands } from '@/shared/utils/scoreCalc';
import { Accent, PageHeader, Section, SectionHead, CtaStrip } from './shared/PageKit';

const EXAMS: { v: ScoreExam; label: string; sub: string }[] = [
  { v: 'TOEIC', label: 'TOEIC', sub: 'Listening & Reading' },
  { v: 'VSTEP', label: 'VSTEP', sub: 'Bậc 3 – 5' },
  { v: 'IELTS', label: 'IELTS', sub: 'Academic / General' },
];
const VSTEP_SKILLS = ['Nghe', 'Đọc', 'Viết', 'Nói'];
const IELTS_SKILLS = ['Listening', 'Reading', 'Writing', 'Speaking'];
const HOW: Record<ScoreExam, string[]> = {
  TOEIC: [
    'Mỗi phần 100 câu. Số câu đúng được quy đổi sang điểm 5–495 theo bảng của ETS — không phải mỗi câu một số điểm cố định.',
    'Tổng điểm = Listening + Reading (10–990). Câu bỏ trống tính như câu sai, nên luôn chọn đáp án.',
    'Bảng quy đổi ở đây là bảng hệ thống dùng chấm đề thi thử; điểm thật có thể lệch ±5–15 tuỳ độ khó từng đề.',
  ],
  VSTEP: [
    'Bốn kỹ năng chấm thang 10. Điểm tổng = trung bình cộng 4 kỹ năng, làm tròn đến 0,5.',
    'Từ 4,0 → bậc 3 (B1) · từ 6,0 → bậc 4 (B2) · từ 8,5 → bậc 5 (C1). Dưới 4,0 không được cấp chứng chỉ.',
    'Kỹ năng yếu kéo cả điểm tổng xuống — tăng 1 điểm ở một kỹ năng làm điểm tổng tăng 0,25.',
  ],
  IELTS: [
    'Mỗi kỹ năng chấm band 0–9 (bước 0,5). Band tổng = trung bình 4 kỹ năng, làm tròn đến 0,5 gần nhất.',
    'Trung bình lẻ .25 làm tròn lên .5, lẻ .75 làm tròn lên số nguyên kế tiếp (vd 6,25 → 6,5; 6,75 → 7,0).',
    'Nhiều trường yêu cầu thêm band tối thiểu từng kỹ năng (vd không kỹ năng nào dưới 5,5).',
  ],
};
const NOTES = [
  'Bậc VSTEP theo Khung năng lực ngoại ngữ 6 bậc (Thông tư 01/2014/TT-BGDĐT), tương ứng CEFR A1–C2.',
  'TOEIC có hai cách quy đổi: mức thị trường Việt Nam (B1 ≈ 450, B2 ≈ 600) dùng phổ biến ở chuẩn đầu ra, tuyển dụng; mức ETS / Thông tư 23/2021 (B1 từ 550, B2 từ 785) dùng cho hồ sơ thạc sĩ và yêu cầu cả Nói, Viết.',
  'TOEIC Listening & Reading không đo Viết và Nói — nhiều nơi yêu cầu thêm chứng chỉ 4 kỹ năng.',
  'Mỗi trường, mỗi cơ quan có bảng quy đổi riêng. Hãy đối chiếu văn bản của nơi bạn nộp chứng chỉ.',
];
/** Mức TOEIC (L+R) theo cách quy đổi phổ biến ở Việt Nam — C2 không có mốc (TOEIC L&R tối đa tương đương C1) */
const VN_TOEIC: Record<string, string> = { A1: '< 250', A2: '250 – 445', B1: '450 – 595', B2: '600 – 845', C1: '850 – 990', C2: '—' };
type Standard = 'VN' | 'ETS';
const STANDARDS: { v: Standard; label: string; desc: string }[] = [
  { v: 'VN', label: 'Thị trường Việt Nam', desc: 'Mức phổ biến ở chuẩn đầu ra đại học, tuyển dụng: B1 ≈ 450, B2 ≈ 600, C1 ≈ 850' },
  { v: 'ETS', label: 'ETS / Thông tư 23', desc: 'Mức ETS công bố, Bộ GD&ĐT dùng cho thạc sĩ (kèm Nói, Viết): B1 từ 550, B2 từ 785' },
];

const LADDER_TONE = ['bg-slate-400', 'bg-sky-400', 'bg-indigo-500', 'bg-violet-500', 'bg-emerald-500', 'bg-amber-500'];

const fmt = (exam: ScoreExam, n: number) => (exam === 'TOEIC' ? String(Math.round(n)) : n.toFixed(1).replace('.', ','));

/** Thanh kéo + ô số, dùng cho số câu đúng / điểm kỹ năng */
const ScoreInput: React.FC<{ label: string; value: number; onChange: (v: number) => void; min: number; max: number; step: number; right?: React.ReactNode; hint?: string }> = ({ label, value, onChange, min, max, step, right, hint }) => (
  <div>
    <div className="flex items-baseline justify-between gap-3">
      <label className="text-sm font-medium text-slate-800">
        {label}
        {hint && <span className="ml-1.5 text-[12px] font-normal text-slate-500">{hint}</span>}
      </label>
      {right}
    </div>
    <div className="mt-1.5 flex items-center gap-3">
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="h-2 flex-1 cursor-pointer accent-indigo-600" aria-label={label} />
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => {
          const n = Number(e.target.value);
          if (!Number.isNaN(n)) onChange(Math.min(max, Math.max(min, Math.round(n / step) * step)));
        }}
        className="h-9 w-20 rounded-lg border border-slate-300 bg-white px-2 text-right text-[15px] font-semibold tabular-nums text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
        aria-label={`${label} (số)`}
      />
    </div>
  </div>
);

export const ScoreConverterPage: React.FC = () => {
  useDocumentTitle('Tính & quy đổi điểm');
  const { data: RAW = [] } = useScoreTable();
  const [standard, setStandard] = useState<Standard>('VN');
  // chỉ cột TOEIC đổi theo chuẩn — các phép tra trình độ / mục tiêu bên dưới dùng bảng đã chọn
  const TABLE = useMemo(() => (standard === 'VN' ? RAW.map((r) => ({ ...r, toeic: VN_TOEIC[r.cefr] ?? r.toeic })) : RAW), [RAW, standard]);
  const { data: toeicConv } = useScoreConversion('TOEIC');
  const { data: vstepConv } = useScoreConversion('VSTEP');
  const toeicTable = (toeicConv ?? null) as unknown as ToeicTable | null;
  const bands = ((vstepConv as unknown as { bands?: VstepBands } | undefined)?.bands ?? DEFAULT_VSTEP_BANDS) as VstepBands;

  const [exam, setExam] = useState<ScoreExam>('TOEIC');
  const [toeic, setToeic] = useState({ l: 70, r: 60 });
  const [vstep, setVstep] = useState([6, 6, 5.5, 5]);
  const [ielts, setIelts] = useState([6, 6.5, 5.5, 6]);
  const [targetCefr, setTargetCefr] = useState<string | null>(null);

  // ---- Điểm vừa tính + trình độ tương ứng
  const lScore = toeicPart(toeicTable, 'LISTENING', toeic.l);
  const rScore = toeicPart(toeicTable, 'READING', toeic.r);
  const score = exam === 'TOEIC' ? lScore + rScore : exam === 'VSTEP' ? overallHalf(vstep) : ieltsOverall(ielts);
  const row: ScoreRow | null = useMemo(() => {
    if (exam !== 'VSTEP') return rowFor(TABLE, exam, score);
    const lvl = vstepLevel(score, bands);
    return lvl ? TABLE.find((r) => r.cefr === lvl) ?? null : null;
  }, [TABLE, exam, score, bands]);
  const idx = row ? TABLE.findIndex((r) => r.cefr === row.cefr) : -1;

  // ---- Mục tiêu: dòng bấm chọn, mặc định bậc kế tiếp
  const target = TABLE.find((r) => r.cefr === targetCefr) ?? TABLE[idx + 1] ?? null;
  const targetMin = target ? (exam === 'VSTEP' ? bands.find((b) => b.level === target.cefr)?.min ?? null : minFor(target, exam)) : null;
  const reached = targetMin !== null && score >= targetMin;
  const gap = useMemo(() => {
    if (!target || targetMin === null || reached) return null;
    if (exam === 'TOEIC') {
      // số câu đúng mỗi phần (như nhau) tối thiểu để đạt mục tiêu
      let c = 0;
      while (c < 100 && toeicPart(toeicTable, 'LISTENING', c) + toeicPart(toeicTable, 'READING', c) < targetMin) c++;
      return { points: targetMin - score, text: `≈ ${c}/100 câu đúng mỗi phần (hiện ${toeic.l} và ${toeic.r})` };
    }
    // trung bình làm tròn 0,5 → cần tổng 4 kỹ năng ≥ (mốc − 0,25) × 4; gợi ý cộng dần 0,5 vào kỹ năng thấp nhất
    const list = exam === 'VSTEP' ? vstep : ielts;
    const names = exam === 'VSTEP' ? VSTEP_SKILLS : IELTS_SKILLS;
    const max = exam === 'VSTEP' ? 10 : 9;
    const need = Math.max(0, (targetMin - 0.25) * 4 - list.reduce((a, b) => a + b, 0));
    const plan = [...list];
    for (let left = need; left > 0.001; left -= 0.5) {
      const i = plan.reduce((lo, v, j) => (v < plan[lo] && v < max ? j : lo), plan.findIndex((v) => v < max));
      if (i < 0) break;
      plan[i] += 0.5;
    }
    const adds = plan.map((v, i) => ({ name: names[i], add: v - list[i] })).filter((x) => x.add > 0);
    return {
      points: targetMin - score,
      text: `cần thêm ${need.toFixed(1).replace('.', ',')} điểm tổng 4 kỹ năng — nhanh nhất là nâng kỹ năng yếu: ${adds.map((x) => `${x.name} +${x.add.toFixed(1).replace('.', ',')}`).join(', ')}`,
    };
  }, [target, targetMin, reached, exam, score, toeicTable, toeic, vstep, ielts]);
  const next = exam === 'VSTEP' ? vstepNext(score, bands) : null;

  const skills = exam === 'VSTEP' ? vstep : ielts;
  const setSkill = (i: number, v: number) => (exam === 'VSTEP' ? setVstep : setIelts)((s) => s.map((x, j) => (j === i ? v : x)));

  return (
    <div className="bg-page">
      <PageHeader
        crumbs={[{ label: 'Trang chủ', to: '/' }, { label: 'Công cụ' }, { label: 'Quy đổi điểm' }]}
        eyebrow="Công cụ"
        title={
          <>
            <Accent>Tính & quy đổi điểm</Accent> TOEIC, VSTEP, IELTS
          </>
        }
        lead="Tính điểm từ kết quả từng phần theo đúng cách chấm của kỳ thi, xem trình độ CEFR tương đương và còn cách mục tiêu bao xa. Miễn phí, không cần đăng nhập."
      />

      <Section innerClassName="pt-10 md:pt-12">
        <div className="grid gap-8 lg:grid-cols-[1.35fr_1fr]">
          {/* ---------- Máy tính điểm ---------- */}
          <div id="may-tinh" className="scroll-mt-24 overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div role="tablist" aria-label="Kỳ thi" className="grid grid-cols-3 border-b border-slate-200">
              {EXAMS.map((e) => (
                <button
                  key={e.v}
                  type="button"
                  role="tab"
                  aria-selected={exam === e.v}
                  onClick={() => {
                    setExam(e.v);
                    setTargetCefr(null);
                  }}
                  className={cn('border-b-2 px-3 py-3 text-center transition-colors', exam === e.v ? 'border-indigo-600 bg-indigo-500/[0.05]' : 'border-transparent hover:bg-slate-500/[0.04]')}
                >
                  <span className={cn('block font-semibold', exam === e.v ? 'text-indigo-700' : 'text-slate-800')}>{e.label}</span>
                  <span className="block text-[12px] text-slate-500">{e.sub}</span>
                </button>
              ))}
            </div>

            <div className="space-y-5 p-5 md:p-6">
              {exam === 'TOEIC' ? (
                <>
                  <ScoreInput label="Listening" hint="số câu đúng / 100" value={toeic.l} min={0} max={100} step={1} onChange={(l) => setToeic((t) => ({ ...t, l }))} right={<span className="text-sm tabular-nums text-slate-500">→ <b className="text-slate-900">{lScore}</b> / 495</span>} />
                  <ScoreInput label="Reading" hint="số câu đúng / 100" value={toeic.r} min={0} max={100} step={1} onChange={(r) => setToeic((t) => ({ ...t, r }))} right={<span className="text-sm tabular-nums text-slate-500">→ <b className="text-slate-900">{rScore}</b> / 495</span>} />
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-slate-200 pt-4">
                    <span className="text-[13px] font-medium text-slate-700">Chuẩn quy đổi trình độ</span>
              <div role="radiogroup" aria-label="Chuẩn quy đổi TOEIC" className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5">
                {STANDARDS.map((x) => (
                  <button key={x.v} type="button" role="radio" aria-checked={standard === x.v} title={x.desc} onClick={() => setStandard(x.v)} className={cn('rounded-md px-3 py-1.5 text-[13px] font-semibold transition-colors', standard === x.v ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900')}>
                    {x.label}
                  </button>
                ))}
              </div>
                    <span className="w-full text-[12px] text-slate-500">{STANDARDS.find((x) => x.v === standard)!.desc}</span>
                  </div>
                </>
              ) : (
                <div className="grid gap-5 sm:grid-cols-2">
                  {(exam === 'VSTEP' ? VSTEP_SKILLS : IELTS_SKILLS).map((s, i) => (
                    <ScoreInput key={s} label={s} hint={exam === 'VSTEP' ? '/ 10' : 'band / 9'} value={skills[i]} min={0} max={exam === 'VSTEP' ? 10 : 9} step={0.5} onChange={(v) => setSkill(i, v)} />
                  ))}
                </div>
              )}
            </div>

            {/* Kết quả */}
            <div className="border-t border-slate-200 bg-slate-500/[0.03] p-5 md:p-6" aria-live="polite">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-[13px] text-slate-500">{exam === 'TOEIC' ? 'Tổng điểm TOEIC' : exam === 'VSTEP' ? 'Điểm VSTEP (trung bình 4 kỹ năng)' : 'IELTS Overall band'}</p>
                  <p className="font-display text-5xl font-extrabold tabular-nums tracking-tight text-slate-900">
                    {fmt(exam, score)}
                    <span className="ml-1.5 text-lg font-semibold text-slate-400">/ {exam === 'TOEIC' ? 990 : exam === 'VSTEP' ? 10 : 9}</span>
                  </p>
                  {exam !== 'TOEIC' && (
                    <p className="text-[12px] text-slate-500">
                      Trung bình {(skills.reduce((a, b) => a + b, 0) / 4).toFixed(3).replace(/0+$/, '').replace(/\.$/, '').replace('.', ',')} → làm tròn {fmt(exam, score)}
                    </p>
                  )}
                </div>
                <div className="text-right">
                  <p className="text-[13px] text-slate-500">Trình độ</p>
                  {row ? (
                    <p className="text-2xl font-bold text-slate-900">
                      CEFR {row.cefr}
                      {exam === 'VSTEP' && <span className="ml-2 align-middle text-sm font-semibold text-indigo-700">{row.vstep.replace(/\s*\(.*\)/, '')}</span>}
                    </p>
                  ) : (
                    <p className="text-lg font-semibold text-rose-600">{exam === 'VSTEP' ? 'Chưa đạt bậc 3' : 'Dưới A1'}</p>
                  )}
                </div>
              </div>

              {/* Thang A1 → C2 */}
              <ol className="mt-5 grid grid-cols-6 gap-1" aria-label="Thang trình độ CEFR">
                {TABLE.map((r, i) => (
                  <li key={r.cefr} className="text-center">
                    <span className={cn('block h-2 rounded-full', i <= idx ? LADDER_TONE[i] : 'bg-slate-200', target?.cefr === r.cefr && i > idx && 'ring-2 ring-amber-400 ring-offset-1')} />
                    <span className={cn('mt-1 block text-[11px] font-semibold', i === idx ? 'text-slate-900' : target?.cefr === r.cefr ? 'text-amber-700' : 'text-slate-400')}>{r.cefr}</span>
                  </li>
                ))}
              </ol>

              {exam === 'VSTEP' && !row && <p className="mt-3 text-[13px] text-slate-600">VSTEP chỉ cấp chứng chỉ từ bậc 3 (4,0 điểm). Điểm dưới 4,0 tương đương khoảng A1–A2.</p>}
              {exam === 'VSTEP' && next && row && <p className="mt-3 text-[13px] text-slate-600">Bậc kế tiếp ({next.level}) từ {fmt('VSTEP', next.min)} điểm.</p>}

              {row && (
                <>
                  <dl className="mt-5 grid grid-cols-2 overflow-hidden rounded-xl border border-slate-200 bg-white sm:grid-cols-4">
                    {(
                      [
                        ['TOEIC', row.toeic],
                        ['VSTEP', row.vstep],
                        ['IELTS', row.ielts],
                        ['TOEFL iBT', row.toefl],
                      ] as const
                    ).map(([l, v], i) => (
                      <div key={l} className={cn('p-3.5', i % 2 === 1 && 'border-l border-slate-200', i >= 2 && 'border-t border-slate-200 sm:border-t-0', i === 2 && 'sm:border-l', l === exam && 'bg-indigo-500/[0.05]')}>
                        <dt className="text-[12px] text-slate-500">{l === exam ? `${l} · bạn` : `${l} tương đương`}</dt>
                        <dd className="mt-1 font-semibold leading-snug tabular-nums text-slate-900">{v}</dd>
                      </div>
                    ))}
                  </dl>
                  <p className="mt-3 text-[14px] text-slate-600">{row.description}</p>
                </>
              )}
            </div>

            {/* Mục tiêu */}
            {target && (
              <div className={cn('flex flex-wrap items-center gap-3 border-t px-5 py-4 md:px-6', reached ? 'border-emerald-500/30 bg-emerald-500/[0.06]' : 'border-amber-500/30 bg-amber-500/[0.06]')}>
                <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg', reached ? 'bg-emerald-500/15 text-emerald-700' : 'bg-amber-500/15 text-amber-700')}>{reached ? <Check className="h-5 w-5" /> : <Target className="h-5 w-5" />}</span>
                <p className="min-w-0 flex-1 text-[14px] text-slate-700">
                  <b className="text-slate-900">Mục tiêu {target.cefr}</b>
                  {targetMin === null ? (
                    <> — {exam} không có mốc điểm cho trình độ này{exam === 'VSTEP' ? ' (VSTEP 3–5 chỉ cấp bậc 3–5)' : ''}.</>
                  ) : reached ? (
                    <> — bạn đã đạt (từ {fmt(exam, targetMin)} điểm).</>
                  ) : (
                    <>
                      {' '}
                      — cần từ <b>{fmt(exam, targetMin)}</b> điểm, còn thiếu <b>{fmt(exam, gap!.points)}</b>: {gap!.text}.
                    </>
                  )}
                </p>
                <a href="#bang-quy-doi" className="text-[13px] font-semibold text-indigo-700 hover:underline">
                  Đổi mục tiêu
                </a>
              </div>
            )}
          </div>

          {/* ---------- Cách tính + lưu ý ---------- */}
          <aside className="space-y-6 text-[15px] leading-relaxed text-slate-600">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
                <Info className="h-4 w-4 text-indigo-600" /> Cách tính điểm {exam}
              </h2>
              <ul className="mt-3 space-y-2.5">
                {HOW[exam].map((t) => (
                  <li key={t} className="flex gap-2.5">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
                    {t}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">Lưu ý khi dùng bảng quy đổi</h2>
              <ol className="mt-3 space-y-2.5">
                {NOTES.map((n, i) => (
                  <li key={n} className="flex gap-3">
                    <span className="tabular-nums text-slate-400">{i + 1}.</span>
                    {n}
                  </li>
                ))}
              </ol>
            </div>
            <Link to={exam === 'TOEIC' ? '/mock-tests?exam=TOEIC' : exam === 'VSTEP' ? '/mock-tests?exam=VSTEP' : '/try'} className="group flex items-center gap-3 rounded-2xl border border-indigo-500/30 bg-indigo-500/[0.05] p-4 hover:border-indigo-500/60">
              <Flag className="h-5 w-5 shrink-0 text-indigo-600" />
              <span className="min-w-0 flex-1 text-[14px] text-slate-700">
                <b className="block text-slate-900">{exam === 'IELTS' ? 'Chưa biết điểm hiện tại?' : `Làm một đề ${exam} thật`}</b>
                {exam === 'IELTS' ? 'Làm bài xếp lớp 15 phút để có điểm ước lượng.' : 'Chấm tự động, quy đổi bằng chính bảng này, phân tích theo từng dạng câu.'}
              </span>
              <ArrowRight className="h-4 w-4 text-indigo-600 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </aside>
        </div>
      </Section>

      {/* ---------- Bảng quy đổi = chọn mục tiêu ---------- */}
      <Section muted id="bang-quy-doi">
        <SectionHead title="Bảng quy đổi trình độ" desc="Dòng tô nền là trình độ theo điểm bạn vừa tính. Bấm một dòng để đặt làm mục tiêu — khung phía trên cho biết bạn còn thiếu bao nhiêu điểm." />
        <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className="text-[13px] font-medium text-slate-700">Cột TOEIC theo</span>
              <div role="radiogroup" aria-label="Chuẩn quy đổi TOEIC" className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5">
                {STANDARDS.map((x) => (
                  <button key={x.v} type="button" role="radio" aria-checked={standard === x.v} title={x.desc} onClick={() => setStandard(x.v)} className={cn('rounded-md px-3 py-1.5 text-[13px] font-semibold transition-colors', standard === x.v ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900')}>
                    {x.label}
                  </button>
                ))}
              </div>
          <span className="text-[12px] text-slate-500">{STANDARDS.find((x) => x.v === standard)!.desc}</span>
        </div>
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="text-left text-[13px] text-slate-500">
              <tr className="border-b border-slate-200">
                {['CEFR', 'VSTEP (KNLNN Việt Nam)', 'TOEIC (L+R)', 'IELTS', 'TOEFL iBT', 'Mô tả', ''].map((h, i) => (
                  <th key={i} className={cn('px-4 py-3 font-medium first:pl-5', ['VSTEP (KNLNN Việt Nam)', 'TOEIC (L+R)', 'IELTS'].includes(h) && h.startsWith(exam) && 'text-indigo-700')}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {TABLE.map((r) => {
                const mine = row?.cefr === r.cefr;
                const isTarget = target?.cefr === r.cefr && !mine;
                return (
                  <tr
                    key={r.cefr}
                    onClick={() => {
                      setTargetCefr(r.cefr);
                      document.getElementById('may-tinh')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                    className={cn('cursor-pointer transition-colors', mine ? 'bg-indigo-500/10' : isTarget ? 'bg-amber-500/10' : 'hover:bg-slate-500/[0.04]')}
                    title="Bấm để đặt làm mục tiêu"
                  >
                    <td className="px-5 py-3 font-semibold text-slate-900">{r.cefr}</td>
                    <td className={cn('px-4 py-3 text-slate-800', exam === 'VSTEP' && 'font-semibold')}>{r.vstep}</td>
                    <td className={cn('px-4 py-3 tabular-nums text-slate-800', exam === 'TOEIC' && 'font-semibold')}>{r.toeic}</td>
                    <td className={cn('px-4 py-3 tabular-nums text-slate-700', exam === 'IELTS' && 'font-semibold text-slate-900')}>{r.ielts}</td>
                    <td className="px-4 py-3 tabular-nums text-slate-700">{r.toefl}</td>
                    <td className="px-4 py-3 text-slate-500">{r.description}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right text-[12px] font-semibold">
                      {mine ? <span className="text-indigo-700">Trình độ của bạn</span> : isTarget ? <span className="text-amber-700">Mục tiêu</span> : <span className="text-slate-400">Đặt mục tiêu</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="mt-12">
          <CtaStrip title="Biết mục tiêu rồi, còn lộ trình?" text="Bài xếp lớp khoảng 15 phút cho điểm ước lượng và lộ trình học tới đúng mục tiêu bạn vừa chọn." action={{ label: 'Làm bài xếp lớp', to: '/try' }} />
        </div>
      </Section>
    </div>
  );
};
