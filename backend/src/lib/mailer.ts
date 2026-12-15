import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../config/env';
import { logger } from './logger';

/** Gửi email qua SMTP (cấu hình bằng biến môi trường SMTP_*). Chưa cấu hình → mailEnabled() = false, các luồng tự chuyển sang cách khác. */
let tx: Transporter | null = null;
const isLog = () => env.SMTP_HOST === 'log';

export const mailEnabled = () => !!env.SMTP_HOST && (isLog() || !!env.MAIL_FROM);

function transport(): Transporter {
  if (tx) return tx;
  tx = isLog()
    ? nodemailer.createTransport({ jsonTransport: true })
    : nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        secure: env.SMTP_PORT === 465,
        auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 20_000,
      });
  return tx;
}

/** Thư cuối cùng (chỉ chế độ SMTP_HOST=log) — dùng cho kiểm thử ở máy */
export let lastLoggedMail: { to: string; subject: string; text: string } | null = null;

export async function sendMail(m: { to: string; subject: string; text: string; html?: string }): Promise<boolean> {
  if (!mailEnabled()) return false;
  try {
    await transport().sendMail({ from: env.MAIL_FROM || 'OrbiLingo <no-reply@localhost>', ...m });
    if (isLog()) {
      lastLoggedMail = { to: m.to, subject: m.subject, text: m.text };
      logger.info({ to: m.to, subject: m.subject, text: m.text }, 'MAIL (log mode)');
    }
    return true;
  } catch (e) {
    logger.error({ err: (e as Error).message, to: m.to, subject: m.subject }, 'Gửi email thất bại');
    return false;
  }
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
/** Khung HTML đơn giản cho thư hệ thống */
export const mailHtml = (title: string, lines: string[], cta?: { label: string; url: string }) =>
  `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#0f172a">
  <h2 style="color:#4f46e5">${esc(title)}</h2>
  ${lines.map((l) => `<p style="line-height:1.6">${esc(l)}</p>`).join('')}
  ${cta ? `<p><a href="${esc(cta.url)}" style="display:inline-block;background:#4f46e5;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold">${esc(cta.label)}</a></p><p style="font-size:12px;color:#64748b">Nút không bấm được? Dán liên kết vào trình duyệt: ${esc(cta.url)}</p>` : ''}
  <p style="font-size:12px;color:#94a3b8">OrbiLingo — thư tự động, vui lòng không trả lời.</p></div>`;
