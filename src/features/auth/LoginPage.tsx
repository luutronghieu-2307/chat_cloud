'use client';

import { Cloud, Lock, LogIn, ShieldCheck } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ErrorBanner } from '@/components/ErrorBanner';
import { LoadingSpinner } from '@/components/LoadingSpinner';
import { APP_NAME } from '@/config/env.config';
import { AUTH_ROUTES } from './auth.config';
import { useAuth } from './auth.hook';

/**
 * Single-owner Google sign-in screen for Personal Cloud Chat.
 */
export function LoginPage() {
  const router = useRouter();
  const { user, loading, error, isConfigured, login, clearError } = useAuth();
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && user) {
      router.replace(AUTH_ROUTES.home);
    }
  }, [loading, router, user]);

  const handleLoginClick = async () => {
    setSubmitting(true);
    await login();
    setSubmitting(false);
  };

  return (
    <main className="flex min-h-dvh items-center justify-center bg-gradient-to-br from-slate-100 via-blue-50 to-indigo-100 p-4 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      <section className="w-full max-w-md rounded-3xl border border-slate-200/80 bg-white/95 p-7 shadow-xl backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-lg shadow-blue-600/25">
            <Cloud className="h-8 w-8" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {APP_NAME}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Cloud cá nhân đồng bộ PC &amp; điện thoại, lưu trữ trực tiếp trên Google Drive.
          </p>
        </div>

        {!isConfigured ? (
          <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
            Chưa phát hiện biến môi trường Supabase trong <code>.env.local</code>. Hãy điền
            <code> NEXT_PUBLIC_SUPABASE_URL</code> và <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> trước khi đăng nhập.
          </div>
        ) : null}

        {error ? (
          <div className="mb-4">
            <ErrorBanner message={error} onDismiss={clearError} />
          </div>
        ) : null}

        {loading ? (
          <div className="flex justify-center py-4">
            <LoadingSpinner label="Đang kiểm tra phiên đăng nhập..." />
          </div>
        ) : (
          <button
            type="button"
            disabled={submitting || !isConfigured}
            onClick={handleLoginClick}
            className="flex w-full items-center justify-center gap-2.5 rounded-2xl bg-blue-600 px-5 py-3.5 text-sm font-semibold text-white shadow-md shadow-blue-600/20 transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <LogIn className="h-4 w-4" />
            <span>{submitting ? 'Đang chuyển tới Google...' : 'Đăng nhập bằng Google'}</span>
          </button>
        )}

        <div className="mt-6 space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <p className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>Chỉ cấp quyền <code>drive.file</code> cho thư mục riêng của ứng dụng.</span>
          </p>
          <p className="flex items-center gap-2">
            <Lock className="h-4 w-4 shrink-0 text-blue-600" />
            <span>Khóa bảo mật 1 chủ sở hữu qua Supabase Row Level Security (RLS).</span>
          </p>
        </div>
      </section>
    </main>
  );
}

