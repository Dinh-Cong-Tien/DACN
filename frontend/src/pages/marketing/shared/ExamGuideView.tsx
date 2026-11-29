import React, { useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { usePost } from '@/shared/api/cms';
import type { BlogPost } from '@/shared/types';
import { SkeletonCard, EmptyState } from '@/shared/components/ui';
import { Callout, DocLayout, DocLink, examDocNav, shortTitle, type DocTocItem } from './DocLayout';
import { SKILL_GUIDES } from './skillGuides';

/**
 * Trang giới thiệu kỳ thi ở chế độ "đọc bài": /toeic?bai=<slug> hoặc /vstep?bai=<slug>.
 * Bài tìm hiểu kỳ thi hiện ngay trong khung tài liệu (sidebar + mục lục), không chuyển sang trang blog.
 */

type Block = { kind: 'h2' | 'h3'; text: string; id: string } | { kind: 'p'; text: string } | { kind: 'ul'; items: string[] };

/** **chữ đậm** trong dòng nội dung */
const inline = (t: string) => t.split(/(\*\*[^*]+\*\*)/g).map((x, i) => (x.startsWith('**') && x.endsWith('**') ? <strong key={i} className="font-semibold text-slate-900">{x.slice(2, -2)}</strong> : x));

/** content[]: '## ' → tiêu đề mục, '- ' → gạch đầu dòng (gom các dòng liền nhau), còn lại là đoạn văn */
const toBlocks = (content: string[]): Block[] => {
  const out: Block[] = [];
  content.forEach((line, i) => {
    if (line.startsWith('### ')) out.push({ kind: 'h3', text: line.slice(4), id: `muc-${i}` });
    else if (line.startsWith('## ')) out.push({ kind: 'h2', text: line.slice(3), id: `muc-${i}` });
    else if (line.startsWith('- ')) {
      const last = out[out.length - 1];
      if (last?.kind === 'ul') last.items.push(line.slice(2));
      else out.push({ kind: 'ul', items: [line.slice(2)] });
    } else out.push({ kind: 'p', text: line });
  });
  return out;
};

/** Slug bài đang mở (?bai=) */
export const useGuideSlug = () => {
  const [params] = useSearchParams();
  const bai = params.get('bai') ?? undefined;
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [bai]);
  return bai;
};

/** Ô chuyển bài trước / bài sau cuối bài viết */
const PagerLink: React.FC<{ to: string; label: string; dir: 'prev' | 'next' }> = ({ to, label, dir }) => (
  <Link
    to={to}
    className={`group flex flex-1 flex-col gap-1 rounded-xl border border-slate-200 px-4 py-3 transition hover:border-indigo-400 hover:bg-indigo-500/5 ${dir === 'next' ? 'items-end text-right' : ''}`}
  >
    <span className="flex items-center gap-1 text-[12px] font-semibold text-slate-500">
      {dir === 'prev' && <ArrowLeft className="h-3.5 w-3.5" />}
      {dir === 'prev' ? 'Bài trước' : 'Bài sau'}
      {dir === 'next' && <ArrowRight className="h-3.5 w-3.5" />}
    </span>
    <span className="font-semibold text-slate-900 group-hover:text-indigo-700">{label}</span>
  </Link>
);

export const ExamGuideView: React.FC<{ exam: 'TOEIC' | 'VSTEP'; slug: string; guides: BlogPost[] }> = ({ exam, slug, guides }) => {
  const base = exam === 'TOEIC' ? '/toeic' : '/vstep';
  // Bài hướng dẫn ôn thi theo kỹ năng có sẵn trong code; còn lại là bài tìm hiểu kỳ thi lấy từ CMS
  const skill = SKILL_GUIDES[exam].find((g) => g.slug === slug);
  const remote = usePost(skill ? undefined : slug);
  const post = skill ?? remote.data;
  const isLoading = !skill && remote.isLoading;
  const isError = !skill && remote.isError;
  const all = [...guides.map((g) => ({ slug: g.slug, title: g.title })), ...SKILL_GUIDES[exam].map((g) => ({ slug: g.slug, title: g.label }))];
  const blocks = post ? toBlocks(post.content) : [];
  const toc: DocTocItem[] = blocks.flatMap((b) => (b.kind === 'h2' || b.kind === 'h3' ? [{ id: b.id, label: b.text, level: b.kind === 'h2' ? (2 as const) : (3 as const) }] : []));
  const idx = all.findIndex((g) => g.slug === slug);
  const prev = idx > 0 ? all[idx - 1] : undefined;
  const next = idx >= 0 ? all[idx + 1] : undefined;
  const label = skill ? skill.label : post ? shortTitle(post.title) : 'Bài viết';

  return (
    <DocLayout
      crumbs={[{ label: `Giới thiệu ${exam}`, to: base }, { label }]}
      title={post?.title ?? (isLoading ? 'Đang tải…' : 'Không tìm thấy bài viết')}
      lead={post ? <>{post.excerpt}<span className="mt-1 block text-[13px] text-slate-400">{post.readMin} phút đọc</span></> : ''}
      nav={examDocNav(exam, guides)}
      toc={toc}
    >
      {isLoading && <SkeletonCard lines={8} />}
      {!isLoading && (isError || !post) && <EmptyState title="Không tìm thấy bài viết" description="Bài viết có thể đã bị gỡ. Chọn bài khác ở cột bên trái." />}
      {post && (
        <div className="space-y-5 text-[15px] leading-relaxed text-slate-700">
          {blocks.map((b, i) =>
            b.kind === 'h2' ? (
              <h2 key={i} id={b.id} className="scroll-mt-24 pt-6 font-display text-2xl font-bold tracking-tight text-slate-900 first:pt-0">
                {b.text}
              </h2>
            ) : b.kind === 'h3' ? (
              <h3 key={i} id={b.id} className="scroll-mt-24 pt-2 text-lg font-bold text-slate-900">
                {b.text}
              </h3>
            ) : b.kind === 'ul' ? (
              <ul key={i} className="list-disc space-y-1.5 pl-6 marker:text-slate-400">
                {b.items.map((it) => (
                  <li key={it} className="pl-1">
                    {inline(it)}
                  </li>
                ))}
              </ul>
            ) : (
              <p key={i}>{inline(b.text)}</p>
            )
          )}
        </div>
      )}
      {skill && skill.practice.length > 0 && (
        <Callout tone="tip" title="Luyện tập trên OrbiLingo">
          Sau khi nắm cách làm, bạn có thể luyện ngay với{' '}
          {skill.practice.map((l, i) => (
            <React.Fragment key={l.to}>
              {i > 0 && (i === skill.practice.length - 1 ? ' và ' : ', ')}
              <DocLink to={l.to}>{l.label}</DocLink>
            </React.Fragment>
          ))}
          .
        </Callout>
      )}
      {post && (
        <nav className="flex flex-col gap-3 border-t border-slate-200 pt-8 sm:flex-row" aria-label="Chuyển bài">
          <PagerLink dir="prev" to={prev ? `${base}?bai=${prev.slug}` : base} label={prev ? shortTitle(prev.title) : 'Giới thiệu chung'} />
          {next && <PagerLink dir="next" to={`${base}?bai=${next.slug}`} label={shortTitle(next.title)} />}
        </nav>
      )}
    </DocLayout>
  );
};
