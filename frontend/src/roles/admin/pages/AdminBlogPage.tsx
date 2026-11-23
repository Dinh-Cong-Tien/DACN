import React, { useMemo } from 'react';
import { Newspaper, ExternalLink, FolderTree, PenLine, Eye } from 'lucide-react';
import { adminApi, useAdminInvalidate, useAdminPosts } from '@/shared/api/admin';
import type { BlogPost } from '@/shared/types';
import { formatDate } from '@/shared/utils';
import { useDocumentTitle } from '@/shared/hooks';
import { Avatar, Column } from '@/shared/components/ui';
import { Figures, TBtn, TPageHead } from '@/roles/teacher/components/TeacherKit';
import { Img } from '@/shared/components/media/Img';
import { CrudEditor, CrudField } from '@/engines';
import { appLocale } from '@/shared/i18n';

/** Hàng trong bảng: thêm nội dung dạng văn bản (mỗi đoạn cách một dòng trống) + trạng thái để sửa trong form */
type PostRow = BlogPost & { body: string; status: string };
const toRow = (p: BlogPost): PostRow => ({ ...p, body: (p.content ?? []).join('\n\n'), status: (p as { status?: string }).status ?? 'PUBLISHED' });
const STATUS_LABEL: Record<string, string> = { DRAFT: 'Nháp', PUBLISHED: 'Đã xuất bản', ARCHIVED: 'Lưu trữ', PENDING_REVIEW: 'Chờ duyệt', REJECTED: 'Bị từ chối' };

const columns: Column<PostRow>[] = [
  {
    key: 'title',
    header: 'Bài viết',
    render: (p) => (
      <div className="flex items-center gap-3 max-w-md">
        {p.coverUrl && <Img src={p.coverUrl} alt={p.title} wrapperClass="w-20 h-12 rounded-xl ring-1 ring-slate-200 overflow-hidden shrink-0" fallbackClass="bg-violet-100" />}
        <div className="min-w-0">
          <p className="font-semibold text-slate-900 truncate">{p.title}</p>
          <p className="text-[11px] text-slate-500 truncate">{p.excerpt}</p>
        </div>
      </div>
    ),
  },
  { key: 'category', header: 'Chuyên mục', render: (p) => <span className="whitespace-nowrap rounded-md bg-indigo-500/[0.08] px-2 py-0.5 text-[12px] font-semibold text-indigo-700">{p.category}</span> },
  {
    key: 'author',
    header: 'Tác giả',
    render: (p) => (
      <span className="flex items-center gap-2">
        <Avatar name={p.author} src={p.authorAvatar} size="xs" />
        <span className="whitespace-nowrap text-[13px] text-slate-700">{p.author}</span>
      </span>
    ),
  },
  {
    key: 'date',
    header: 'Ngày đăng',
    // bài chưa xuất bản: hiện trạng thái thay cho ngày đăng
    render: (p) =>
      p.status === 'PUBLISHED' ? (
        <span className="whitespace-nowrap text-[13px] tabular-nums text-slate-600">{formatDate(p.date)}</span>
      ) : (
        <span className="whitespace-nowrap rounded-md border border-slate-300 px-1.5 py-0.5 text-[12px] font-semibold text-slate-600">{STATUS_LABEL[p.status] ?? p.status}</span>
      ),
  },
  { key: 'readMin', header: 'Đọc', align: 'center', render: (p) => <span className="text-[13px] tabular-nums text-slate-600">{p.readMin} phút</span> },
  {
    key: 'tags',
    header: 'Thẻ',
    render: (p) => (
      <div className="flex flex-wrap gap-1">
        {p.tags.map((t) => (
          <span key={t} className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600">
            #{t}
          </span>
        ))}
      </div>
    ),
  },
];

export const AdminBlogPage: React.FC = () => {
  useDocumentTitle('Quản lý tin tức');
  const { data, isLoading } = useAdminPosts();
  const refresh = useAdminInvalidate();
  const posts = useMemo<PostRow[]>(
    () =>
      (data ?? [])
        .filter((p) => p.kind !== 'EXAM_GUIDE')
        .map((p) => ({ ...p, body: (p.content ?? []).join('\n\n'), status: (p as { status?: string }).status ?? 'PUBLISHED' })),
    [data]
  );
  const categories = useMemo(() => [...new Map(posts.filter((p) => p.category).map((p) => [p.category, { name: p.category, slug: p.categorySlug }])).values()], [posts]);
  const catOptions = categories.map((c) => ({ value: c.name, label: c.name }));
  const fields: CrudField<PostRow>[] = [
    { key: 'title', label: 'Tiêu đề', type: 'text', required: true, colSpan: 2 },
    { key: 'excerpt', label: 'Tóm tắt', type: 'textarea' },
    { key: 'category', label: 'Chuyên mục', type: 'select', required: true, options: catOptions },
    { key: 'readMin', label: 'Thời gian đọc (phút)', type: 'number' },
    {
      key: 'status',
      label: 'Trạng thái',
      type: 'select',
      required: true,
      options: [
        { value: 'DRAFT', label: 'Nháp — chưa hiện ở trang tin tức' },
        { value: 'PUBLISHED', label: 'Xuất bản' },
      ],
    },
    {
      key: 'body',
      label: 'Nội dung',
      type: 'textarea',
      colSpan: 2,
      hint: 'Mỗi đoạn cách nhau một dòng trống. Dòng bắt đầu bằng "## " là tiêu đề mục, "- " là gạch đầu dòng.',
    },
  ];
  const views = posts.reduce((a, p) => a + (p.views ?? 0), 0);
  const payload = (v: Partial<PostRow>) => ({
    title: v.title,
    excerpt: v.excerpt ?? '',
    category: v.category,
    categorySlug: categories.find((c) => c.name === v.category)?.slug,
    readMin: v.readMin ? Number(v.readMin) : undefined,
    status: v.status,
    ...(v.body !== undefined
      ? {
          content: String(v.body)
            .split(/\n\s*\n/)
            .map((x) => x.trim())
            .filter(Boolean),
        }
      : {}),
  });

  return (
    <div className="space-y-6">
      <TPageHead
        crumbs={[{ label: 'Nội dung' }, { label: 'Tin tức' }]}
        title="Tin tức & Kinh nghiệm"
        sub="Bài viết kinh nghiệm thi, lộ trình và phương pháp học hiển thị ở mục Kinh nghiệm của trang công khai."
        actions={
          <TBtn icon={<ExternalLink />} onClick={() => window.open('/blog', '_blank')}>
            Xem trang tin tức
          </TBtn>
        }
      />
      <Figures
        items={[
          { label: 'Bài viết', value: posts.length, icon: Newspaper, tone: 'indigo', note: `${posts.filter((p) => p.status === 'PUBLISHED').length} đã xuất bản` },
          { label: 'Chuyên mục', value: categories.length, icon: FolderTree, tone: 'violet' },
          { label: 'Tác giả', value: new Set(posts.map((p) => p.author)).size, icon: PenLine, tone: 'emerald', note: 'người đóng góp' },
          { label: 'Lượt đọc', value: views.toLocaleString(appLocale()), icon: Eye, tone: 'amber', note: 'tổng từ khi đăng' },
        ]}
      />
      <CrudEditor<PostRow>
        rows={posts}
        loading={isLoading}
        columns={columns}
        fields={fields}
        entityName="bài viết"
        createLabel="Viết bài mới"
        idPrefix="b"
        searchKeys={['title', 'author']}
        filters={[{ key: 'category', label: 'Chuyên mục', options: catOptions }]}
        defaultValues={{ category: categories[0]?.name, readMin: 5, excerpt: '', status: 'DRAFT', body: '' }}
        onCreate={async (v) => {
          const p = await adminApi.createPost({ ...payload(v), status: v.status ?? 'DRAFT' });
          void refresh();
          return toRow(p);
        }}
        onUpdate={async (row, v) => {
          const p = await adminApi.updatePost(row.id, payload(v));
          void refresh();
          return toRow(p);
        }}
        onDelete={async (row) => {
          await adminApi.deletePost(row.id);
          void refresh();
        }}
        rowActions={(p) => [{ label: 'Xem bài', icon: <ExternalLink />, onClick: () => window.open(`/blog/${p.slug}`, '_blank') }]}
      />
    </div>
  );
};
