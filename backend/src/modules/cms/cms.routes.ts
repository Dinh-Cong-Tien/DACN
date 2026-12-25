import { Router } from 'express';
import { settingBool, settingNum, settingText } from '../../lib/settings';
import { z } from 'zod';
import type { Faq, Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { optionalAuth } from '../../core/auth';
import { limits, rateLimit } from '../../middleware/rate-limit';
import { badRequest, handler, notFound, pageQuery, paged, parse } from '../../core/http';
import { vnYmd, ymd } from '../../core/dto';
import { gradientAt } from '../catalog/mappers';
import { streakOf } from '../learner/motivation';
import { aiReply, takeQuota } from './support-ai';
import { byOrder, fuzzyWhere } from '../../lib/fuzzy';

/**
 * /api/v1/cms — nội dung công khai của website: blog & bài giới thiệu kỳ thi, FAQ, bảng giá,
 * cảm nhận học viên, tài liệu mở, bảng quy đổi điểm, số liệu trang chủ, chat hỗ trợ.
 */
export const cmsRouter = Router();

const PUBLISHED = { status: 'PUBLISHED' as const, deletedAt: null };
const isUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

// ---------------- Blog ----------------
type Block = string | { type?: string; text?: string; items?: string[] };
/** content_blocks → string[] theo quy ước frontend: '## ' tiêu đề, '- ' gạch đầu dòng, còn lại đoạn văn */
const toContent = (blocks: Prisma.JsonValue): string[] =>
  (Array.isArray(blocks) ? (blocks as Block[]) : []).flatMap((b) => {
    if (typeof b === 'string') return [b];
    if (b.type === 'heading') return [`## ${b.text ?? ''}`];
    if (b.type === 'bullet') return [`- ${b.text ?? ''}`];
    if (b.type === 'list') return (b.items ?? []).map((i) => `- ${i}`);
    return [b.text ?? ''];
  });

type PostRow = Prisma.PostGetPayload<{ include: { author: { select: { fullName: true; avatarUrl: true } } } }>;
const toBlogPost = (p: PostRow, i: number, withContent = true) => ({
  id: p.id,
  slug: p.slug,
  title: p.title,
  excerpt: p.excerpt,
  category: p.category ?? 'Tin tức',
  categorySlug: p.categorySlug ?? 'tin-tuc',
  author: p.author?.fullName ?? 'OrbiLingo',
  authorAvatar: p.author?.avatarUrl ?? undefined,
  date: vnYmd(p.publishedAt ?? p.createdAt) as string,
  readMin: p.readMinutes,
  views: p.viewsCount,
  gradient: gradientAt(i),
  coverUrl: p.coverUrl ?? undefined,
  content: withContent ? toContent(p.contentBlocks) : [],
  tags: p.tags,
  kind: p.kind,
  examType: p.examType ?? undefined,
  seriesOrder: p.seriesOrder ?? undefined,
});
const postInclude = { author: { select: { fullName: true, avatarUrl: true } } } as const;

// GET /cms/posts?category=toeic&kind=BLOG&q=&page=1&pageSize=12 → { items: BlogPost[], total, page, pageSize }
cmsRouter.get(
  '/posts',
  handler(async (req) => {
    const q = parse(pageQuery.extend({ category: z.string().optional(), kind: z.enum(['BLOG', 'EXAM_GUIDE', 'NEWS']).optional(), tag: z.string().optional() }), req.query);
    const base: Prisma.PostWhereInput = {
      ...PUBLISHED,
      kind: q.kind,
      categorySlug: q.category,
      ...(q.tag ? { tags: { has: q.tag } } : {}),
    };
    // gõ sai / thiếu dấu → bài viết có tiêu đề / tóm tắt gần giống
    const s = await fuzzyWhere<Prisma.PostWhereInput>(q.q, { from: 'posts', id: 'id', cols: ['title', 'excerpt'], where: 'deleted_at IS NULL' }, { OR: [{ title: { contains: q.q, mode: 'insensitive' } }, { excerpt: { contains: q.q, mode: 'insensitive' } }] }, (w) => prisma.post.count({ where: { ...base, ...w } }));
    const where: Prisma.PostWhereInput = { ...base, ...s.where };
    const [rows, total] = await Promise.all([
      prisma.post.findMany({ where, include: postInclude, orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }], skip: (q.page - 1) * q.pageSize, take: q.pageSize }),
      prisma.post.count({ where }),
    ]);
    return { ...paged(byOrder(rows, s.order).map((p, i) => toBlogPost(p, i, false)), total, q), fuzzy: s.fuzzy };
  })
);

// GET /cms/posts/categories → [{ slug, name, count }]
cmsRouter.get(
  '/posts/categories',
  handler(async () => {
    const rows = await prisma.post.groupBy({ by: ['categorySlug', 'category'], where: PUBLISHED, _count: true, orderBy: { categorySlug: 'asc' } });
    return rows.filter((r) => r.categorySlug).map((r) => ({ slug: r.categorySlug as string, name: r.category ?? r.categorySlug, count: r._count }));
  })
);

// GET /cms/exam-guides/:examType → BlogPost[] (bộ bài Giới thiệu kỳ thi, theo series_order)
cmsRouter.get(
  '/exam-guides/:examType',
  handler(async (req) => {
    const examType = parse(z.enum(['TOEIC', 'VSTEP']), String(req.params.examType).toUpperCase());
    const rows = await prisma.post.findMany({ where: { ...PUBLISHED, kind: 'EXAM_GUIDE', examType }, include: postInclude, orderBy: { seriesOrder: 'asc' } });
    return rows.map((p, i) => toBlogPost(p, i));
  })
);

// GET /cms/posts/:slug → BlogPost (+ tăng lượt xem) kèm bài liên quan
cmsRouter.get(
  '/posts/:slug',
  handler(async (req) => {
    const slug = String(req.params.slug);
    const p = await prisma.post.findFirst({ where: { ...PUBLISHED, ...(isUuid(slug) ? { id: slug } : { slug }) }, include: postInclude });
    if (!p) throw notFound('Bài viết');
    await prisma.post.update({ where: { id: p.id }, data: { viewsCount: { increment: 1 } } });
    const related = await prisma.post.findMany({
      where: { ...PUBLISHED, id: { not: p.id }, categorySlug: p.categorySlug },
      include: postInclude,
      orderBy: p.kind === 'EXAM_GUIDE' ? { seriesOrder: 'asc' } : { publishedAt: 'desc' },
      take: p.kind === 'EXAM_GUIDE' ? 20 : 3,
    });
    return { ...toBlogPost({ ...p, viewsCount: p.viewsCount + 1 }, 0), related: related.map((r, i) => toBlogPost(r, i + 1, false)) };
  })
);

// ---------------- FAQ / Bảng giá / Cảm nhận / Tài liệu ----------------

// GET /cms/faqs?category= → FaqItem[]
cmsRouter.get(
  '/faqs',
  handler(async (req) => {
    const { category } = parse(z.object({ category: z.string().optional() }), req.query);
    const [rows, v] = await Promise.all([prisma.faq.findMany({ where: { showInFaq: true, category }, orderBy: [{ orderIndex: 'asc' }, { createdAt: 'asc' }] }), liveVars()]);
    return rows.map((f) => ({ id: f.id, question: f.question, answer: fill([f.answer], v).join('\n'), category: f.category }));
  })
);

const period = (days: number | null) => (days === null ? 'mãi mãi' : `/ ${days} ngày`);

// GET /cms/plans → PricingPlan[] (gói đang bán)
cmsRouter.get(
  '/plans',
  handler(async () => {
    const rows = await prisma.subscriptionPlan.findMany({ where: { isActive: true }, orderBy: [{ orderIndex: 'asc' }, { price: 'asc' }] });
    return rows.map((p) => ({
      id: p.id,
      code: p.code,
      name: p.name,
      price: Number(p.price),
      compareAtPrice: p.compareAtPrice === null ? undefined : Number(p.compareAtPrice),
      period: period(p.durationDays),
      durationDays: p.durationDays,
      examScope: p.examScope ?? undefined,
      description: p.description ?? '',
      features: (p.featuresDisplay as { text: string; included: boolean }[]) ?? [],
      entitlements: (p.entitlements as Record<string, { limit?: number | null; period?: string; exam?: string }>) ?? {},
      highlight: p.isHighlighted || undefined,
      badge: p.badge ?? undefined,
    }));
  })
);

/** dd/mm/yyyy như dữ liệu hiển thị ở frontend */
const dmy = (d: Date | null) => (d ? `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}` : '');

// GET /cms/testimonials?exam=TOEIC → Testimonial[]
cmsRouter.get(
  '/testimonials',
  handler(async (req) => {
    const { exam } = parse(z.object({ exam: z.enum(['TOEIC', 'VSTEP']).optional() }), req.query);
    const rows = await prisma.testimonial.findMany({ where: { isPublished: true, examType: exam }, orderBy: [{ examDate: 'desc' }, { createdAt: 'asc' }] });
    return rows.map((t) => ({
      id: t.id,
      name: t.name,
      role: t.roleText ?? '',
      avatar: t.avatarUrl ?? undefined,
      exam: t.examType,
      test: t.testName,
      before: t.scoreBefore,
      after: t.scoreAfter,
      weeks: t.weeks,
      examDate: dmy(t.examDate),
      venue: t.venue ?? '',
      certificateId: t.certificateMasked ?? undefined,
      target: `${t.examType} ${t.scoreAfter}`,
      score: `${t.scoreBefore} → ${t.scoreAfter}`,
      quote: t.quote,
    }));
  })
);

const sizeText = (b: bigint | null) => {
  if (b === null) return '';
  const n = Number(b);
  return n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
};

// GET /cms/resources?category= → ResourceDoc[] (tài nguyên công khai: materials.class_id NULL)
cmsRouter.get(
  '/resources',
  optionalAuth,
  handler(async (req) => {
    const { category } = parse(z.object({ category: z.string().optional() }), req.query);
    const rows = await prisma.material.findMany({ where: { classId: null, deletedAt: null, category }, orderBy: [{ downloadsCount: 'desc' }, { createdAt: 'asc' }] });
    return rows.map((m) => ({
      id: m.id,
      title: m.title,
      type: m.type === 'DOC' ? 'DOCX' : m.type,
      category: m.category ?? 'Khác',
      pages: m.pages ?? 0,
      downloads: m.downloadsCount,
      size: sizeText(m.sizeBytes),
      description: m.description ?? '',
      isVip: m.isVip,
      updatedAt: m.updatedAt.toISOString(),
      // Tài liệu VIP chỉ trả link khi đã đăng nhập
      fileUrl: m.isVip && !req.user ? undefined : (m.fileUrl ?? undefined),
    }));
  })
);

// POST /cms/resources/:id/download → tăng lượt tải, trả link
cmsRouter.post(
  '/resources/:id/download',
  optionalAuth,
  handler(async (req) => {
    const id = String(req.params.id);
    if (!isUuid(id)) throw notFound('Tài liệu');
    const m = await prisma.material.findFirst({ where: { id, classId: null, deletedAt: null } });
    if (!m) throw notFound('Tài liệu');
    if (m.isVip && !req.user) throw badRequest('Đăng nhập để tải tài liệu này', 'LOGIN_REQUIRED');
    const r = await prisma.material.update({ where: { id: m.id }, data: { downloadsCount: { increment: 1 } } });
    return { fileUrl: r.fileUrl, downloads: r.downloadsCount };
  })
);

// ---------------- Cấu hình công khai ----------------

// GET /cms/config → cấu hình công khai cho giao diện (tên hệ thống, đăng ký, bảo trì, kỳ thi mặc định, chu kỳ tự lưu bài thi)
cmsRouter.get(
  '/config',
  handler(async () => ({
    siteName: await settingText('site_name', 'OrbiLingo'),
    allowRegister: await settingBool('allow_register', true),
    maintenance: await settingBool('maintenance_mode', false),
    defaultExam: (await settingText('default_exam', 'TOEIC')) === 'VSTEP' ? 'VSTEP' : 'TOEIC',
    autosaveSeconds: await settingNum('exam.autosave_seconds', 15, 5, 300),
  }))
);

// GET /cms/score-table → ScoreRow[] (system_settings 'score.equivalences')
cmsRouter.get(
  '/score-table',
  handler(async () => {
    const s = await prisma.systemSetting.findUnique({ where: { key: 'score.equivalences' } });
    return (Array.isArray(s?.value) ? s.value : []) as unknown[];
  })
);

// GET /cms/score-conversion/:examType → bảng quy đổi số câu đúng → điểm (score.conversion.TOEIC|VSTEP)
cmsRouter.get(
  '/score-conversion/:examType',
  handler(async (req) => {
    const examType = parse(z.enum(['TOEIC', 'VSTEP']), String(req.params.examType).toUpperCase());
    const s = await prisma.systemSetting.findUnique({ where: { key: `score.conversion.${examType}` } });
    if (!s) throw notFound('Bảng quy đổi');
    return s.value;
  })
);

// GET /cms/home-stats → số liệu thật cho trang chủ [{ label, value, suffix }]
cmsRouter.get(
  '/home-stats',
  handler(async () => {
    const [students, questions, tests, courses, lessons] = await Promise.all([
      prisma.user.count({ where: { role: 'STUDENT', deletedAt: null, status: 'ACTIVE' } }),
      prisma.question.count({ where: PUBLISHED }),
      prisma.mockTest.count({ where: { ...PUBLISHED, kind: { in: ['FULL', 'MINI'] } } }),
      prisma.course.count({ where: PUBLISHED }),
      prisma.lesson.count({ where: PUBLISHED }),
    ]);
    return [
      { key: 'students', label: 'Học viên đang học', value: students, suffix: '' },
      { key: 'questions', label: 'Câu hỏi có đáp án & lời giải', value: questions, suffix: '' },
      { key: 'tests', label: 'Đề thi thử', value: tests, suffix: '' },
      { key: 'lessons', label: 'Bài học trong khoá', value: lessons, suffix: '' },
      { key: 'courses', label: 'Khoá học', value: courses, suffix: '' },
    ];
  })
);

// ---------------- Chat hỗ trợ ----------------

/** Bỏ dấu tiếng Việt + chữ thường để khớp từ khoá */
const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();

/**
 * Biến trong câu trả lời FAQ / chat — thay bằng số liệu thật từ CSDL lúc trả lời:
 *   {{toeicTests}} {{vstepTests}}: số đề thi thử đang mở; {{plans}}: mỗi gói 1 dòng (giá, thời hạn, quyền lợi)
 */
async function liveVars(): Promise<Record<string, string[]>> {
  const [tests, plans] = await Promise.all([
    prisma.mockTest.groupBy({ by: ['examType'], where: { ...PUBLISHED, kind: { in: ['FULL', 'MINI'] } }, _count: { _all: true } }),
    prisma.subscriptionPlan.findMany({ where: { isActive: true }, orderBy: { price: 'asc' } }),
  ]);
  const n = (e: string) => String(tests.find((x) => x.examType === e)?._count._all ?? 0);
  const plansText = plans.map((p) => {
    const price = Number(p.price) ? `${Number(p.price).toLocaleString('vi-VN')}đ${p.durationDays ? `/${p.durationDays} ngày` : ''}` : 'miễn phí';
    const feats = ((p.featuresDisplay as { text: string; included: boolean }[] | null) ?? []).filter((f) => f.included).map((f) => f.text);
    return `${p.name} (${price}): ${feats.join(', ')}.`;
  });
  return { toeicTests: [n('TOEIC')], vstepTests: [n('VSTEP')], plans: plansText };
}
/** Thay biến; một dòng chỉ chứa {{plans}} được tách thành nhiều dòng */
const fill = (texts: string[], v: Record<string, string[]>) =>
  texts.flatMap((s) => (/^\s*\{\{(\w+)\}\}\s*$/.test(s) && v[s.trim().slice(2, -2)]?.length > 1 ? v[s.trim().slice(2, -2)] : [s.replace(/\{\{(\w+)\}\}/g, (m, k: string) => v[k]?.join(' ') ?? m)]));

const toReply = (f: Faq, v: Record<string, string[]>) => ({ id: f.id, keywords: f.keywords, texts: fill(f.chatTexts?.length ? f.chatTexts : [f.answer], v), links: (f.links as { label: string; to: string }[] | null) ?? undefined });

// GET /cms/support/replies → SupportReply[] (câu trả lời mẫu của chat)
cmsRouter.get(
  '/support/replies',
  handler(async () => {
    const [faqs, v] = await Promise.all([prisma.faq.findMany({ where: { showInChat: true }, orderBy: { orderIndex: 'asc' } }), liveVars()]);
    return faqs.map((f) => toReply(f, v));
  })
);

const FALLBACK = ['Trợ lý tự động chưa có câu trả lời sẵn cho câu hỏi này.', 'Câu hỏi đã được lưu và chuyển tới đội hỗ trợ. Phản hồi của nhân viên sẽ hiện trong cuộc trò chuyện này (và gửi tới email bạn để lại, nếu có).'];

/**
 * POST /cms/support/messages { ticketId?, text, name?, email? }
 * Lưu tin nhắn vào ticket (tạo mới nếu chưa có, channel CHAT), bot trả lời theo FAQ show_in_chat.
 * Khách chưa đăng nhập phải có email ở tin đầu tiên.
 */
cmsRouter.post(
  '/support/messages',
  optionalAuth,
  rateLimit('guest-forms', limits.guestForms, { onlyGuest: true }),
  handler(async (req) => {
    const body = parse(
      z.object({ ticketId: z.string().uuid().optional(), text: z.string().trim().min(1).max(2000), name: z.string().trim().max(120).optional(), email: z.string().trim().email().optional() }),
      req.body
    );
    let ticket = body.ticketId ? await prisma.ticket.findUnique({ where: { id: body.ticketId } }) : null;
    if (body.ticketId && !ticket) throw notFound('Cuộc trò chuyện');
    // Ticket của tài khoản: chỉ chủ ticket nhắn tiếp (ticket của khách dùng UUID làm khoá truy cập)
    if (ticket && ticket.userId && ticket.userId !== req.user?.id) throw notFound('Cuộc trò chuyện');
    if (!ticket) {
      if (!req.user && !body.email) throw badRequest('Vui lòng để lại email để bên mình phản hồi', 'EMAIL_REQUIRED');
      ticket = await prisma.ticket.create({
        data: {
          userId: req.user?.id,
          guestName: req.user ? null : (body.name ?? 'Khách'),
          guestEmail: req.user ? null : body.email,
          channel: 'CHAT',
          category: 'OTHER',
          subject: body.text.slice(0, 200),
        },
      });
    }
    await prisma.ticketMessage.create({ data: { ticketId: ticket.id, senderType: 'USER', senderId: req.user?.id, text: body.text } });

    // 1) trợ lý AI (FAQ + số liệu thật là kiến thức, có ngữ cảnh 10 tin gần nhất); 2) AI tắt / hết lượt / lỗi → khớp FAQ theo từ khoá
    const prev = await prisma.ticketMessage.findMany({ where: { ticketId: ticket.id }, orderBy: { createdAt: 'desc' }, take: 11, select: { senderType: true, text: true } });
    const history = prev.slice(1).reverse().map((m) => ({ from: m.senderType === 'USER' ? ('user' as const) : ('bot' as const), text: m.text }));
    // khách gửi email để nhận hỗ trợ (giao diện tự trả lời xác nhận) → không tốn lượt AI
    const ai = !body.email && takeQuota(req.user?.id ?? `t:${ticket.id}`, !req.user) ? await aiReply({ text: body.text, history, faqs: await faqKnowledge(), userId: req.user?.id }) : null;
    let reply: { id: string; keywords: string[]; texts: string[]; links?: { label: string; to: string }[] };
    let needHuman: boolean;
    let hit: Faq | undefined;
    if (ai) {
      reply = { id: 'ai', keywords: [], texts: ai.handoff ? [...ai.texts, req.user ? 'Câu hỏi đã được lưu và chuyển tới đội hỗ trợ. Phản hồi của nhân viên sẽ hiện ngay trong cuộc trò chuyện này.' : FALLBACK[1]] : ai.texts, links: ai.links };
      needHuman = ai.handoff;
    } else {
      const text = normalize(body.text);
      const faqs = await prisma.faq.findMany({ where: { showInChat: true }, orderBy: { orderIndex: 'asc' } });
      hit = faqs.find((f) => f.keywords.some((k) => text.includes(normalize(k))));
      reply = hit ? toReply(hit, await liveVars()) : { id: 'fallback', keywords: [], texts: FALLBACK, links: undefined };
      needHuman = !hit;
    }
    await prisma.ticketMessage.createMany({ data: reply.texts.map((t) => ({ ticketId: ticket.id, senderType: 'BOT', text: t, links: (reply.links ?? undefined) as Prisma.InputJsonValue | undefined })) });
    if (needHuman && ticket.status === 'RESOLVED') await prisma.ticket.update({ where: { id: ticket.id }, data: { status: 'OPEN' } });
    return { ticketId: ticket.id, reply, matched: !!hit || !!ai };
  })
);

/** FAQ (cả mục chỉ hiện ở trang FAQ) đã thay số liệu thật — kiến thức cho trợ lý AI; cache 5 phút */
let faqCache: { at: number; list: { q: string; a: string }[] } | null = null;
async function faqKnowledge() {
  if (faqCache && Date.now() - faqCache.at < 5 * 60_000) return faqCache.list;
  const [faqs, v] = await Promise.all([prisma.faq.findMany({ where: { OR: [{ showInChat: true }, { showInFaq: true }] }, orderBy: { orderIndex: 'asc' } }), liveVars()]);
  const list = faqs.map((f) => ({ q: f.question, a: fill(f.chatTexts?.length ? f.chatTexts : [f.answer], v).join(' ') }));
  faqCache = { at: Date.now(), list };
  return list;
}

/**
 * POST /cms/support/ask { text, history? } — khách chưa để lại email: trả lời (FAQ không khớp → AI) nhưng KHÔNG lưu tin nhắn.
 * Trả null khi AI tắt / hết lượt → giao diện dùng câu fallback xin email.
 */
cmsRouter.post(
  '/support/ask',
  optionalAuth,
  rateLimit('guest-forms', limits.guestForms, { onlyGuest: true }),
  handler(async (req) => {
    const body = parse(z.object({ text: z.string().trim().min(1).max(1000), history: z.array(z.object({ from: z.enum(['user', 'bot']), text: z.string().max(2000) })).max(20).default([]) }), req.body);
    if (!takeQuota(req.user?.id ?? `ip:${req.ip}`, !req.user)) return { reply: null };
    const ai = await aiReply({ text: body.text, history: body.history, faqs: await faqKnowledge(), userId: req.user?.id });
    if (!ai) return { reply: null };
    // khách cần nhân viên: xin email (nếu AI chưa tự nhắc) — có email mới tạo được ticket
    const texts = ai.handoff && !/email/i.test(ai.texts.join(' ')) ? [...ai.texts, 'Bạn để lại email để câu hỏi được chuyển tới đội hỗ trợ nhé.'] : ai.texts;
    return { reply: { id: 'ai', keywords: [], texts, links: ai.links } };
  })
);

// GET /cms/support/tickets/:id/messages → ChatMessage[] của cuộc trò chuyện (id UUID không đoán được)
cmsRouter.get(
  '/support/tickets/:id/messages',
  optionalAuth,
  handler(async (req) => {
    const id = String(req.params.id);
    if (!isUuid(id)) throw notFound('Cuộc trò chuyện');
    const t = await prisma.ticket.findUnique({ where: { id }, include: { ticketMessageTickets: { orderBy: { createdAt: 'asc' }, include: { sender: { select: { fullName: true, avatarUrl: true } } } } } });
    if (!t) throw notFound('Cuộc trò chuyện');
    const staff = req.user && req.user.role !== 'STUDENT';
    if (t.userId && t.userId !== req.user?.id && !staff) throw notFound('Cuộc trò chuyện');
    return {
      ticketId: t.id,
      status: t.status,
      messages: t.ticketMessageTickets.map((m) => ({
        id: m.id,
        from: m.senderType === 'USER' ? 'user' : m.senderType === 'SYSTEM' ? 'system' : 'agent',
        text: m.text,
        sender: m.senderType === 'STAFF' ? { name: m.sender?.fullName ?? 'Nhân viên hỗ trợ', avatarUrl: m.sender?.avatarUrl ?? undefined } : m.senderType === 'BOT' ? { name: 'Trợ lý tự động', bot: true } : undefined,
        at: m.createdAt.toISOString(),
        links: (m.links as { label: string; to: string }[] | null) ?? undefined,
      })),
    };
  })
);

// ---------------- Bảng vinh danh công khai ----------------

/** Ngày hiện tại theo giờ Việt Nam (UTC+7), dạng YYYY-MM-DD */
const vnToday = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
const shiftDays = (ymdStr: string, n: number) => new Date(new Date(`${ymdStr}T00:00:00Z`).getTime() + n * 86400_000).toISOString().slice(0, 10);

/** Khoảng [from, to) của tuần (bắt đầu thứ Hai) hoặc tháng hiện tại, lùi `back` kỳ */
function leaderboardRange(period: 'week' | 'month', back = 0) {
  const today = vnToday();
  if (period === 'week') {
    const dow = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7; // 0 = thứ Hai
    const from = shiftDays(today, -dow - 7 * back);
    return { from, to: shiftDays(from, 7) };
  }
  const [y, m] = today.split('-').map(Number);
  const d0 = new Date(Date.UTC(y, m - 1 - back, 1));
  const d1 = new Date(Date.UTC(y, m - back, 1));
  return { from: d0.toISOString().slice(0, 10), to: d1.toISOString().slice(0, 10) };
}

async function publicRanking(period: 'week' | 'month', exam: 'ALL' | 'TOEIC' | 'VSTEP', back = 0) {
  const r = leaderboardRange(period, back);
  const rows = await prisma.$queryRaw<{ user_id: string; points: bigint }[]>`
    SELECT d.user_id, SUM(d.xp) AS points
    FROM daily_activities d JOIN users u ON u.id = d.user_id
    LEFT JOIN learning_goals g ON g.user_id = u.id AND g.is_active
    WHERE d.activity_date >= ${r.from}::date AND d.activity_date < ${r.to}::date
      AND u.role = 'STUDENT' AND u.deleted_at IS NULL AND u.status = 'ACTIVE'
      AND coalesce((u.settings->>'showOnLeaderboard')::boolean, true)
      AND (${exam} = 'ALL' OR g.exam_type::text = ${exam})
    GROUP BY d.user_id HAVING SUM(d.xp) > 0 ORDER BY points DESC LIMIT 100`;
  return { range: r, list: rows.map((x) => ({ userId: x.user_id, points: Number(x.points) })) };
}

// GET /cms/leaderboard?period=week|month&exam=ALL|TOEIC|VSTEP&limit=10 → { from, to, entries: LeaderboardEntry[] } (không cần đăng nhập)
cmsRouter.get(
  '/leaderboard',
  handler(async (req) => {
    const q = parse(
      z.object({ period: z.enum(['week', 'month']).default('week'), exam: z.enum(['ALL', 'TOEIC', 'VSTEP']).default('ALL'), limit: z.coerce.number().int().min(3).max(50).default(10) }),
      req.query
    );
    const [cur, prev] = await Promise.all([publicRanking(q.period, q.exam), publicRanking(q.period, q.exam, 1)]);
    const prevRank = new Map(prev.list.map((x, i) => [x.userId, i + 1]));
    const top = cur.list.slice(0, q.limit);
    const ids = top.map((x) => x.userId);
    const [users, goals] = await Promise.all([
      prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, fullName: true, avatarUrl: true, streakCurrent: true, lastStudyDate: true, settings: true } }),
      prisma.learningGoal.findMany({ where: { userId: { in: ids }, isActive: true } }),
    ]);
    const umap = new Map(users.map((u) => [u.id, u]));
    const gmap = new Map(goals.map((g) => [g.userId, g]));
    const entries = top.map((x, i) => {
      const u = umap.get(x.userId)!;
      const g = gmap.get(x.userId);
      const pr = prevRank.get(x.userId);
      return {
        rank: i + 1,
        name: u.fullName,
        initials: u.fullName.split(/\s+/).slice(-2).map((w) => w[0]).join('').toUpperCase(),
        avatarUrl: u.avatarUrl ?? undefined,
        points: x.points,
        streak: streakOf(u),
        delta: pr ? pr - (i + 1) : 0,
        target: g ? `${g.examType} ${g.targetScore ?? g.targetLevel ?? ''}`.trim() : '',
      };
    });
    return { period: q.period, from: cur.range.from, to: shiftDays(cur.range.to, -1), entries };
  })
);

// ---------------- Số liệu & đội ngũ (trang chủ, giới thiệu, trang tài khoản) ----------------

// GET /cms/overview → số liệu thật dùng chung cho các trang công khai
cmsRouter.get(
  '/overview',
  handler(async () => {
    const [students, teachers, questions, tests, lessons, courses, words, passages, rating, top, avatars, lastContent] = await Promise.all([
      prisma.user.count({ where: { role: 'STUDENT', deletedAt: null, status: 'ACTIVE' } }),
      prisma.user.count({ where: { role: { in: ['TEACHER', 'HEAD_TEACHER'] }, deletedAt: null, status: 'ACTIVE' } }),
      prisma.question.count({ where: PUBLISHED }),
      prisma.mockTest.count({ where: { ...PUBLISHED, kind: { in: ['FULL', 'MINI'] } } }),
      prisma.lesson.count({ where: PUBLISHED }),
      prisma.course.count({ where: PUBLISHED }),
      prisma.word.count(),
      prisma.passage.count({ where: { ...PUBLISHED, purpose: 'EXAM' } }),
      prisma.courseEnrollment.aggregate({ _avg: { rating: true }, _count: { rating: true }, where: { rating: { not: null } } }),
      // chuỗi còn hiệu lực (học trong 3 ngày gần nhất) — chuỗi đã đứt không lên trang chủ
      prisma.user.findMany({
        where: { role: 'STUDENT', deletedAt: null, streakCurrent: { gt: 0 }, lastStudyDate: { gte: new Date(Date.now() - 3 * 86400_000) } },
        orderBy: { streakCurrent: 'desc' },
        take: 20,
        select: { fullName: true, streakCurrent: true, lastStudyDate: true, settings: true },
      }),
      prisma.user.findMany({ where: { role: 'STUDENT', deletedAt: null, status: 'ACTIVE', avatarUrl: { not: null } }, orderBy: { createdAt: 'desc' }, take: 5, select: { avatarUrl: true } }),
      prisma.question.aggregate({ _max: { updatedAt: true }, where: PUBLISHED }),
    ]);
    const best = top
      .filter((u) => (u.settings as { showOnLeaderboard?: boolean } | null)?.showOnLeaderboard !== false)
      .map((u) => ({ name: u.fullName.split(' ').slice(-1)[0], days: streakOf(u) }))
      .filter((u) => u.days > 0)
      .sort((a, b) => b.days - a.days)[0];
    return {
      students,
      teachers,
      questions,
      tests,
      lessons,
      courses,
      words,
      passages,
      rating: rating._count.rating ? { avg: Math.round(Number(rating._avg.rating) * 10) / 10, count: rating._count.rating } : null,
      topStreak: best ?? null,
      studentAvatars: avatars.map((a) => a.avatarUrl as string),
      contentUpdatedAt: lastContent._max.updatedAt?.toISOString() ?? null,
    };
  })
);

// GET /cms/team → giáo viên & trưởng bộ môn thật (hồ sơ, số lớp, số học viên đang dạy)
cmsRouter.get(
  '/team',
  handler(async () => {
    const rows = await prisma.user.findMany({
      where: { role: { in: ['HEAD_TEACHER', 'TEACHER'] }, deletedAt: null, status: 'ACTIVE' },
      select: {
        id: true,
        fullName: true,
        avatarUrl: true,
        bio: true,
        role: true,
        department: { select: { name: true } },
        classTeachers: { where: { deletedAt: null, isArchived: false }, select: { classMemberClasss: { where: { status: 'ACTIVE' }, select: { studentId: true } } } },
      },
      orderBy: [{ role: 'desc' }, { createdAt: 'asc' }],
    });
    return rows.map((u) => ({
      id: u.id,
      name: u.fullName,
      avatarUrl: u.avatarUrl ?? undefined,
      role: u.role === 'HEAD_TEACHER' ? 'Trưởng bộ môn' : 'Giáo viên',
      department: u.department?.name ?? undefined,
      bio: u.bio ?? undefined,
      classes: u.classTeachers.length,
      // Số học viên KHÁC NHAU (một học viên học 2 lớp của cùng giáo viên chỉ tính 1) — khớp trang giáo viên/trưởng bộ môn
      students: new Set(u.classTeachers.flatMap((c) => c.classMemberClasss.map((m) => m.studentId))).size,
    }));
  })
);

// GET /cms/rubrics/:code → tiêu chí chấm công khai (VSTEP_WRITING_T2…)
cmsRouter.get(
  '/rubrics/:code',
  handler(async (req) => {
    const r = await prisma.rubric.findUnique({ where: { code: String(req.params.code).toUpperCase() } });
    if (!r) throw notFound('Bộ tiêu chí');
    return {
      code: r.code,
      name: r.name,
      examType: r.examType,
      skill: r.skill,
      scaleMax: Number(r.scaleMax),
      criteria: r.criteria as { key: string; label: string; description?: string; weight: number }[],
    };
  })
);

// POST /cms/contact { name, email, topic, message } → ticket kênh EMAIL (admin xử lý ở Hỗ trợ học viên)
const CONTACT_CATEGORY = { support: 'ACCOUNT', billing: 'PAYMENT', teacher: 'OTHER', school: 'OTHER', other: 'OTHER', password: 'ACCOUNT' } as const;
cmsRouter.post(
  '/contact',
  optionalAuth,
  rateLimit('guest-forms', limits.guestForms, { onlyGuest: true }),
  handler(async (req) => {
    const body = parse(
      z.object({
        name: z.string().trim().min(1).max(120),
        email: z.string().trim().email(),
        topic: z.enum(['support', 'billing', 'teacher', 'school', 'other', 'password']).default('other'),
        message: z.string().trim().min(1).max(5000),
        subject: z.string().trim().max(200).optional(),
      }),
      req.body
    );
    const ticket = await prisma.ticket.create({
      data: {
        userId: req.user?.id,
        guestName: req.user ? null : body.name,
        guestEmail: req.user ? null : body.email,
        channel: 'EMAIL',
        category: CONTACT_CATEGORY[body.topic],
        subject: (body.subject ?? body.message).slice(0, 200),
        priority: body.topic === 'password' ? 'HIGH' : 'NORMAL',
      },
    });
    await prisma.ticketMessage.create({ data: { ticketId: ticket.id, senderType: 'USER', senderId: req.user?.id, text: `${body.message}\n\n— ${body.name} <${body.email}>` } });
    return { ticketId: ticket.id };
  })
);

// POST /cms/newsletter { email } → đăng ký nhận bài mới.
// Chưa có dịch vụ gửi email: người đã đăng nhập lưu users.settings.newsletter; khách lưu thành 1 ticket để admin có danh sách (không tạo trùng).
const NEWSLETTER_SUBJECT = 'Đăng ký nhận bài viết mới';
cmsRouter.post(
  '/newsletter',
  optionalAuth,
  rateLimit('guest-forms', limits.guestForms, { onlyGuest: true }),
  handler(async (req) => {
    const { email } = parse(z.object({ email: z.string().trim().toLowerCase().email() }), req.body);
    if (req.user) {
      const u = await prisma.user.findUniqueOrThrow({ where: { id: req.user.id }, select: { settings: true } });
      await prisma.user.update({ where: { id: req.user.id }, data: { settings: { ...(u.settings as object), newsletter: true, newsletterEmail: email } as Prisma.InputJsonObject } });
      return { subscribed: true, already: (u.settings as { newsletter?: boolean })?.newsletter === true };
    }
    const exists = await prisma.ticket.findFirst({ where: { guestEmail: email, subject: NEWSLETTER_SUBJECT }, select: { id: true } });
    if (exists) return { subscribed: true, already: true };
    await prisma.ticket.create({
      data: { guestEmail: email, guestName: email.split('@')[0], channel: 'EMAIL', category: 'OTHER', subject: NEWSLETTER_SUBJECT, priority: 'LOW', status: 'RESOLVED', resolution: 'Đã ghi nhận đăng ký nhận bài mới' },
    });
    return { subscribed: true, already: false };
  })
);

// ---------------- Tài liệu sinh trực tiếp từ dữ liệu trong CSDL ----------------
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);
const docPage = (title: string, body: string) =>
  `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>` +
  '<style>body{font-family:system-ui,Segoe UI,Arial,sans-serif;max-width:900px;margin:32px auto;padding:0 16px;color:#1e293b;line-height:1.55}h1{font-size:26px}h2{font-size:19px;margin-top:28px;border-bottom:1px solid #e2e8f0;padding-bottom:4px}table{border-collapse:collapse;width:100%;font-size:14px}td,th{border:1px solid #e2e8f0;padding:6px 8px;text-align:left;vertical-align:top}th{background:#f8fafc}.muted{color:#64748b;font-size:13px}@media print{body{margin:0}}</style></head>' +
  `<body><h1>${esc(title)}</h1><p class="muted">OrbiLingo · tạo lúc ${new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })} từ dữ liệu hệ thống. Dùng Ctrl+P để lưu PDF.</p>${body}</body></html>`;

const RESOURCE_BUILDERS: Record<string, () => Promise<{ title: string; html: string }>> = {
  'tu-vung-toeic': async () => {
    const topics = await prisma.vocabTopic.findMany({
      where: { deletedAt: null, slug: { startsWith: 'toeic-topic-' } },
      orderBy: { orderIndex: 'asc' },
      include: { wordTopics: { orderBy: { orderInTopic: 'asc' } } },
    });
    const body = topics
      .map(
        (t) =>
          `<h2>${esc(t.name)} (${t.wordTopics.length} từ)</h2><table><tr><th>Từ</th><th>Loại</th><th>Phiên âm</th><th>Nghĩa</th><th>Ví dụ</th></tr>` +
          t.wordTopics
            .map((w) => `<tr><td><b>${esc(w.headword)}</b></td><td>${esc(w.pos)}</td><td>${esc(w.ipaUs ?? w.ipaUk ?? '')}</td><td>${esc(w.meaningVi)}</td><td>${esc(w.exampleEn ?? '')}${w.exampleVi ? `<br><span class="muted">${esc(w.exampleVi)}</span>` : ''}</td></tr>`)
            .join('') +
          '</table>'
      )
      .join('');
    return { title: 'Từ vựng TOEIC theo chủ đề', html: body };
  },
  'ngu-phap': async () => {
    const rows = await prisma.grammarTopic.findMany({ where: PUBLISHED, orderBy: [{ category: 'asc' }, { orderIndex: 'asc' }] });
    const body = rows
      .map((g) => {
        const rules = (Array.isArray(g.rules) ? g.rules : []) as { title?: string; detailMd?: string; example?: string }[];
        return `<h2>${esc(g.title)} <span class="muted">· ${esc(g.category)}${g.level ? ` · ${g.level}` : ''}</span></h2><p>${esc(g.summary)}</p>${rules
          .map((r) => `<p><b>${esc(r.title ?? '')}</b><br>${esc(r.detailMd ?? '')}${r.example ? `<br><i>${esc(r.example)}</i>` : ''}</p>`)
          .join('')}`;
      })
      .join('');
    return { title: 'Tóm tắt các chủ điểm ngữ pháp', html: body };
  },
  'quy-doi-diem': async () => {
    const s = await prisma.systemSetting.findUnique({ where: { key: 'score.equivalences' } });
    const rows = (Array.isArray(s?.value) ? s?.value : []) as Record<string, string>[];
    return {
      title: 'Bảng quy đổi điểm TOEIC – VSTEP – CEFR – IELTS',
      html:
        '<table><tr><th>CEFR</th><th>VSTEP</th><th>TOEIC</th><th>IELTS</th><th>TOEFL iBT</th><th>Mô tả</th></tr>' +
        rows.map((r) => `<tr><td><b>${esc(r.cefr)}</b></td><td>${esc(r.vstep)}</td><td>${esc(r.toeic)}</td><td>${esc(r.ielts)}</td><td>${esc(r.toefl)}</td><td>${esc(r.description)}</td></tr>`).join('') +
        '</table><p class="muted">Chỉ mang tính tham khảo, mỗi trường có quy định riêng.</p>',
    };
  },
  'chep-chinh-ta': async () => {
    const rows = await prisma.passage.findMany({ where: { purpose: 'DICTATION', ...PUBLISHED }, orderBy: { createdAt: 'asc' } });
    return { title: 'Bài nghe chép chính tả — lời thoại', html: rows.map((p, i) => `<h2>${i + 1}. ${esc(p.title ?? 'Bài nghe')}</h2><p>${esc(p.transcript ?? '').replace(/\n/g, '<br>')}</p>`).join('') };
  },
  'de-viet-noi': async () => {
    const vstep = await prisma.question.findMany({ where: { ...PUBLISHED, type: { in: ['ESSAY', 'SPEAKING_RESPONSE'] }, examType: 'VSTEP' }, orderBy: [{ skill: 'asc' }, { part: 'asc' }] });
    const toeic = await prisma.question.findMany({ where: { ...PUBLISHED, type: 'SPEAKING_RESPONSE', examType: 'TOEIC' }, orderBy: { createdAt: 'asc' }, take: 33 });
    const li = (q: { stem: string }) => `<li>${esc(q.stem).replace(/\n/g, '<br>')}</li>`;
    return { title: 'Đề Viết và Nói', html: `<h2>VSTEP — Viết &amp; Nói</h2><ol>${vstep.map(li).join('')}</ol><h2>TOEIC Speaking (3 đề đầu)</h2><ol>${toeic.map(li).join('')}</ol>` };
  },
};

// GET /cms/resources/files/:key → tài liệu HTML in được, nội dung lấy trực tiếp từ CSDL
cmsRouter.get('/resources/files/:key', async (req, res, next) => {
  try {
    const build = RESOURCE_BUILDERS[String(req.params.key)];
    if (!build) throw notFound('Tài liệu');
    const { title, html } = await build();
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(docPage(title, html));
  } catch (e) {
    next(e);
  }
});
