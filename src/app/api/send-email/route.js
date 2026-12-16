import crypto from 'crypto';
import nodemailer from 'nodemailer';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';

function resolveSiteUrl(request) {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  const isLocal = (url) =>
    !url || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(url);

  if (configured && !isLocal(configured)) {
    return configured.replace(/\/+$/, '');
  }

  const forwardedHost = request.headers.get('x-forwarded-host');
  const host = forwardedHost || request.headers.get('host');
  if (host && !/^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host)) {
    const proto = request.headers.get('x-forwarded-proto') || 'http';
    return `${proto}://${host}`;
  }

  return (configured || 'http://localhost:3000').replace(/\/+$/, '');
}

function signConfirmParams(appointmentId, email) {
  const secret =
    process.env.CONFIRM_TOKEN_SECRET ||
    process.env.GMAIL_APP_PASSWORD ||
    process.env.RESEND_API_KEY ||
    '';
  if (!secret) return '';
  return crypto
    .createHmac('sha256', secret)
    .update(`${appointmentId}:${email}`)
    .digest('hex');
}

function escapeHtml(value) {
  return String(value ?? '').replace(
    /[&<>"']/g,
    (char) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    })[char]
  );
}

function resolveFromAddress(gmailUser, rawFrom) {
  const fallback = `C & R Studio <${gmailUser}>`;
  if (!rawFrom || !rawFrom.trim()) return fallback;

  const trimmed = rawFrom.trim();
  const match = trimmed.match(/<([^>]+)>/);
  const emailPart = match ? match[1].trim() : trimmed;

  // Gmail SMTP çoğu zaman farklı bir domainden doğrudan "From" kullanımını reddeder
  if (emailPart.toLowerCase() !== gmailUser.toLowerCase()) {
    const displayName = match
      ? trimmed.replace(/<[^>]+>/, '').replace(/^["']|["']$/g, '').trim()
      : 'C & R Studio';
    return `${displayName || 'C & R Studio'} <${gmailUser}>`;
  }

  return trimmed;
}

export async function POST(request) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user || !user.email) {
      return Response.json(
        { error: 'Oturum bulunamadı.' },
        { status: 401 }
      );
    }

    const { appointmentId } = await request.json();

    if (!appointmentId) {
      return Response.json(
        { error: 'Randevu bulunamadı.' },
        { status: 400 }
      );
    }

    const { data: appointment, error } = await supabase
      .from('appointments')
      .select(`
        id,
        appointment_date,
        start_time,
        end_time,
        status,
        notes,
        created_at,
        services (
          name,
          price,
          duration_minutes
        ),
        staff (
          full_name
        )
      `)
      .eq('id', appointmentId)
      .eq('user_id', user.id)
      .single();

    if (error || !appointment) {
      return Response.json(
        { error: 'Randevu bulunamadı.' },
        { status: 404 }
      );
    }

    const age = Date.now() - new Date(appointment.created_at).getTime();

    if (
      !Number.isFinite(age) ||
      age < 0 ||
      age > 15 * 60 * 1000 ||
      appointment.status !== 'pending'
    ) {
      return Response.json(
        { error: 'Bildirim gönderilemez.' },
        { status: 400 }
      );
    }

    const gmailUser = process.env.GMAIL_USER?.trim();
    const gmailPass = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, '').trim();

    if (!gmailUser || !gmailPass) {
      console.error('GMAIL_USER veya GMAIL_APP_PASSWORD eksik.');
      return Response.json(
        { error: 'E-posta yapılandırması eksik.' },
        { status: 500 }
      );
    }

    const transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: {
        user: gmailUser,
        pass: gmailPass,
      },
    });

    const from = resolveFromAddress(gmailUser, process.env.EMAIL_FROM);
    const salonEmail = (process.env.SALON_EMAIL || gmailUser).trim();

    const service = Array.isArray(appointment.services)
      ? appointment.services[0]
      : appointment.services;

    const staff = Array.isArray(appointment.staff)
      ? appointment.staff[0]
      : appointment.staff;

    const date = appointment.appointment_date.split('-').reverse().join('.');
    const startTime = appointment.start_time.slice(0, 5);
    const endTime = appointment.end_time.slice(0, 5);

    const details = `
Hizmet: ${service?.name ?? '-'}
Uzman: ${staff?.full_name ?? '-'}
Tarih: ${date}
Saat: ${startTime} - ${endTime}
Süre: ${service?.duration_minutes ?? '-'} dakika
Ücret: ${service?.price ?? '-'} TL
Durum: Onay Bekliyor
Not: ${appointment.notes || '-'}
    `;

    const siteUrl = resolveSiteUrl(request);
    const confirmUrl = new URL('/api/appointments/confirm', siteUrl);
    confirmUrl.searchParams.set('id', appointment.id);
    confirmUrl.searchParams.set('email', user.email);
    const sig = signConfirmParams(appointment.id, user.email);
    if (sig) {
      confirmUrl.searchParams.set('sig', sig);
    }

    // MÜŞTERİYE E-POSTA
    let customerSent = false;
    try {
      await transporter.sendMail({
        from,
        to: user.email,
        subject: 'C & R Studio - Randevu Talebiniz Alındı',
        text: `
Merhaba,

Randevu talebiniz başarıyla alınmıştır.

${details}

Randevunuz salon yönetiminin onayını beklemektedir.

C & R STUDIO
        `,
        html: `
          <div style="background:#111;color:white;padding:30px;border-radius:15px;font-family:Arial;">
            <h2 style="color:#f59e0b;">C &amp; R STUDIO</h2>
            <h3>Randevu Talebiniz Alındı</h3>
            <pre style="white-space:pre-wrap;font-family:Arial;line-height:1.8;">${escapeHtml(details)}</pre>
            <p style="color:#f59e0b;">Randevunuz onay beklemektedir.</p>
            <p>Onaylandığında tekrar bilgilendirileceksiniz.</p>
          </div>
        `,
      });
      customerSent = true;
    } catch (customerError) {
      console.error('Müşteri mail hatası:', customerError);
    }

    // SALON YÖNETİMİNE E-POSTA
    let salonSent = false;
    if (salonEmail) {
      try {
        await transporter.sendMail({
          from,
          to: salonEmail,
          subject: 'Yeni Randevu Talebi - C & R Studio',
          text: `
Yeni bir randevu oluşturuldu.

Müşteri: ${user.email}

${details}

Randevuyu incelemek ve onaylamak için:

${confirmUrl.toString()}
          `,
          html: `
            <div style="background:#111;color:white;padding:30px;border-radius:15px;font-family:Arial;">
              <h2 style="color:#f59e0b;">C &amp; R STUDIO</h2>
              <h3>Yeni Randevu Talebi</h3>
              <p>Müşteri: ${escapeHtml(user.email)}</p>
              <pre style="white-space:pre-wrap;font-family:Arial;line-height:1.8;">${escapeHtml(details)}</pre>
              <a
                href="${escapeHtml(confirmUrl.toString())}"
                style="display:inline-block;background:#f59e0b;color:black;padding:14px 25px;border-radius:10px;text-decoration:none;font-weight:bold;"
              >
                Randevuyu Onayla
              </a>
            </div>
          `,
        });
        salonSent = true;
      } catch (salonError) {
        console.error('Salon mail hatası:', salonError);
      }
    }

    return Response.json({
      customerSent,
      salonSent,
    });
  } catch (error) {
    console.error('Bildirim hatası:', error.message);

    return Response.json(
      { error: 'Bildirim gönderilemedi.' },
      { status: 500 }
    );
  }
}