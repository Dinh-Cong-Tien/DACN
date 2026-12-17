import React, { useMemo } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import { useDocumentTitle } from '@/shared/hooks';
import { adminApi, useAdminDictation, useAdminFaqs, useAdminGrammar, useAdminInvalidate, useAdminQuestions, useAdminResources, useAdminRubrics, useAdminVocabTopics, useAdminWords, type AdminDictation, type AdminFaq, type AdminGrammar, type AdminResource, type AdminRubric, type AdminVocabTopic, type AdminWord } from '@/shared/api/admin';
import type { QuestionRow } from '@/shared/api/head';
import { partLabel } from '@/shared/constants/staff';
import { Column, FuzzyHint } from '@/shared/components/ui';
import { CrudEditor, type CrudField, type CrudFilter } from '@/engines';
import { cn, formatNumber } from '@/shared/utils';
import { TBtn, TPageHead } from '@/roles/teacher/components/TeacherKit';
import { ICON_OPTIONS, NamedIcon } from '@/shared/components/ui/named-icon';

type Kind = 'grammar' | 'vocab' | 'words' | 'dictation' | 'writing' | 'speaking' | 'rubrics' | 'resources' | 'faq';


/** Cấu hình một loại nội dung cho CRUD Editor engine */
interface LearnConfig<T extends { id: string }> {
  title: string;
  sub: string;
  entityName: string;
  createLabel: string;
  idPrefix: string;
  rows: T[];
  columns: Column<T>[];
  fields: CrudField<T>[];
  searchKeys: (keyof T & string)[];
  filters?: CrudFilter<T>[];
  defaultValues?: Partial<T>;
  /** Đường dẫn trang học viên tương ứng ("Xem như học viên"); bỏ trống khi học viên không có trang riêng */
  preview?: (row: T) => string;
  loading: boolean;
  create: (v: Partial<T>) => Promise<T>;
  update: (row: T, v: Partial<T>) => Promise<T>;
  remove: (row: T) => Promise<unknown>;
}

const define = <T extends { id: string }>(c: LearnConfig<T>) => c as unknown as LearnConfig<{ id: string }>;

const opts = (xs: string[]) => [...new Set(xs)].map((x) => ({ value: x, label: x }));
const muted = (s: React.ReactNode) => <span className="whitespace-nowrap text-[13px] text-slate-600">{s}</span>;
const num = (n: number) => <span className="tabular-nums">{formatNumber(n)}</span>;


type Data = {
  grammar: AdminGrammar[];
  topics: AdminVocabTopic[];
  words: AdminWord[];
  writing: QuestionRow[];
  speaking: QuestionRow[];
  resources: AdminResource[];
  faqs: AdminFaq[];
  dictation: AdminDictation[];
  rubrics: AdminRubric[];
  loading: Record<Kind, boolean>;
};

const WRITING_PARTS = [
  { value: 'VSTEP_W1', label: 'VSTEP Task 1 — Letter / Email' },
  { value: 'VSTEP_W2', label: 'VSTEP Task 2 — Essay' },
];
const SPEAKING_PARTS = [
  { value: 'VSTEP_S1', label: 'VSTEP Part 1 — Social Interaction' },
  { value: 'VSTEP_S2', label: 'VSTEP Part 2 — Solution Discussion' },
  { value: 'VSTEP_S3', label: 'VSTEP Part 3 — Topic Development' },
];
/** Dạng đề: TOEIC Viết/Nói lấy từ task_config (label / title, đề gốc + số câu); VSTEP theo part */
const taskLabel = (q: QuestionRow) => {
  const c = (q.taskConfig ?? {}) as { label?: string; title?: string; test?: string; questionNo?: number };
  if (q.examType === 'TOEIC' && (c.label || c.title)) {
    const src = c.test ? `${c.test.replace(/^TOEIC (Speaking|Writing)\s*/i, '')}${c.questionNo ? ` · Câu ${c.questionNo}` : ''}` : '';
    return `TOEIC · ${c.label ?? c.title}${src ? ` (${src})` : ''}`;
  }
  return `${q.examType} · ${partLabel(q.part)}`;
};

/** Sắp theo số tự nhiên: Đề 2 trước Đề 10, TEST 01 trước TEST 07 */
const byTask = (a: QuestionRow, b: QuestionRow) => taskLabel(a).localeCompare(taskLabel(b), 'vi', { numeric: true });

function buildConfig(d: Data): Record<Kind, LearnConfig<{ id: string }>> {
  const topicName = (id?: string) => d.topics.find((t) => t.id === id)?.name ?? '';
  const grammarCats = opts(d.grammar.map((g) => g.category));
  const STATUS_OPTS = [
    { value: 'PUBLISHED', label: 'Đang dùng' },
    { value: 'DRAFT', label: 'Bản nháp (ẩn với học viên)' },
  ];
  const statusText = (s: string) => (s === 'PUBLISHED' ? 'Đang dùng' : s === 'DRAFT' ? 'Bản nháp' : 'Đã ẩn');
  return {
    dictation: define<AdminDictation>({
      title: 'Bài chép chính tả',
      sub: 'Bài nghe học viên chép từng câu ở mục Chép chính tả; giáo viên giao cho lớp và hệ thống chấm theo % chép đúng.',
      entityName: 'bài chép chính tả',
      createLabel: 'Thêm bài',
      idPrefix: 'dc',
      rows: [...d.dictation].sort((a, b) => a.title.localeCompare(b.title, 'vi', { numeric: true })),
      loading: d.loading.dictation,
      searchKeys: ['title', 'segmentsText'],
      filters: [
        { key: 'level', label: 'Cấp độ', options: opts(d.dictation.map((x) => x.level ?? '').filter(Boolean)) },
        { key: 'status', label: 'Trạng thái', options: STATUS_OPTS },
      ],
      defaultValues: { status: 'PUBLISHED', examType: 'TOEIC', isFree: true, segmentsText: '' },
      columns: [
        { key: 'title', header: 'Bài nghe', render: (r) => (
          <div className="min-w-[260px]">
            <p className="font-semibold text-slate-900">{r.title}</p>
            <p className="line-clamp-1 text-[12px] text-slate-500">{r.segmentsText.split('\n')[0]}</p>
          </div>
        ) },
        { key: 'level', header: 'Cấp độ', render: (r) => muted(`${r.examType ?? 'Chung'} · ${r.level ?? '—'}`) },
        { key: 'sentences', header: 'Số câu', align: 'right', render: (r) => num(r.sentences) },
        { key: 'assigned', header: 'Đã giao', align: 'right', render: (r) => num(r.assigned) },
        { key: 'attempts', header: 'Lượt làm', align: 'right', render: (r) => num(r.attempts) },
        { key: 'status', header: 'Trạng thái', render: (r) => muted(statusText(r.status)) },
      ],
      fields: [
        { key: 'title', label: 'Tên bài', required: true, colSpan: 2 },
        { key: 'examType', label: 'Kỳ thi', type: 'select', options: opts(['TOEIC', 'VSTEP']) },
        { key: 'level', label: 'Cấp độ', type: 'select', options: opts(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']) },
        { key: 'status', label: 'Trạng thái', type: 'select', options: STATUS_OPTS },
        { key: 'isFree', label: 'Miễn phí', type: 'toggle' },
        { key: 'audioUrl', label: 'Đường dẫn audio', placeholder: 'https://…', hint: 'Bỏ trống: học viên nghe bằng giọng đọc tự động', colSpan: 2 },
        { key: 'segmentsText', label: 'Nội dung (mỗi dòng một câu)', type: 'textarea', required: true, hint: 'Học viên nghe và chép lần lượt từng câu theo thứ tự này', colSpan: 2 },
      ],
      preview: (r) => `/app/dictation?passage=${r.id}`,
      create: (v) => adminApi.createDictation({ title: v.title, examType: v.examType || null, level: v.level || null, status: v.status || 'PUBLISHED', isFree: !!v.isFree, audioUrl: v.audioUrl || null, segmentsText: v.segmentsText ?? '' }),
      update: (r, v) => adminApi.updateDictation(r.id, { title: v.title, examType: v.examType || null, level: v.level || null, status: v.status || r.status, isFree: !!v.isFree, audioUrl: v.audioUrl || null, segmentsText: v.segmentsText ?? r.segmentsText }),
      remove: (r) => adminApi.deleteDictation(r.id),
    }),
    rubrics: define<AdminRubric>({
      title: 'Tiêu chí chấm',
      sub: 'Rubric giáo viên dùng khi chấm bài Viết, Nói và trưởng bộ môn dùng khi kiểm định điểm. Điểm bài = trung bình có trọng số các tiêu chí.',
      entityName: 'bộ tiêu chí',
      createLabel: 'Thêm bộ tiêu chí',
      idPrefix: 'rb',
      rows: d.rubrics,
      loading: d.loading.rubrics,
      searchKeys: ['code', 'name', 'criteriaText'],
      filters: [
        { key: 'examType', label: 'Kỳ thi', options: opts(['TOEIC', 'VSTEP']) },
        { key: 'skill', label: 'Kỹ năng', options: [{ value: 'WRITING', label: 'Viết' }, { value: 'SPEAKING', label: 'Nói' }] },
      ],
      defaultValues: { examType: 'VSTEP', skill: 'WRITING', scaleMax: 10, criteriaText: 'task | Task Fulfilment | 1 | Trả lời đủ các ý của đề\ncoherence | Coherence & Cohesion | 1 | Bố cục rõ, từ nối hợp lý' },
      columns: [
        { key: 'name', header: 'Bộ tiêu chí', render: (r) => (
          <div className="min-w-[260px]">
            <p className="font-semibold text-slate-900">{r.name}</p>
            <p className="font-mono text-[11px] text-slate-500">{r.code}</p>
          </div>
        ) },
        { key: 'skill', header: 'Kỹ năng', render: (r) => muted(`${r.examType} · ${r.skill === 'WRITING' ? 'Viết' : 'Nói'}`) },
        { key: 'criteriaCount', header: 'Tiêu chí', align: 'right', render: (r) => num(r.criteriaCount) },
        { key: 'scaleMax', header: 'Thang', align: 'right', render: (r) => num(r.scaleMax) },
        { key: 'gradings', header: 'Lượt chấm', align: 'right', render: (r) => num(r.gradings) },
      ],
      fields: [
        { key: 'name', label: 'Tên bộ tiêu chí', required: true, colSpan: 2 },
        { key: 'code', label: 'Mã', required: true, placeholder: 'VSTEP_WRITING_T1', hint: 'Chữ in hoa, số, gạch dưới' },
        { key: 'scaleMax', label: 'Thang điểm', type: 'number', hint: 'Không đổi khi đã có lượt chấm' },
        { key: 'examType', label: 'Kỳ thi', type: 'select', required: true, options: opts(['TOEIC', 'VSTEP']) },
        { key: 'skill', label: 'Kỹ năng', type: 'select', required: true, options: [{ value: 'WRITING', label: 'Viết' }, { value: 'SPEAKING', label: 'Nói' }] },
        { key: 'criteriaText', label: 'Tiêu chí (mỗi dòng: khoá | tên | trọng số | mô tả)', type: 'textarea', required: true, hint: 'Khi đã có lượt chấm chỉ sửa tên, trọng số, mô tả; giữ nguyên các khoá', colSpan: 2 },
      ],
      create: (v) => adminApi.createRubric({ code: v.code, name: v.name, examType: v.examType, skill: v.skill, scaleMax: v.scaleMax ? Number(v.scaleMax) : 10, criteriaText: v.criteriaText ?? '' }),
      update: (r, v) => adminApi.updateRubric(r.id, { code: v.code, name: v.name, examType: v.examType, skill: v.skill, scaleMax: v.scaleMax ? Number(v.scaleMax) : r.scaleMax, criteriaText: v.criteriaText ?? r.criteriaText }),
      remove: (r) => adminApi.deleteRubric(r.id),
    }),
    grammar: define<AdminGrammar>({
      title: 'Chủ điểm ngữ pháp',
      sub: 'Các chủ điểm học viên học ở mục Ngữ pháp: lý thuyết, ví dụ và bài tập chấm tự động.',
      entityName: 'chủ điểm',
      createLabel: 'Thêm chủ điểm',
      idPrefix: 'g',
      rows: d.grammar,
      loading: d.loading.grammar,
      searchKeys: ['title', 'slug', 'category'],
      filters: [{ key: 'category', label: 'Nhóm', options: grammarCats }],
      defaultValues: { category: d.grammar[0]?.category ?? 'Thì', summary: '' },
      columns: [
        { key: 'title', header: 'Chủ điểm', render: (r) => (
          <div className="min-w-[240px]">
            <p className="font-semibold text-slate-900">{r.title}</p>
            <p className="font-mono text-[11px] text-slate-500">/{r.slug}</p>
          </div>
        ) },
        { key: 'category', header: 'Nhóm', render: (r) => muted(r.category) },
        { key: 'level', header: 'Cấp độ', render: (r) => muted(r.level || '—') },
        { key: 'rules', header: 'Quy tắc', align: 'right', render: (r) => num(r.rules.length) },
        { key: 'questionsCount', header: 'Câu hỏi', align: 'right', render: (r) => num(r.questionsCount) },
      ],
      fields: [
        { key: 'title', label: 'Tên chủ điểm', required: true, colSpan: 2 },
        { key: 'slug', label: 'Đường dẫn (slug)', placeholder: 'thi-hien-tai-don', hint: 'Tự sinh nếu bỏ trống' },
        { key: 'category', label: 'Nhóm', required: true, placeholder: 'Thì, Mệnh đề…' },
        { key: 'level', label: 'Cấp độ', type: 'select', options: opts(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']) },
        { key: 'summary', label: 'Tóm tắt', type: 'textarea', colSpan: 2 },
      ],
      preview: (r) => `/app/grammar/${r.slug}`,
      create: (v) => adminApi.createGrammar({ title: v.title, slug: v.slug || undefined, category: v.category, level: v.level || undefined, summary: v.summary ?? '' }),
      update: (r, v) => adminApi.updateGrammar(r.id, { title: v.title, slug: v.slug || undefined, category: v.category, level: v.level || undefined, summary: v.summary ?? '' }),
      remove: (r) => adminApi.deleteGrammar(r.id),
    }),
    vocab: define<AdminVocabTopic>({
      title: 'Bộ từ vựng',
      sub: 'Các bộ flashcard theo chủ đề, học viên ôn theo lịch lặp lại ngắt quãng.',
      entityName: 'bộ từ vựng',
      createLabel: 'Thêm bộ từ',
      idPrefix: 'vt',
      rows: d.topics,
      loading: d.loading.vocab,
      searchKeys: ['name'],
      defaultValues: { icon: 'BookOpen' },
      columns: [
        { key: 'name', header: 'Bộ từ vựng', render: (r) => (
          <span className="flex items-center gap-3 font-semibold text-slate-900">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700"><NamedIcon name={r.icon} className="h-[18px] w-[18px]" /></span>
            {r.name}
          </span>
        ) },
        { key: 'examType', header: 'Kỳ thi', render: (r) => muted(r.examType ?? 'Chung') },
        { key: 'total', header: 'Số từ', align: 'right', render: (r) => num(r.total) },
      ],
      fields: [
        { key: 'name', label: 'Tên bộ từ', required: true },
        { key: 'icon', label: 'Biểu tượng', type: 'select', options: ICON_OPTIONS },
      ],
      preview: (r) => `/app/vocabulary/flashcards/${r.slug ?? r.id}`,
      create: (v) => adminApi.createVocabTopic({ name: v.name, icon: v.icon || undefined }),
      update: (r, v) => adminApi.updateVocabTopic(r.id, { name: v.name, icon: v.icon || undefined }),
      remove: (r) => adminApi.deleteVocabTopic(r.id),
    }),
    words: define<AdminWord>({
      title: 'Từ vựng',
      sub: 'Từng thẻ từ: phiên âm, từ loại, nghĩa và câu ví dụ hiển thị trên flashcard. Bảng hiển thị tối đa 500 từ đầu tiên.',
      entityName: 'từ',
      createLabel: 'Thêm từ',
      idPrefix: 'w',
      rows: d.words,
      loading: d.loading.words,
      searchKeys: ['word', 'meaningVi', 'topic'],
      filters: [{ key: 'topic', label: 'Bộ từ', options: opts(d.topics.map((t) => t.name)) }],
      defaultValues: { pos: 'n', topicId: d.topics[0]?.id },
      columns: [
        { key: 'word', header: 'Từ', render: (r) => (
          <div>
            <p className="font-semibold text-slate-900">{r.word}</p>
            <p className="font-mono text-[11px] text-slate-500">{r.ipa}</p>
          </div>
        ) },
        { key: 'pos', header: 'Từ loại', render: (r) => muted(r.pos) },
        { key: 'meaningVi', header: 'Nghĩa', render: (r) => <span className="text-[13px] text-slate-700">{r.meaningVi}</span> },
        { key: 'example', header: 'Ví dụ', render: (r) => <span className="line-clamp-1 min-w-[220px] text-[13px] italic text-slate-500">{r.example}</span> },
        { key: 'topic', header: 'Bộ từ', render: (r) => muted(r.topic || '—') },
      ],
      fields: [
        { key: 'word', label: 'Từ', required: true },
        { key: 'ipa', label: 'Phiên âm', placeholder: '/ˈwɜːd/' },
        { key: 'pos', label: 'Từ loại', type: 'select', required: true, options: opts(['n', 'v', 'adj', 'adv', 'phr', 'prep', 'conj']) },
        { key: 'topicId', label: 'Bộ từ', type: 'select', options: d.topics.map((t) => ({ value: t.id, label: t.name })) },
        { key: 'meaningVi', label: 'Nghĩa tiếng Việt', required: true, colSpan: 2 },
        { key: 'example', label: 'Câu ví dụ', type: 'textarea', colSpan: 2 },
      ],
      preview: (r) => `/app/vocabulary/flashcards/${d.topics.find((t) => t.id === r.topicId)?.slug ?? ''}`,
      create: (v) => adminApi.createWord({ word: v.word, ipa: v.ipa || undefined, pos: v.pos, topicId: v.topicId || undefined, meaningVi: v.meaningVi, example: v.example || undefined }).then((w) => ({ ...w, topic: w.topic || topicName(w.topicId) })),
      update: (r, v) => adminApi.updateWord(r.id, { word: v.word, ipa: v.ipa || undefined, pos: v.pos, topicId: v.topicId || null, meaningVi: v.meaningVi, example: v.example ?? null }),
      remove: (r) => adminApi.deleteWord(r.id),
    }),
    writing: define<QuestionRow>({
      title: 'Đề Luyện Viết',
      sub: 'Đề Writing học viên làm ở mục Luyện Viết; bài nộp về bàn chấm của giáo viên theo tiêu chí.',
      entityName: 'đề viết',
      createLabel: 'Thêm đề viết',
      idPrefix: 'w',
      rows: [...d.writing].sort(byTask),
      loading: d.loading.writing,
      searchKeys: ['stem', 'part'],
      filters: [{ key: 'examType', label: 'Kỳ thi', options: opts(['TOEIC', 'VSTEP']) }],
      defaultValues: { examType: 'VSTEP', part: 'VSTEP_W2', skill: 'WRITING', type: 'ESSAY' },
      columns: [
        { key: 'part', header: 'Dạng đề', render: (r) => <span className="whitespace-nowrap font-semibold text-slate-900">{taskLabel(r)}</span> },
        { key: 'stem', header: 'Đề bài', render: (r) => <span className="line-clamp-2 min-w-[300px] text-[13px] text-slate-600">{r.stem}</span> },
      ],
      fields: [
        { key: 'part', label: 'Dạng đề', type: 'select', required: true, options: WRITING_PARTS, colSpan: 2 },
        { key: 'stem', label: 'Đề bài', type: 'textarea', required: true, colSpan: 2 },
      ],
      preview: (r) => `/app/writing?task=${r.id}`,
      create: (v) => adminApi.createQuestion({ examType: 'VSTEP', part: v.part, skill: 'WRITING', type: 'ESSAY', stem: v.stem }),
      update: (r, v) => adminApi.updateQuestion(r.id, { part: v.part, stem: v.stem }),
      remove: (r) => adminApi.deleteQuestion(r.id),
    }),
    speaking: define<QuestionRow>({
      title: 'Đề Luyện Nói',
      sub: 'Đề Speaking học viên ghi âm ở mục Luyện Nói; giáo viên chấm theo tiêu chí.',
      entityName: 'đề nói',
      createLabel: 'Thêm đề nói',
      idPrefix: 's',
      rows: [...d.speaking].sort(byTask),
      loading: d.loading.speaking,
      searchKeys: ['stem', 'part'],
      filters: [{ key: 'examType', label: 'Kỳ thi', options: opts(['TOEIC', 'VSTEP']) }],
      defaultValues: { examType: 'VSTEP', part: 'VSTEP_S1', skill: 'SPEAKING', type: 'SPEAKING_RESPONSE' },
      columns: [
        { key: 'part', header: 'Phần thi', render: (r) => <span className="whitespace-nowrap font-semibold text-slate-900">{taskLabel(r)}</span> },
        { key: 'stem', header: 'Đề bài', render: (r) => <span className="line-clamp-2 min-w-[300px] text-[13px] text-slate-600">{r.stem}</span> },
        { key: 'audioUrl', header: 'Audio', align: 'center', render: (r) => muted(r.audioUrl ? 'Có' : '—') },
      ],
      fields: [
        { key: 'part', label: 'Phần thi', type: 'select', required: true, options: SPEAKING_PARTS, colSpan: 2 },
        { key: 'stem', label: 'Đề bài', type: 'textarea', required: true, colSpan: 2 },
      ],
      preview: (r) => `/app/speaking?part=${r.id}`,
      create: (v) => adminApi.createQuestion({ examType: 'VSTEP', part: v.part, skill: 'SPEAKING', type: 'SPEAKING_RESPONSE', stem: v.stem }),
      update: (r, v) => adminApi.updateQuestion(r.id, { part: v.part, stem: v.stem }),
      remove: (r) => adminApi.deleteQuestion(r.id),
    }),
    resources: define<AdminResource>({
      title: 'Tài liệu mở',
      sub: 'Tài liệu tải về ở trang Kho tài liệu của website.',
      entityName: 'tài liệu',
      createLabel: 'Thêm tài liệu',
      idPrefix: 'r',
      rows: d.resources,
      loading: d.loading.resources,
      searchKeys: ['title', 'category'],
      filters: [
        { key: 'type', label: 'Định dạng', options: opts(['PDF', 'DOCX', 'AUDIO', 'VIDEO', 'LINK']) },
        { key: 'category', label: 'Nhóm', options: opts(d.resources.map((r) => r.category).filter(Boolean)) },
      ],
      defaultValues: { type: 'PDF', category: 'TOEIC', pages: 0, description: '' },
      columns: [
        { key: 'title', header: 'Tài liệu', render: (r) => (
          <div className="min-w-[260px]">
            <p className="font-semibold text-slate-900">{r.title}</p>
            <p className="line-clamp-1 text-[12px] text-slate-500">{r.description}</p>
          </div>
        ) },
        { key: 'type', header: 'Định dạng', render: (r) => <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-600">{r.type}</span> },
        { key: 'category', header: 'Nhóm', render: (r) => muted(r.category || '—') },
        { key: 'size', header: 'Dung lượng', align: 'right', render: (r) => muted(r.size || '—') },
        { key: 'downloads', header: 'Lượt tải', align: 'right', render: (r) => num(r.downloads) },
      ],
      fields: [
        { key: 'title', label: 'Tên tài liệu', required: true, colSpan: 2 },
        { key: 'type', label: 'Định dạng', type: 'select', options: opts(['PDF', 'DOCX', 'AUDIO', 'VIDEO', 'LINK']) },
        { key: 'category', label: 'Nhóm', placeholder: 'TOEIC, VSTEP…' },
        { key: 'fileUrl', label: 'Đường dẫn tệp / liên kết', colSpan: 2, placeholder: 'https://…' },
        { key: 'pages', label: 'Số trang', type: 'number' },
        { key: 'isVip', label: 'Chỉ dành cho VIP', type: 'toggle' },
        { key: 'description', label: 'Mô tả', type: 'textarea', colSpan: 2 },
      ],
      preview: () => '/resources',
      create: (v) => adminApi.createResource({ title: v.title, type: v.type, category: v.category || undefined, fileUrl: v.fileUrl || undefined, pages: v.pages ? Number(v.pages) : undefined, isVip: !!v.isVip, description: v.description || undefined }),
      update: (r, v) => adminApi.updateResource(r.id, { title: v.title, type: v.type, category: v.category || null, fileUrl: v.fileUrl || null, pages: v.pages ? Number(v.pages) : null, isVip: !!v.isVip, description: v.description ?? null }),
      remove: (r) => adminApi.deleteResource(r.id),
    }),
    faq: define<AdminFaq>({
      title: 'Câu hỏi thường gặp',
      sub: 'Nội dung trang FAQ và gợi ý trả lời nhanh trong khung chat hỗ trợ.',
      entityName: 'câu hỏi',
      createLabel: 'Thêm câu hỏi',
      idPrefix: 'f',
      rows: d.faqs,
      loading: d.loading.faq,
      searchKeys: ['question', 'answer'],
      filters: [{ key: 'category', label: 'Nhóm', options: opts(d.faqs.map((f) => f.category)) }],
      defaultValues: { category: d.faqs[0]?.category ?? 'Chung', showInFaq: true },
      columns: [
        { key: 'question', header: 'Câu hỏi', render: (r) => (
          <div className="min-w-[300px]">
            <p className="font-semibold text-slate-900">{r.question}</p>
            <p className="line-clamp-1 text-[12px] text-slate-500">{r.answer}</p>
          </div>
        ) },
        { key: 'category', header: 'Nhóm', render: (r) => muted(r.category) },
        { key: 'showInChat', header: 'Chat', align: 'center', render: (r) => muted(r.showInChat ? 'Có' : '—') },
      ],
      fields: [
        { key: 'question', label: 'Câu hỏi', required: true, colSpan: 2 },
        { key: 'category', label: 'Nhóm', required: true },
        { key: 'showInChat', label: 'Dùng trả lời trong chat', type: 'toggle' },
        { key: 'answer', label: 'Trả lời', type: 'textarea', required: true, colSpan: 2 },
      ],
      preview: () => '/faq',
      create: (v) => adminApi.createFaq({ question: v.question, answer: v.answer, category: v.category, showInFaq: true, showInChat: !!v.showInChat }),
      update: (r, v) => adminApi.updateFaq(r.id, { question: v.question, answer: v.answer, category: v.category, showInChat: !!v.showInChat }),
      remove: (r) => adminApi.deleteFaq(r.id),
    }),
  };
}

const GROUPS: { label: string; tabs: Kind[] }[] = [
  { label: 'Luyện tập', tabs: ['grammar', 'vocab', 'words', 'dictation'] },
  { label: 'Tự luận', tabs: ['writing', 'speaking', 'rubrics'] },
  { label: 'Website', tabs: ['resources', 'faq'] },
];
const TAB_LABEL: Record<Kind, string> = { grammar: 'Ngữ pháp', vocab: 'Bộ từ vựng', words: 'Từ vựng', dictation: 'Chép chính tả', writing: 'Đề Viết', speaking: 'Đề Nói', rubrics: 'Tiêu chí chấm', resources: 'Tài liệu mở', faq: 'FAQ' };

/** Loại có quá nhiều dòng để tải hết: tìm kiếm + phân trang trên máy chủ (không cắt cụt ở 200/500 dòng) */
const SERVER_KINDS = ['words', 'writing', 'speaking'] as const;
type ServerKind = (typeof SERVER_KINDS)[number];
const PAGE = 200;

const ServerPager: React.FC<{ q: string; onQ: (q: string) => void; page: number; total: number; onPage: (p: number) => void; placeholder: string; fuzzy?: boolean }> = ({ q, onQ, page, total, onPage, placeholder, fuzzy }) => {
  const [text, setText] = React.useState(q);
  React.useEffect(() => {
    const id = setTimeout(() => text !== q && onQ(text), 350);
    return () => clearTimeout(id);
  }, [text]); // eslint-disable-line react-hooks/exhaustive-deps
  const last = Math.max(1, Math.ceil(total / PAGE));
  return (
    <div className="flex flex-wrap items-center gap-2">
      <input value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} aria-label={placeholder} className="h-9 w-56 rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:border-indigo-400" />
      <span className="whitespace-nowrap text-xs tabular-nums text-slate-500">
        {total ? `${(page - 1) * PAGE + 1}–${Math.min(page * PAGE, total)} / ${formatNumber(total)}` : '0 kết quả'}
      </span>
      <FuzzyHint show={fuzzy && !!q.trim()} query={q} />
      <TBtn variant="ghost" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        Trước
      </TBtn>
      <TBtn variant="ghost" disabled={page >= last} onClick={() => onPage(page + 1)}>
        Sau
      </TBtn>
    </div>
  );
};

/** Quản trị nội dung học tập học viên đang dùng: mỗi loại là một cấu hình của CRUD Editor engine */
export const AdminLearningPage: React.FC = () => {
  const { kind = 'grammar' } = useParams();
  const navigate = useNavigate();
  const refresh = useAdminInvalidate();
  const grammar = useAdminGrammar();
  const topics = useAdminVocabTopics();
  const [srv, setSrv] = React.useState<Record<ServerKind, { q: string; page: number }>>({ words: { q: '', page: 1 }, writing: { q: '', page: 1 }, speaking: { q: '', page: 1 } });
  const setServer = (k: ServerKind, v: Partial<{ q: string; page: number }>) => setSrv((s) => ({ ...s, [k]: { ...s[k], ...v } }));
  const words = useAdminWords({ pageSize: PAGE, page: srv.words.page, ...(srv.words.q ? { q: srv.words.q } : {}) });
  const writing = useAdminQuestions({ type: 'ESSAY', pageSize: PAGE, page: srv.writing.page, ...(srv.writing.q ? { q: srv.writing.q } : {}) });
  const speaking = useAdminQuestions({ type: 'SPEAKING_RESPONSE', pageSize: PAGE, page: srv.speaking.page, ...(srv.speaking.q ? { q: srv.speaking.q } : {}) });
  const resources = useAdminResources();
  const faqs = useAdminFaqs();
  const dictation = useAdminDictation();
  const rubrics = useAdminRubrics();
  const CONFIG = useMemo(
    () =>
      buildConfig({
        grammar: grammar.data ?? [],
        topics: topics.data ?? [],
        words: words.data?.items ?? [],
        writing: writing.data?.items ?? [],
        speaking: speaking.data?.items ?? [],
        resources: resources.data ?? [],
        faqs: faqs.data ?? [],
        dictation: dictation.data ?? [],
        rubrics: rubrics.data ?? [],
        loading: { dictation: dictation.isLoading, rubrics: rubrics.isLoading, grammar: grammar.isLoading, vocab: topics.isLoading, words: words.isLoading, writing: writing.isLoading, speaking: speaking.isLoading, resources: resources.isLoading, faq: faqs.isLoading },
      }),
    [dictation.data, rubrics.data, dictation.isLoading, rubrics.isLoading, grammar.data, topics.data, words.data, writing.data, speaking.data, resources.data, faqs.data, grammar.isLoading, topics.isLoading, words.isLoading, writing.isLoading, speaking.isLoading, resources.isLoading, faqs.isLoading]
  );
  const counts: Record<Kind, number> = { dictation: dictation.data?.length ?? 0, rubrics: rubrics.data?.length ?? 0, grammar: grammar.data?.length ?? 0, vocab: topics.data?.length ?? 0, words: words.data?.total ?? 0, writing: writing.data?.total ?? 0, speaking: speaking.data?.total ?? 0, resources: resources.data?.length ?? 0, faq: faqs.data?.length ?? 0 };
  const cfg = CONFIG[kind as Kind];
  useDocumentTitle(cfg?.title ?? 'Nội dung học tập');
  if (!cfg) return <Navigate to="/admin/learning/grammar" replace />;

  return (
    <div className="space-y-6">
      <TPageHead crumbs={[{ label: 'Nội dung' }, { label: cfg.title }]} title={cfg.title} sub={cfg.sub} />

      <div className="flex flex-wrap gap-3">
        {GROUPS.map((g) => (
          <div key={g.label} className="max-w-full rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-sm">
            <p className="px-2 pb-1 pt-0.5 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">{g.label}</p>
            <div className="flex flex-wrap gap-1" role="tablist">
              {g.tabs.map((t) => (
                <button key={t} type="button" role="tab" aria-selected={kind === t} onClick={() => navigate(`/admin/learning/${t}`)} className={cn('inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-sm font-semibold transition-colors', kind === t ? 'bg-indigo-600 text-white shadow-[0_6px_14px_-8px_rgba(79,70,229,0.8)]' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900')}>
                  {TAB_LABEL[t]}
                  <span className={cn('text-[11px] tabular-nums', kind === t ? 'text-white/80' : 'text-slate-400')}>{formatNumber(counts[t])}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      <CrudEditor<{ id: string }>
        key={kind}
        rows={cfg.rows}
        loading={cfg.loading}
        onCreate={async (v) => {
          const r = await cfg.create(v);
          void refresh();
          return r;
        }}
        onUpdate={async (row, v) => {
          const r = await cfg.update(row, v);
          void refresh();
          return r;
        }}
        onDelete={async (row) => {
          await cfg.remove(row);
          void refresh();
        }}
        columns={cfg.columns}
        fields={cfg.fields}
        searchKeys={(SERVER_KINDS as readonly string[]).includes(kind) ? [] : cfg.searchKeys}
        toolbarExtra={
          (SERVER_KINDS as readonly string[]).includes(kind) ? (
            <ServerPager
              q={srv[kind as ServerKind].q}
              onQ={(q) => setServer(kind as ServerKind, { q, page: 1 })}
              page={srv[kind as ServerKind].page}
              total={counts[kind as Kind]}
              onPage={(page) => setServer(kind as ServerKind, { page })}
              placeholder={kind === 'words' ? 'Tìm từ…' : 'Tìm trong đề…'}
              fuzzy={(kind === 'words' ? words : kind === 'writing' ? writing : speaking).data?.fuzzy}
            />
          ) : undefined
        }
        filters={cfg.filters}
        entityName={cfg.entityName}
        createLabel={cfg.createLabel}
        idPrefix={cfg.idPrefix}
        defaultValues={cfg.defaultValues}
        rowActions={cfg.preview ? (row) => [{ label: 'Xem như học viên', icon: <ExternalLink />, onClick: () => window.open(cfg.preview!(row), '_blank', 'noopener') }] : undefined}
      />
    </div>
  );
};
