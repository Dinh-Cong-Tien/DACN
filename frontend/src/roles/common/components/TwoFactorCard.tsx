import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { KeyRound, ShieldCheck } from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { authApi } from '@/shared/api/auth';
import { errorMessage } from '@/shared/api/client';
import { toast } from '@/shared/stores/uiStore';
import { Badge, Button, Card, CardHeader, Input, PasswordInput } from '@/shared/components/ui';
import { formatDate } from '@/shared/utils';

const KEY = ['auth', '2fa'];
const digits = (v: string) => v.replace(/\D/g, '').slice(0, 6);

/** Xác thực 2 lớp (TOTP): quét QR bằng Google Authenticator / Microsoft Authenticator → nhập mã 6 số để bật */
export const TwoFactorCard: React.FC = () => {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: KEY, queryFn: authApi.twoFactor.status });
  const [setup, setSetup] = useState<{ secret: string; otpauthUrl: string } | null>(null);
  const [qr, setQr] = useState('');
  const [code, setCode] = useState('');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [disabling, setDisabling] = useState(false);

  useEffect(() => {
    if (!setup) return void setQr('');
    // QR sinh ngay trên trình duyệt — secret không đi qua dịch vụ bên ngoài
    QRCode.toDataURL(setup.otpauthUrl, { margin: 1, width: 200 }).then(setQr, () => setQr(''));
  }, [setup]);

  const run = async (fn: () => Promise<unknown>, ok: string, sub?: string) => {
    setBusy(true);
    try {
      await fn();
      toast.success(ok, sub);
      setSetup(null); setCode(''); setPw(''); setDisabling(false);
      await qc.invalidateQueries({ queryKey: KEY });
    } catch (e) {
      toast.error('Chưa thực hiện được', errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const start = () => {
    setBusy(true);
    authApi.twoFactor.setup().then(setSetup, (e) => toast.error('Chưa tạo được mã', errorMessage(e))).finally(() => setBusy(false));
  };

  return (
    <Card hard>
      <CardHeader
        title="Xác thực 2 lớp"
        subtitle="Đăng nhập cần thêm mã 6 số từ ứng dụng trên điện thoại"
        icon={<ShieldCheck />}
        action={data?.enabled ? <Badge tone="emerald">Đang bật</Badge> : <Badge tone="slate">Đang tắt</Badge>}
      />
      {isLoading ? (
        <p className="text-sm text-slate-500">Đang tải…</p>
      ) : data?.enabled ? (
        <div className="space-y-3">
          <p className="text-sm text-slate-600">Bật từ {data.enabledAt ? formatDate(data.enabledAt) : '—'}. Mỗi lần đăng nhập bằng mật khẩu sẽ hỏi thêm mã trong ứng dụng xác thực.</p>
          {disabling ? (
            <div className="space-y-3 rounded-xl border border-rose-200 bg-rose-50/60 p-3">
              <PasswordInput label="Mật khẩu hiện tại" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" />
              <Input label="Mã 6 số trong ứng dụng" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(digits(e.target.value))} />
              <div className="flex gap-2">
                <Button variant="ghost" onClick={() => { setDisabling(false); setPw(''); setCode(''); }}>Huỷ</Button>
                <Button variant="danger" loading={busy} disabled={!pw || code.length !== 6} onClick={() => void run(() => authApi.twoFactor.disable(pw, code), 'Đã tắt xác thực 2 lớp')}>Tắt xác thực 2 lớp</Button>
              </div>
            </div>
          ) : (
            <Button variant="outline" onClick={() => setDisabling(true)}>Tắt xác thực 2 lớp</Button>
          )}
        </div>
      ) : setup ? (
        <div className="space-y-3">
          <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-600">
            <li>Mở Google Authenticator / Microsoft Authenticator → thêm tài khoản → quét mã QR.</li>
            <li>Nhập mã 6 số ứng dụng hiển thị để xác nhận.</li>
          </ol>
          <div className="flex flex-wrap items-center gap-4">
            {qr ? <img src={qr} alt="Mã QR thiết lập xác thực 2 lớp" width={160} height={160} className="rounded-lg border border-slate-200" /> : <div className="h-40 w-40 animate-pulse rounded-lg bg-slate-100" />}
            <div className="min-w-0 flex-1 text-[13px] text-slate-600">
              <p className="flex items-center gap-1.5 font-medium text-slate-700"><KeyRound className="h-4 w-4" /> Không quét được? Nhập khoá:</p>
              <code className="mt-1 block break-all rounded-md bg-slate-100 px-2 py-1 font-mono text-[12.5px] tracking-wider text-slate-900" aria-label="Khoá thiết lập">{setup.secret.replace(/(.{4})/g, '$1 ').trim()}</code>
            </div>
          </div>
          <Input label="Mã 6 số" inputMode="numeric" autoComplete="one-time-code" placeholder="123456" value={code} onChange={(e) => setCode(digits(e.target.value))} />
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => { setSetup(null); setCode(''); }}>Huỷ</Button>
            <Button loading={busy} disabled={code.length !== 6} onClick={() => void run(() => authApi.twoFactor.enable(code), 'Đã bật xác thực 2 lớp', 'Lần đăng nhập sau sẽ hỏi thêm mã trong ứng dụng.')}>Xác nhận & bật</Button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-slate-600">Kể cả khi lộ mật khẩu, người khác vẫn không đăng nhập được nếu không có điện thoại của bạn. Nên bật cho tài khoản quản trị.</p>
          <Button onClick={start} loading={busy}>Thiết lập xác thực 2 lớp</Button>
        </div>
      )}
    </Card>
  );
};
