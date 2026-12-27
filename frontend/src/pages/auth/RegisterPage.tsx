import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Circle } from 'lucide-react';
import { useAuthStore } from '@/shared/stores/authStore';
import { authApi } from '@/shared/api/auth';
import { errorMessage } from '@/shared/api/client';
import { toast } from '@/shared/stores/uiStore';
import { useDocumentTitle } from '@/shared/hooks';
import { cn } from '@/shared/utils';
import { AuthHeading, TextField, SubmitButton, OrDivider, SocialButtons, CheckField, textLink } from './shared/AuthKit';
import { useSiteConfig } from '@/shared/api/cms';

/** Yêu cầu mật khẩu hiển thị dạng checklist; 8 ký tự là bắt buộc (khớp backend), còn lại để tính độ mạnh */
const PW_RULES: { label: string; test: (pw: string) => boolean }[] = [
  { label: 'Ít nhất 8 ký tự', test: (pw) => pw.length >= 8 },
  { label: 'Có chữ in hoa', test: (pw) => /[A-Z]/.test(pw) },
  { label: 'Có chữ số', test: (pw) => /[0-9]/.test(pw) },
  { label: 'Có ký tự đặc biệt', test: (pw) => /[^A-Za-z0-9]/.test(pw) },
];
const STRENGTH = [
  { label: 'Rất yếu', color: 'bg-red-500' },
  { label: 'Yếu', color: 'bg-red-500' },
  { label: 'Trung bình', color: 'bg-amber-500' },
  { label: 'Khá', color: 'bg-emerald-500' },
  { label: 'Mạnh', color: 'bg-emerald-600' },
];

/** Gợi ý sửa tên miền email gõ nhầm (gmail.con, gmial.com…) — khoảng cách chỉnh sửa (đảo 2 ký tự liền nhau tính 1) ≤ 2 */
const DOMAINS = ['gmail.com', 'yahoo.com', 'outlook.com', 'hotmail.com', 'icloud.com', 'live.com', 'yahoo.com.vn', 'fpt.edu.vn'];
function editDistance(a: string, b: string) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  return d[a.length][b.length];
}
function emailSuggestion(email: string) {
  const [user, domain] = email.trim().toLowerCase().split('@');
  if (!user || !domain || DOMAINS.includes(domain)) return null;
  const best = DOMAINS.map((d) => ({ d, n: editDistance(domain, d) })).sort((a, b) => a.n - b.n)[0];
  return best.n > 0 && best.n <= 2 ? `${user}@${best.d}` : null;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
const normPhone = (v: string) => v.replace(/[\s.-]/g, '').replace(/^\+84/, '0');
const PHONE_RE = /^0[35789]\d{8}$/;

/** Hành trình bắt đầu: bước 1 là trang này, 2–3 là onboarding */
const STEPS = ['Tài khoản', 'Mục tiêu', 'Xếp lớp'];

type Field = 'name' | 'email' | 'phone' | 'password' | 'confirm' | 'terms';

export const RegisterPage: React.FC = () => {
  useDocumentTitle('Đăng ký');
  const navigate = useNavigate();
  const login = useAuthStore((s) => s.login);
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', confirm: '' });
  const [terms, setTerms] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [serverErr, setServerErr] = useState<{ field: Field; msg: string; taken?: boolean } | null>(null);
  const [loading, setLoading] = useState(false);
  const { allowRegister } = useSiteConfig();

  const passed = PW_RULES.map((r) => r.test(form.password));
  const score = passed.filter(Boolean).length;
  const suggestion = useMemo(() => emailSuggestion(form.email), [form.email]);

  const errors = useMemo(() => {
    const er: Partial<Record<Field, string>> = {};
    if (form.name.trim().length < 2) er.name = 'Nhập họ và tên của bạn (ít nhất 2 ký tự).';
    if (!EMAIL_RE.test(form.email.trim())) er.email = form.email.trim() ? 'Email chưa đúng định dạng.' : 'Nhập email của bạn.';
    if (form.phone.trim() && !PHONE_RE.test(normPhone(form.phone))) er.phone = 'Số di động Việt Nam gồm 10 số, ví dụ 0901 234 567.';
    if (form.password.length < 8) er.password = form.password ? 'Mật khẩu cần ít nhất 8 ký tự.' : 'Tạo mật khẩu cho tài khoản.';
    if (!form.confirm) er.confirm = 'Nhập lại mật khẩu.';
    else if (form.confirm !== form.password) er.confirm = 'Mật khẩu nhập lại chưa khớp.';
    if (!terms) er.terms = 'Bạn cần đồng ý với Điều khoản và Chính sách bảo mật để tiếp tục.';
    return er;
  }, [form, terms]);

  /** Lỗi chỉ hiện khi bấm tạo tài khoản, hoặc khi rời một ô ĐÃ nhập dở — rời ô trống không báo đỏ
   *  (báo đỏ lúc rời ô làm form dài ra, đẩy nút xuống → cú bấm nút trượt) */
  const show = (k: Field) => (serverErr?.field === k ? serverErr.msg : submitted || touched[k] ? errors[k] : undefined);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    if (serverErr?.field === k) setServerErr(null);
  };
  const blur = (k: keyof typeof form) => () => form[k].trim() && setTouched((t) => ({ ...t, [k]: true }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (Object.keys(errors).length) {
      const first = (['name', 'email', 'phone', 'password', 'confirm'] as const).find((k) => errors[k]);
      if (first) document.querySelector<HTMLInputElement>(`[data-field="${first}"]`)?.focus();
      return;
    }
    setLoading(true);
    authApi
      .register(form.name.trim(), form.email.trim(), form.password, { phone: form.phone.trim() ? normPhone(form.phone) : undefined, marketingOptIn: marketing })
      .then(({ user }) => {
        login(user);
        toast.success(`Chào mừng ${user.fullName}!`, 'Đặt mục tiêu và làm bài xếp lớp để nhận lộ trình riêng.');
        navigate('/onboarding/goal');
      })
      .catch((err) => {
        const msg = errorMessage(err);
        if (/đã được sử dụng|EMAIL_TAKEN/i.test(msg)) setServerErr({ field: 'email', msg: 'Email này đã có tài khoản.', taken: true });
        else if (/điện thoại/i.test(msg)) setServerErr({ field: 'phone', msg });
        else if (/email/i.test(msg)) setServerErr({ field: 'email', msg });
        else toast.error('Chưa tạo được tài khoản', msg);
      })
      .finally(() => setLoading(false));
  };

  if (!allowRegister)
    return (
      <>
        <AuthHeading title="Tạm dừng đăng ký" sub="Hệ thống đang tạm ngừng nhận tài khoản mới. Vui lòng quay lại sau." />
        <p className="text-center text-sm text-slate-600">
          Đã có tài khoản?{' '}
          <Link to="/auth/login" className={textLink}>
            Đăng nhập
          </Link>
        </p>
      </>
    );

  return (
    <>
      {/* Hành trình 3 bước: người dùng biết sau khi tạo tài khoản sẽ làm gì */}
      <ol className="mb-6 flex items-center gap-2 text-[12px] [@media(max-height:800px)]:mb-4" aria-label="Các bước bắt đầu">
        {STEPS.map((s, i) => (
          <li key={s} className="flex min-w-0 items-center gap-2" aria-current={i === 0 ? 'step' : undefined}>
            <span className={cn('flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold', i === 0 ? 'bg-indigo-600 text-white' : 'bg-slate-200 text-slate-500')}>{i + 1}</span>
            <span className={cn('truncate', i === 0 ? 'font-medium text-slate-900' : 'text-slate-500')}>{s}</span>
            {i < STEPS.length - 1 && <span className="h-px w-4 shrink-0 bg-slate-300 sm:w-6" aria-hidden />}
          </li>
        ))}
      </ol>

      <AuthHeading title="Tạo tài khoản" sub="Miễn phí, không cần thẻ thanh toán. Chỉ mất chưa tới 1 phút." />
      <SocialButtons />
      <OrDivider label="hoặc đăng ký bằng email" />

      <form onSubmit={submit} className="space-y-4" noValidate>
        <TextField label="Họ và tên" data-field="name" value={form.name} onChange={set('name')} onBlur={blur('name')} error={show('name')} placeholder="Nguyễn Minh Anh" autoComplete="name" autoFocus maxLength={120} />

        <div>
          <TextField label="Email" data-field="email" type="email" value={form.email} onChange={set('email')} onBlur={blur('email')} error={show('email')} hint={show('email') ? undefined : 'Dùng để đăng nhập và khôi phục mật khẩu.'} placeholder="ban@email.com" autoComplete="email" inputMode="email" />
          {serverErr?.taken && (
            <p className="mt-1 text-[13px] text-slate-600">
              <Link to="/auth/login" className={textLink}>
                Đăng nhập
              </Link>{' '}
              hoặc{' '}
              <Link to="/auth/forgot-password" className={textLink}>
                lấy lại mật khẩu
              </Link>
              .
            </p>
          )}
          {suggestion && !serverErr && (
            <p className="mt-1 text-[13px] text-slate-600">
              Có phải bạn muốn nhập{' '}
              <button type="button" className={cn(textLink, 'break-all')} onClick={() => setForm((f) => ({ ...f, email: suggestion }))}>
                {suggestion}
              </button>
              ?
            </p>
          )}
        </div>

        <TextField
          label="Số điện thoại"
          labelAside={<span className="text-[12px] text-slate-400">Không bắt buộc</span>}
          data-field="phone"
          type="tel"
          value={form.phone}
          onChange={set('phone')}
          onBlur={blur('phone')}
          error={show('phone')}
          hint={show('phone') ? undefined : 'Để trung tâm liên hệ hỗ trợ và nhắc lịch học.'}
          placeholder="0901 234 567"
          autoComplete="tel"
          inputMode="tel"
          maxLength={16}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Mật khẩu" data-field="password" type="password" value={form.password} onChange={set('password')} onBlur={blur('password')} error={show('password')} autoComplete="new-password" maxLength={100} />
          <TextField label="Nhập lại mật khẩu" data-field="confirm" type="password" value={form.confirm} onChange={set('confirm')} onBlur={blur('confirm')} error={show('confirm')} autoComplete="new-password" maxLength={100} />
        </div>

        {/* Độ mạnh + checklist yêu cầu, cập nhật theo từng ký tự gõ */}
        <div className="rounded-lg border border-slate-200 bg-white px-3.5 py-3">
          <div className="flex items-center gap-3">
            <div className="grid flex-1 grid-cols-4 gap-1" aria-hidden>
              {[1, 2, 3, 4].map((i) => (
                <span key={i} className={cn('h-1 rounded-full transition-colors', form.password && i <= score ? STRENGTH[score].color : 'bg-slate-200')} />
              ))}
            </div>
            <span className="w-[72px] text-right text-[12px] text-slate-500">{form.password ? STRENGTH[score].label : 'Độ mạnh'}</span>
          </div>
          <ul className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1 text-[12px]">
            {PW_RULES.map((r, i) => (
              <li key={r.label} className={cn('flex items-center gap-1.5', passed[i] ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-500')}>
                {passed[i] ? <Check className="h-3.5 w-3.5 shrink-0" /> : <Circle className="h-3 w-3 shrink-0" />}
                {r.label}
                {i === 0 && !passed[i] && <span className="sr-only"> (bắt buộc)</span>}
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-2.5 pt-1">
          <CheckField checked={terms} onChange={setTerms} error={submitted || touched.terms ? errors.terms : undefined}>
            Tôi đồng ý với{' '}
            <Link to="/terms" target="_blank" className="text-slate-800 underline underline-offset-2 hover:text-slate-950">
              Điều khoản sử dụng
            </Link>{' '}
            và{' '}
            <Link to="/privacy" target="_blank" className="text-slate-800 underline underline-offset-2 hover:text-slate-950">
              Chính sách bảo mật
            </Link>{' '}
            của OrbiLingo.
          </CheckField>
          <CheckField checked={marketing} onChange={setMarketing}>
            Nhận email về khoá học mới, mẹo ôn thi và ưu đãi (có thể tắt bất kỳ lúc nào trong Cài đặt).
          </CheckField>
        </div>

        <div className="pt-1">
          <SubmitButton loading={loading}>{loading ? 'Đang tạo tài khoản…' : 'Tạo tài khoản'}</SubmitButton>
        </div>
      </form>

      <p className="mt-6 text-sm text-slate-600 lg:hidden">
        Đã có tài khoản?{' '}
        <Link to="/auth/login" className={textLink}>
          Đăng nhập
        </Link>
      </p>
    </>
  );
};
