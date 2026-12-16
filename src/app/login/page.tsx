'use client';

import { useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { login, signup } from './action';
import { Lock, Mail, ArrowLeft, Sparkles, AlertCircle, CheckCircle2 } from 'lucide-react';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const errorMessage = searchParams.get('error');
  const successMessage = searchParams.get('message');

  const [isLoginMode, setIsLoginMode] = useState(true);
  const [isNavigatingHome, setIsNavigatingHome] = useState(false);

  const handleBackToHome = () => {
    setIsNavigatingHome(true);
    router.push('/');
  };

  return (
    <div className="max-w-md w-full bg-neutral-900 border border-neutral-800 p-8 rounded-3xl shadow-2xl space-y-8 relative z-10">

      {/* Geri Dön Butonu */}
      <button
        type="button"
        onClick={handleBackToHome}
        disabled={isNavigatingHome}
        className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-neutral-400 hover:text-amber-400 transition-colors cursor-pointer disabled:opacity-50"
      >
        <ArrowLeft className="w-4 h-4" />
        {isNavigatingHome ? 'Yönlendiriliyor...' : 'Anasayfaya Dön'}
      </button>

      {/* Başlık ve Logo */}
      <div className="text-center space-y-2">
        <span className="font-serif text-2xl font-bold tracking-wider text-amber-500">C &amp; R STUDIO</span>
        <h1 className="text-lg font-serif font-bold text-white">
          {isLoginMode ? 'Hesabınıza Giriş Yapın' : 'Aramıza Katılın'}
        </h1>
        <p className="text-xs text-neutral-400">
          {isLoginMode ? 'Randevularınızı yönetmek için giriş yapın.' : 'Yeni bir hesap oluşturarak hemen randevu alın.'}
        </p>
      </div>

      {/* Hata ve Bilgi Mesajı Alanı */}
      {errorMessage && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-400 p-4 rounded-2xl flex items-center gap-3 text-xs">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {successMessage && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 p-4 rounded-2xl flex items-center gap-3 text-xs">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* Form Alanı */}
      <form action={isLoginMode ? login : signup} className="space-y-5">

        <div className="space-y-1.5">
          <label className="text-[10px] uppercase tracking-widest text-neutral-400 font-bold">E-posta Adresi</label>
          <div className="relative">
            <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-500" />
            <input
              name="email"
              type="email"
              required
              placeholder="ornek@email.com"
              className="w-full bg-black border border-neutral-800 rounded-2xl px-4 py-3.5 pl-11 text-xs text-white placeholder-neutral-600 focus:outline-none focus:border-amber-500 transition-colors"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-[10px] uppercase tracking-widest text-neutral-400 font-bold">Şifre</label>
          <div className="relative">
            <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-500" />
            <input
              name="password"
              type="password"
              required
              placeholder="••••••••"
              className="w-full bg-black border border-neutral-800 rounded-2xl px-4 py-3.5 pl-11 text-xs text-white placeholder-neutral-600 focus:outline-none focus:border-amber-500 transition-colors"
            />
          </div>
        </div>

        <button
          type="submit"
          className="w-full py-4 rounded-2xl bg-amber-500 text-black font-bold text-xs uppercase tracking-wider hover:bg-amber-400 transition-all shadow-lg shadow-amber-500/20 cursor-pointer flex items-center justify-center gap-2"
        >
          <Sparkles className="w-4 h-4" />
          {isLoginMode ? 'Giriş Yap' : 'Kayıt Ol'}
        </button>

      </form>

      {/* Mod Değiştirme */}
      <div className="text-center pt-2 border-t border-neutral-800">
        <button
          type="button"
          onClick={() => setIsLoginMode(!isLoginMode)}
          className="text-xs text-neutral-400 hover:text-amber-400 transition-colors cursor-pointer"
        >
          {isLoginMode ? 'Hesabınız yok mu? Kayıt olun' : 'Zaten hesabınız var mı? Giriş yapın'}
        </button>
      </div>

    </div>
  );
}

export default function LoginPage() {
  return (
    <main className="min-h-screen bg-black text-white flex items-center justify-center px-4 py-20 relative overflow-hidden">
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
      <Suspense fallback={<div className="text-xs text-neutral-500">Yükleniyor...</div>}>
        <LoginForm />
      </Suspense>
    </main>
  );
}