'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { Menu, X } from 'lucide-react';
import ProfileMenu from '@/app/components/ProfileMenu';

export default function Navbar() {
  const [user, setUser] = useState(null);
  const [fullName, setFullName] = useState('');
  const [loading, setLoading] = useState(true);
  const [mobileMenu, setMobileMenu] = useState(false);

 useEffect(() => {
  const supabase = createClient();
  let active = true;

  // Mevcut oturumu kontrol et
  async function getUser() {
    try {
      const {
        data: { session },
        error,
      } = await supabase.auth.getSession();

      if (error) {
        console.error('Oturum kontrolü:', error);
      }

      if (!active) return;

      const currentUser = session?.user ?? null;

      setUser(currentUser);

      setFullName(
        currentUser?.user_metadata?.full_name ||
        currentUser?.user_metadata?.name ||
        ''
      );

    } catch (error) {
      console.error('Oturum hatası:', error);

      if (active) {
        setUser(null);
        setFullName('');
      }

    } finally {
      if (active) {
        setLoading(false);
      }
    }
  }

  getUser();

  // Giriş ve çıkış işlemlerini takip et
  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange(
    (event, session) => {
      if (!active) return;

      const currentUser = session?.user ?? null;

      setUser(currentUser);

      setFullName(
        currentUser?.user_metadata?.full_name ||
        currentUser?.user_metadata?.name ||
        ''
      );

      setLoading(false);
    }
  );

  return () => {
    active = false;
    subscription.unsubscribe();
  };
}, []);

  // Menü bağlantıları
  const navLinks = [
    {
      name: 'Anasayfa',
      href: '/',
    },
    {
      name: 'Hizmetler',
      href: '/#services',
    },
    {
      name: 'Galeri',
      href: '/#gallery',
    },
    {
      name: 'Randevu Al',
      href: '/#booking',
    },
  ];

  return (
    <header className="fixed top-0 left-0 w-full z-50 bg-black/90 backdrop-blur-md border-b border-amber-500/20">

      <nav className="max-w-7xl mx-auto px-5 h-20 flex items-center justify-between">

        {/* LOGO */}

        <Link
          href="/"
          onClick={() => setMobileMenu(false)}
          className="font-serif text-xl md:text-2xl font-bold tracking-widest text-amber-500"
        >
          C &amp; R STUDIO
        </Link>

        {/* MASAÜSTÜ MENÜ */}

        <div className="hidden md:flex items-center gap-8">

          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-neutral-300 hover:text-amber-400 transition-colors"
            >
              {link.name}
            </Link>
          ))}

        </div>

        {/* KULLANICI İŞLEMLERİ */}

        <div className="hidden md:flex items-center gap-4">

          {loading ? (

            <span className="text-xs text-neutral-400">
              Yükleniyor...
            </span>

          ) : user ? (

            <ProfileMenu
              user={user}
              fullName={fullName}
            />

          ) : (

            <Link
              href="/login"
              className="px-5 py-2.5 rounded-full bg-amber-500 text-black text-xs font-bold hover:bg-amber-400 transition-all"
            >
              Giriş Yap
            </Link>

          )}

        </div>

        {/* MOBİL MENÜ BUTONU */}

        <button
          type="button"
          onClick={() => setMobileMenu(!mobileMenu)}
          aria-label="Mobil menüyü aç veya kapat"
          aria-expanded={mobileMenu}
          className="md:hidden text-amber-500 cursor-pointer"
        >

          {mobileMenu ? (
            <X size={28} />
          ) : (
            <Menu size={28} />
          )}

        </button>

      </nav>

      {/* MOBİL MENÜ */}

      {mobileMenu && (

        <div className="md:hidden bg-black border-t border-neutral-800 px-6 py-6 space-y-5">

          {navLinks.map((link) => (

            <Link
              key={link.href}
              href={link.href}
              onClick={() => setMobileMenu(false)}
              className="block text-sm text-neutral-300 hover:text-amber-400 transition-colors"
            >
              {link.name}
            </Link>

          ))}

          <div className="border-t border-neutral-800 pt-5">

            {loading ? (

              <p className="text-sm text-neutral-400">
                Yükleniyor...
              </p>

            ) : user ? (

              <ProfileMenu
                user={user}
                fullName={fullName}
              />

            ) : (

              <Link
                href="/login"
                onClick={() => setMobileMenu(false)}
                className="block text-center px-5 py-3 rounded-xl bg-amber-500 text-black text-sm font-bold hover:bg-amber-400 transition-all"
              >
                Giriş Yap
              </Link>

            )}

          </div>

        </div>

      )}

    </header>
  );
}