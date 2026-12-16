'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

import {
  CalendarDays,
  Clock,
  User,
  Scissors,
  CheckCircle,
} from 'lucide-react';

function formatTime(minutes) {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;

  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

function getToday() {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Istanbul',
  }).format(new Date());
}

export default function Appointment() {
  const router = useRouter();

  const [supabase] = useState(() => createClient());

  const [services, setServices] = useState([]);
  const [staff, setStaff] = useState([]);

  const [serviceId, setServiceId] = useState('');
  const [staffId, setStaffId] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [notes, setNotes] = useState('');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [warning, setWarning] = useState('');
  const [success, setSuccess] = useState(false);

  // Hizmetleri ve personelleri getir

  useEffect(() => {
    async function fetchData() {
      try {
        const [servicesResult, staffResult] =
          await Promise.all([
            supabase
              .from('services')
              .select('id, name, category, price, duration_minutes')
              .order('name'),

            supabase
              .from('staff')
              .select('id, full_name, specialty')
              .eq('is_active', true)
              .order('full_name'),
          ]);

        if (servicesResult.error) {
          throw servicesResult.error;
        }

        if (staffResult.error) {
          throw staffResult.error;
        }

        setServices(servicesResult.data || []);
        setStaff(staffResult.data || []);

      } catch (err) {
        console.error(err);

        setError(
          'Hizmetler veya personeller yüklenemedi.'
        );

      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, [supabase]);

  // Seçilen hizmet

  const selectedService = services.find(
    (item) => item.id === serviceId
  );

  // Saat seçeneklerini oluştur

  const timeSlots = [];

  const openingTime = 9 * 60;
  const closingTime = 20 * 60;

  const duration = Number(
    selectedService?.duration_minutes || 0
  );

  if (duration > 0) {
    for (
      let minute = openingTime;
      minute + duration <= closingTime;
      minute += 30
    ) {
      timeSlots.push(formatTime(minute));
    }
  }

  // Geçmiş saatleri filtrele

  const currentTime = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Istanbul',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date());

  const availableTimes = timeSlots.filter(
    (slot) => date !== getToday() || slot > currentTime
  );

  // Randevu oluştur

async function handleSubmit(e) {
  e.preventDefault();

  if (saving) return;

  setError('');
  setWarning('');
  setSuccess(false);

  // Zorunlu alan kontrolü
  if (!serviceId || !staffId || !date || !time) {
    setError('Lütfen tüm zorunlu alanları doldurun.');
    return;
  }

  // Tarih ve saat kontrolü
  if (
    date < getToday() ||
    !availableTimes.includes(time)
  ) {
    setError('Lütfen geçerli bir tarih ve saat seçin.');
    return;
  }

  setSaving(true);

  try {
    // Kullanıcı bilgilerini getir
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    // Giriş kontrolü
    if (!user) {
      router.push('/login');
      return;
    }

    if (authError) {
      throw authError;
    }

    // Bitiş saatini hesapla
    const [hours, minutes] = time
      .split(':')
      .map(Number);

    const startMinutes = hours * 60 + minutes;

    const endTime = formatTime(
      startMinutes + duration
    );

    // Randevuyu Supabase'e kaydet
    const {
      data: newAppointment,
      error: insertError,
    } = await supabase
      .from('appointments')
      .insert({
        user_id: user.id,
        service_id: serviceId,
        staff_id: staffId,
        appointment_date: date,
        start_time: time,
        end_time: endTime,
        status: 'pending',
        notes: notes.trim() || null,
      })
      .select('id')
      .single();

    if (insertError) {
      throw insertError;
    }

    // E-posta bildirimi gönder
    try {
      const response = await fetch('/api/send-email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          appointmentId: newAppointment.id,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        setWarning(
          'Randevunuz oluşturuldu ancak e-posta bildirimi gönderilemedi.'
        );
      } else if (
        !result.customerSent &&
        !result.salonSent
      ) {
        setWarning(
          'Randevunuz kaydedildi ancak e-posta bildirimleri gönderilemedi.'
        );
      } else if (!result.customerSent) {
        setWarning(
          'Randevunuz salona iletildi ancak müşteri e-postası gönderilemedi.'
        );
      } else if (!result.salonSent) {
        setWarning(
          'Müşteri e-postası gönderildi ancak salon bildirimi gönderilemedi.'
        );
      } else {
        setWarning('');
      }
    } catch {
      setWarning(
        'Randevunuz oluşturuldu ancak e-posta bildirimi gönderilemedi.'
      );
    }

    // Başarılı kayıt
    setSuccess(true);

    // Formu temizle
    setServiceId('');
    setStaffId('');
    setDate('');
    setTime('');
    setNotes('');
  } catch (err) {
    console.error('Randevu hatası:', err?.message || err);

    if (err?.code === '23P01') {
      setError('Seçilen tarih ve saat aralığı dolu. Lütfen başka bir saat seçin.');
    } else {
      setError(err?.message || 'Randevu oluşturulurken bir hata oluştu.');
    }
  } finally {
    setSaving(false);
  }
}

  const inputClass =
    'w-full bg-neutral-900 border border-neutral-700 rounded-xl px-4 py-3 text-white outline-none focus:border-amber-500 transition-colors';

  return (
    <section className="bg-black text-white px-5 py-20">

      <div className="max-w-4xl mx-auto">

        {/* Başlık */}

        <div className="text-center mb-12">

          <CalendarDays className="w-12 h-12 text-amber-500 mx-auto mb-5" />

          <h2 className="text-3xl md:text-4xl font-serif font-bold mb-4">
            Randevu Al
          </h2>

          <p className="text-neutral-400 text-sm">
            C &amp; R Studio ile tarzınızı yeniden keşfedin.
          </p>

        </div>

        {/* Yüklenme */}

        {loading ? (

          <p className="text-center text-neutral-400">
            Hizmetler yükleniyor...
          </p>

        ) : (

          <form
            onSubmit={handleSubmit}
            className="bg-neutral-950 border border-neutral-800 rounded-3xl p-6 md:p-10 space-y-6"
          >

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

              {/* Hizmet seçimi */}

              <div className="space-y-2">

                <label className="flex items-center gap-2 text-sm font-semibold">

                  <Scissors className="w-4 h-4 text-amber-500" />

                  Hizmet Seçiniz

                </label>

                <select
                  required
                  value={serviceId}
                  onChange={(e) => {
                    setServiceId(e.target.value);
                    setTime('');
                  }}
                  className={inputClass}
                >

                  <option value="">
                    Hizmet seçiniz
                  </option>

                  {services.map((service) => (

                    <option
                      key={service.id}
                      value={service.id}
                    >
                      {service.name} - {service.price} ₺
                    </option>

                  ))}

                </select>

              </div>

              {/* Personel seçimi */}

              <div className="space-y-2">

                <label className="flex items-center gap-2 text-sm font-semibold">

                  <User className="w-4 h-4 text-amber-500" />

                  Uzman Seçiniz

                </label>

                <select
                  required
                  value={staffId}
                  onChange={(e) => {
                    setStaffId(e.target.value);
                    setTime('');
                  }}
                  className={inputClass}
                >

                  <option value="">
                    Uzman seçiniz
                  </option>

                  {staff.map((person) => (

                    <option
                      key={person.id}
                      value={person.id}
                    >

                      {person.full_name}

                      {person.specialty
                        ? ` - ${person.specialty}`
                        : ''}

                    </option>

                  ))}

                </select>

              </div>

              {/* Tarih seçimi */}

              <div className="space-y-2">

                <label className="flex items-center gap-2 text-sm font-semibold">

                  <CalendarDays className="w-4 h-4 text-amber-500" />

                  Randevu Tarihi

                </label>

                <input
                  type="date"
                  required
                  min={getToday()}
                  value={date}
                  onChange={(e) => {
                    setDate(e.target.value);
                    setTime('');
                  }}
                  className={inputClass}
                />

              </div>

              {/* Saat seçimi */}

              <div className="space-y-2">

                <label className="flex items-center gap-2 text-sm font-semibold">

                  <Clock className="w-4 h-4 text-amber-500" />

                  Randevu Saati

                </label>

                <select
                  required
                  value={time}
                  disabled={!serviceId || !date}
                  onChange={(e) => setTime(e.target.value)}
                  className={`${inputClass} disabled:opacity-50`}
                >

                  <option value="">
                    Saat seçiniz
                  </option>

                  {availableTimes.map((slot) => (

                    <option key={slot} value={slot}>
                      {slot}
                    </option>

                  ))}

                </select>

              </div>

            </div>

            {/* Randevu notu */}

            <div className="space-y-2">

              <label className="text-sm font-semibold">
                Randevu Notu (İsteğe Bağlı)
              </label>

              <textarea
                rows={4}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Eklemek istediğiniz notlar..."
                className={inputClass}
              />

            </div>

            {/* Hizmet özeti */}

            {selectedService && (

              <div className="bg-amber-500/5 border border-amber-500/30 rounded-2xl p-5">

                <h3 className="text-amber-500 font-bold mb-4">
                  Randevu Özeti
                </h3>

                <div className="flex justify-between mb-3">

                  <span className="text-neutral-400">
                    Hizmet
                  </span>

                  <span>
                    {selectedService.name}
                  </span>

                </div>

                <div className="flex justify-between mb-3">

                  <span className="text-neutral-400">
                    Süre
                  </span>

                  <span>
                    {selectedService.duration_minutes} Dakika
                  </span>

                </div>

                <div className="flex justify-between border-t border-neutral-800 pt-4">

                  <span className="font-semibold">
                    Toplam Tutar
                  </span>

                  <span className="text-xl font-bold text-amber-500">
                    {selectedService.price} ₺
                  </span>

                </div>

              </div>

            )}

            {/* Hata mesajı */}

            {error && (

              <div
                role="alert"
                className="bg-red-500/10 border border-red-500/30 text-red-400 rounded-xl p-4 text-sm"
              >
                {error}
              </div>

            )}

            {warning && (
              <div
                role="status"
                className="bg-amber-500/10 border border-amber-500/30 text-amber-400 rounded-xl p-4 text-sm"
              >
                {warning}
              </div>
            )}

            {/* Başarılı mesajı */}

            {success && (

              <div className="bg-green-500/10 border border-green-500/30 text-green-400 rounded-xl p-4 flex items-center gap-3">

                <CheckCircle className="w-5 h-5" />

                Randevu talebiniz başarıyla oluşturuldu.

              </div>

            )}

            {/* Randevu oluşturma butonu */}

            <button
              type="submit"
              disabled={saving}
              className="w-full bg-amber-500 hover:bg-amber-400 text-black font-bold py-4 rounded-xl transition-all cursor-pointer disabled:opacity-50"
            >

              {saving
                ? 'Randevu Oluşturuluyor...'
                : 'Randevu Oluştur'}

            </button>

          </form>

        )}

      </div>

    </section>
  );
}