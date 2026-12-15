import React, { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';

interface AuthGateProps {
  googleEnabled?: boolean;
  passcodeEnabled?: boolean;
  onAuthenticated: () => void;
}

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  unauthorized: '此 Google 帳號不在允許白名單內',
  invalid_state: '登入驗證已過期，請再試一次',
  not_configured: '伺服器尚未設定 Google OAuth',
  token_exchange_failed: 'Google 授權驗證失敗，請重試',
  missing_token: '無法取得 Google 授權憑證',
  userinfo_failed: '無法讀取 Google 帳號資訊',
  oauth_error: 'Google 登入發生錯誤，請稍後再試',
};

export const AuthGate: React.FC<AuthGateProps> = ({
  googleEnabled = false,
  passcodeEnabled = true,
  onAuthenticated,
}) => {
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const errKey = params.get('auth_error');
    if (errKey) {
      setError(AUTH_ERROR_MESSAGES[errKey] || '登入失敗，請再試一次');
      params.delete('auth_error');
      const nextSearch = params.toString();
      const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error || '驗證失敗');
      } else {
        onAuthenticated();
      }
    } catch {
      setError('無法連線至驗證伺服器');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-[#f5f4f2] p-6">
      <div className="shadow-embedded w-full max-w-xs rounded-xl bg-white p-6 text-center">
        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-[#f5f4f2] text-[#8a2233]">
          <Lock className="h-5 w-5" />
        </div>
        <h1 className="font-serif-display mt-3 text-xl font-medium text-[#17161a]">Trip Pocket</h1>
        <p className="mt-1 text-xs text-[#6b6a72]">登入個人帳號以存取與同步行程</p>

        {googleEnabled && (
          <a
            href="/api/auth/google"
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg border border-[#e3e1dd] bg-white px-4 py-2.5 text-sm font-medium text-[#17161a] shadow-sm transition-colors hover:bg-[#f9f8f6]"
          >
            <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            <span>使用 Google 帳號登入</span>
          </a>
        )}

        {googleEnabled && passcodeEnabled && (
          <div className="my-4 flex items-center gap-2 text-[11px] text-[#6b6a72]">
            <div className="h-px flex-1 bg-[#e3e1dd]" />
            <span>或使用存取密碼</span>
            <div className="h-px flex-1 bg-[#e3e1dd]" />
          </div>
        )}

        {passcodeEnabled && (
          <form onSubmit={handleSubmit}>
            <input
              type="password"
              autoComplete="off"
              data-form-type="other"
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder="存取密碼"
              className={`${googleEnabled ? '' : 'mt-4 '}w-full rounded-lg border border-[#e3e1dd] bg-[#f9f8f6] px-3 py-2 text-center text-sm focus:border-[#8a2233] focus:outline-none`}
            />

            <button
              type="submit"
              disabled={loading || !passcode}
              className="mt-3 w-full rounded-lg bg-[#8a2233] py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              {loading ? '驗證中...' : '進入'}
            </button>
          </form>
        )}

        {error && <p className="mt-3 text-xs text-[#8a2233]">{error}</p>}
      </div>
    </div>
  );
};
