'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, RotateCcw, Home } from 'lucide-react';

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="min-h-screen bg-black text-white flex items-center justify-center px-4">
      <div className="max-w-md w-full bg-neutral-900 border border-neutral-800 p-8 rounded-3xl text-center space-y-6 shadow-2xl">
        
        <div className="w-16 h-16 bg-red-500/10 border border-red-500/20 text-red-500 rounded-2xl flex items-center justify-center mx-auto">
          <AlertTriangle className="w-8 h-8" />
        </div>

        <div className="space-y-2">
          <h1 className="text-xl font-serif font-bold text-white">Bir Hata Oluştu</h1>
          <p className="text-xs text-neutral-400 leading-relaxed">
            İşleminiz sırasında beklenmeyen teknik bir sorunla karşılaştık. Lütfen tekrar deneyin veya ana sayfaya dönün.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <button
            onClick={() => reset()}
            type="button"
            className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl bg-amber-500 text-black font-bold text-xs uppercase tracking-wider hover:bg-amber-400 transition-all cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" /> Tekrar Dene
          </button>
          
          <Link
            href="/"
            className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl bg-neutral-800 text-neutral-300 font-bold text-xs uppercase tracking-wider hover:bg-neutral-700 transition-all cursor-pointer"
          >
            <Home className="w-4 h-4" /> Anasayfa
          </Link>
        </div>

      </div>
    </main>
  );
}