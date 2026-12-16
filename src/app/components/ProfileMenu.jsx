'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

import {
  Calendar,
  LogOut,
  ChevronDown,
  Home,
} from 'lucide-react';

export default function ProfileMenu({ user, fullName }) {
  const router = useRouter();

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const menuRef = useRef(null);

  // Menü dışına tıklandığında kapat
  useEffect(() => {
    function handleOutsideClick(e) {
      if (
        menuRef.current &&
        !menuRef.current.contains(e.target)
      ) {
        setOpen(false);
      }
    }

    function handleEscape(e) {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    }

    document.addEventListener(
      'mousedown',
      handleOutsideClick
    );

    document.addEventListener(
      'keydown',
      handleEscape
    );

    return () => {
      document.removeEventListener(
        'mousedown',
        handleOutsideClick
      );

      document.removeEventListener(
        'keydown',
        handleEscape
      );
    };
  }, []);

  // Çıkış yapma işlemi
  async function handleSignOut() {
    if (loading) return;

    setLoading(true);
    setError('');

    try {
      const supabase = createClient();

      const { error } = await supabase.auth.signOut();

      if (error) {
        throw error;
      }

      setOpen(false);

      router.replace('/');
      router.refresh();

    } catch (err) {
      console.error('Çıkış hatası:', err);

      setError(
        'Çıkış yapılırken bir hata oluştu.'
      );

    } finally {
      setLoading(false);
    }
  }

  // Kullanıcının görünen adı
  const labelName =
    fullName?.trim() ||
    user?.email?.split('@')[0] ||
    'Profilim';

  return (
    <div className="relative" ref={menuRef}>

      {/* Profil butonu */}

      <button
        type="button"
        onClick={() => {
          setOpen((prev) => !prev);
          setError('');
        }}
        aria-expanded={open}
        aria-label="Profil menüsünü aç veya kapat"
        className="flex items-center gap-2.5 px-4 py-2 rounded-full bg-black/70 border border-amber-500/40 hover:border-amber-400 text-xs font-semibold text-white transition-all cursor-pointer"
      >

        <span className="w-6 h-6 rounded-full bg-amber-500 text-black font-bold flex items-center justify-center text-[11px] uppercase">
          {labelName.charAt(0)}
        </span>

        <span className="max-w-[130px] truncate">
          {labelName}
        </span>

        <ChevronDown
          className={`w-4 h-4 text-amber-400 transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />

      </button>

      {/* Açılır profil menüsü */}

      {open && (

        <div className="absolute right-0 mt-3 w-56 rounded-2xl bg-neutral-950/95 backdrop-blur-md border border-neutral-800 shadow-2xl py-2 z-50">

          {/* Kullanıcı bilgileri */}

          <div className="px-4 py-2.5 border-b border-neutral-800">

            <p className="text-xs font-semibold text-white truncate">
              {labelName}
            </p>

            <p className="text-[11px] text-neutral-400 truncate">
              {user?.email}
            </p>

          </div>

          {/* Ana sayfa */}

          <Link
            href="/"
            onClick={() => setOpen(false)}
            className="flex items-center gap-3 px-4 py-2.5 text-xs text-neutral-200 hover:bg-neutral-900 hover:text-amber-400 transition-colors"
          >

            <Home className="w-4 h-4 text-amber-500" />

            Anasayfa

          </Link>

          {/* Randevularım */}

          <Link
            href="/appointments"
            onClick={() => setOpen(false)}
            className="flex items-center gap-3 px-4 py-2.5 text-xs text-neutral-200 hover:bg-neutral-900 hover:text-amber-400 transition-colors"
          >

            <Calendar className="w-4 h-4 text-amber-500" />

            Randevularım

          </Link>

          <div className="my-1 border-t border-neutral-800" />

          {/* Çıkış yap */}

          <button
            type="button"
            onClick={handleSignOut}
            disabled={loading}
            className="w-full flex items-center gap-3 px-4 py-2.5 text-xs text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer text-left disabled:opacity-50 disabled:cursor-not-allowed"
          >

            <LogOut className="w-4 h-4" />

            {loading
              ? 'Çıkış yapılıyor...'
              : 'Çıkış Yap'}

          </button>

          {/* Hata mesajı */}

          {error && (

            <p
              role="alert"
              className="px-4 py-2 text-[11px] text-red-400"
            >
              {error}
            </p>

          )}

        </div>

      )}

    </div>
  );
}