import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';

import {
  ArrowLeft,
  Calendar,
  Clock,
  Sparkles,
  User,
} from 'lucide-react';

export default async function AppointmentsPage() {
  const supabase = await createClient();

  // Kullanıcı kontrolü
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  // Kullanıcının randevularını getir
  const { data: appointments, error } = await supabase
    .from('appointments')
    .select(`
      id,
      appointment_date,
      start_time,
      end_time,
      status,
      notes,
      services (
        name,
        price,
        duration_minutes
      ),
      staff (
        full_name
      )
    `)
    .eq('user_id', user.id)
    .order('appointment_date', { ascending: false })
    .order('start_time', { ascending: false });

  // Randevu durumları
  const statusLabels = {
    pending: 'Onay Bekliyor',
    confirmed: 'Onaylandı',
    cancelled: 'İptal Edildi',
    completed: 'Tamamlandı',
  };

  const statusColors = {
    pending: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
    confirmed: 'bg-green-500/10 text-green-400 border-green-500/30',
    cancelled: 'bg-red-500/10 text-red-400 border-red-500/30',
    completed: 'bg-blue-500/10 text-blue-400 border-blue-500/30',
  };

  return (
    <main className="min-h-screen bg-black text-white px-4 py-16">

      <div className="max-w-3xl mx-auto space-y-8">

        {/* Üst bölüm */}

        <div className="flex items-center justify-between">

          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-neutral-400 hover:text-amber-400 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Anasayfaya Dön
          </Link>

          <span className="font-serif text-sm font-bold tracking-wider text-amber-500">
            C &amp; R STUDIO
          </span>

        </div>

        {/* Sayfa başlığı */}

        <div className="space-y-2">

          <h1 className="text-3xl font-serif font-bold text-white">
            Randevularım
          </h1>

          <p className="text-sm text-neutral-400">
            Geçmiş ve yaklaşan tüm salon randevularınızı
            buradan görüntüleyebilirsiniz.
          </p>

        </div>

        {/* Hata kontrolü */}

        {error ? (

          <div className="bg-red-500/10 border border-red-500/30 rounded-2xl p-6 text-center">

            <p className="text-red-400">
              Randevular yüklenirken bir hata oluştu.
            </p>

          </div>

        ) : !appointments || appointments.length === 0 ? (

          /* Randevu bulunamadığında */

          <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-10 text-center space-y-4">

            <Sparkles className="w-10 h-10 text-amber-500 mx-auto" />

            <p className="text-sm text-neutral-300">
              Henüz kayıtlı bir randevunuz bulunmuyor.
            </p>

            <Link
              href="/#booking"
              className="inline-block px-6 py-3 rounded-2xl bg-amber-500 text-black font-bold text-xs uppercase tracking-wider hover:bg-amber-400 transition-all"
            >
              Hemen Randevu Al
            </Link>

          </div>

        ) : (

          /* Randevu listesi */

          <div className="space-y-4">

            {appointments.map((item) => {

              const serviceInfo = Array.isArray(item.services)
                ? item.services[0]
                : item.services;

              const staffInfo = Array.isArray(item.staff)
                ? item.staff[0]
                : item.staff;

              return (

                <div
                  key={item.id}
                  className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 space-y-4"
                >

                  {/* Hizmet ve durum */}

                  <div className="flex flex-wrap items-center justify-between gap-3">

                    <h2 className="text-lg font-semibold text-white">
                      {serviceInfo?.name ?? 'Salon Hizmeti'}
                    </h2>

                    <span
                      className={`px-3 py-1 rounded-full text-xs font-bold border ${
                        statusColors[item.status] ||
                        'bg-neutral-800 text-neutral-300 border-neutral-700'
                      }`}
                    >
                      {statusLabels[item.status] ||
                        item.status ||
                        'Belirtilmedi'}
                    </span>

                  </div>

                  {/* Uzman */}

                  {staffInfo?.full_name && (

                    <div className="flex items-center gap-2 text-sm text-neutral-300">

                      <User className="w-4 h-4 text-amber-500" />

                      Uzman: {staffInfo.full_name}

                    </div>

                  )}

                  {/* Tarih */}

                  <div className="flex items-center gap-2 text-sm text-neutral-300">

                    <Calendar className="w-4 h-4 text-amber-500" />

                    {item.appointment_date
                      ?.split('-')
                      .reverse()
                      .join('.')}

                  </div>

                  {/* Saat */}

                  <div className="flex items-center gap-2 text-sm text-neutral-300">

                    <Clock className="w-4 h-4 text-amber-500" />

                    {item.start_time?.slice(0, 5)}

                    {item.end_time
                      ? ` - ${item.end_time.slice(0, 5)}`
                      : ''}

                  </div>

                  {/* Hizmet süresi */}

                  {serviceInfo?.duration_minutes != null && (

                    <p className="text-sm text-neutral-400">

                      Süre: {serviceInfo.duration_minutes} dakika

                    </p>

                  )}

                  {/* Randevu notu */}

                  {item.notes && (

                    <div className="bg-black/40 rounded-xl p-3">

                      <p className="text-xs text-neutral-400 mb-1">
                        Randevu Notu
                      </p>

                      <p className="text-sm text-neutral-200">
                        {item.notes}
                      </p>

                    </div>

                  )}

                  {/* Fiyat */}

                  {serviceInfo?.price != null && (

                    <div className="flex justify-between items-center border-t border-neutral-800 pt-4">

                      <span className="text-sm text-neutral-400">
                        Hizmet Ücreti
                      </span>

                      <span className="text-xl font-bold text-amber-500">
                        {Number(serviceInfo.price).toLocaleString('tr-TR')} ₺
                      </span>

                    </div>

                  )}

                </div>

              );

            })}

          </div>

        )}

        {/* Yeni randevu butonu */}

        <Link
          href="/#booking"
          className="block w-full text-center bg-amber-500 hover:bg-amber-400 text-black font-bold py-4 rounded-xl transition-all"
        >
          Yeni Randevu Al
        </Link>

      </div>

    </main>
  );
}