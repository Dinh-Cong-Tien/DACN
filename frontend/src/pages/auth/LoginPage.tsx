import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Checkbox } from '@/shared/components/ui';
import { useAuthStore } from '@/shared/stores/authStore';
import { authApi } from '@/shared/api/auth';
import { ApiError, errorMessage } from '@/shared/api/client';
import { toast } from '@/shared/stores/uiStore';
import { useDocumentTitle } from '@/shared/hooks';
import { AuthHeading, TextField, SubmitButton, FormError, OrDivider, SocialButtons, useAfterLogin, textLink } from './shared/AuthKit';

export const LoginPage: React.FC = () => {
  useDocumentTitle('Đăng nhập');
  const login = useAuthStore((s) => s.login);
  const afterLogin = useAfterLogin();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  /** tài khoản bật xác thực 2 lớp → hiện ô mã 6 số, gửi lại cùng email + mật khẩu */
  const [needOtp, setNeedOtp] = useState(false);
  const [otp, setOtp] = useState('');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Nhập email và mật khẩu để đăng nhập.');
      return;
    }
    if (needOtp && otp.length !== 6) {
      setError('Nhập đủ 6 số trong ứng dụng xác thực.');
      return;
    }
    setError('');
    setLoading(true);
    authApi
      .login(email.trim(), password, needOtp ? otp : undefined)
      .then(({ user }) => {
        login(user);
        toast.success(`Xin chào, ${user.fullName}!`, 'Đăng nhập thành công.');
        afterLogin(user.role);
      })
      .catch((err) => {
        if (err instanceof ApiError && err.code === 'MFA_REQUIRED') {
          setNeedOtp(true);
          setError('');
          return;
        }
        if (err instanceof ApiError && err.code === 'MFA_INVALID') setOtp('');
        setError(errorMessage(err));
      })
      .finally(() => setLoading(false));
  };

  return (
    <>
      <AuthHeading title="Đăng nhập" sub="Tiếp tục lộ trình bạn đang học." />
      <SocialButtons />
      <OrDivider label="hoặc đăng nhập bằng email" />
      {error && <FormError>{error}</FormError>}
      <form onSubmit={submit} className="space-y-4" noValidate>
        <TextField label="Email" type="email" value={email} onChange={(e) => { setEmail(e.target.value); setNeedOtp(false); setOtp(''); }} placeholder="ban@email.com" autoComplete="email" autoFocus />
        <TextField
          label="Mật khẩu"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          labelAside={
            <Link to="/auth/forgot-password" className={`text-[13px] ${textLink}`}>
              Quên mật khẩu?
            </Link>
          }
        />
        {needOtp && (
          <TextField
            label="Mã xác thực 2 lớp"
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="6 số trong Google / Microsoft Authenticator"
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
          />
        )}
        <Checkbox checked={remember} onChange={setRemember} label="Ghi nhớ trên thiết bị này" />
        <div className="pt-1">
          <SubmitButton loading={loading}>Đăng nhập</SubmitButton>
        </div>
      </form>
      <p className="mt-8 text-sm text-slate-600 lg:hidden">
        Chưa có tài khoản?{' '}
        <Link to="/auth/register" className={textLink}>
          Đăng ký miễn phí
        </Link>
      </p>
    </>
  );
};
