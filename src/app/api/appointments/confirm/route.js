import crypto from 'crypto';
import { NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import { createClient as createServerClient } from '@/lib/supabase/server';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';

export const runtime = 'nodejs';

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

function htmlResponse(title, message, isSuccess = true) {
  const accentColor = isSuccess ? '#22c55e' : '#ef4444';
  return new NextResponse(
    `<!DOCTYPE html>
    <html lang="tr">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>${escapeHtml(title)}</title>
      </head>
      <body style="margin:0; background:#09090b; color:#ffffff; font-family:Arial,sans-serif; display:flex; align-items:center; justify-content:center; min-height:100vh; padding:16px;">
        <div style="max-width:440px; width:100%; background:#18181b; border:1px solid #27272a; border-radius:16px; padding:28px; text-align:center;">
          <div style="font-size:12px; letter-spacing:2px; color:#f59e0b; font-weight:bold; margin-bottom:10px;">C &amp; R STUDIO</div>
          <h1 style="margin:0 0 12px; font-size:22px; color:${accentColor};">${escapeHtml(title)}</h1>
          <p style="margin:0 0 24px; font-size:14px; color:#d4d4d8; line-height:1.5;">${escapeHtml(message)}</p>
          <a href="/" style="display:inline-block; background:#f59e0b; color:#000000; text-decoration:none; font-weight:bold; padding:10px 20px; border-radius:10px; font-size:13px;">
            Anasayfaya Dön
          </a>
        </div>
      </body>
    </html>`,
    {
      status: isSuccess ? 200 : 400,
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    }
  );
}

function getSignatureSecrets() {
  const rawSecrets = [
    process.env.CONFIRM_TOKEN_SECRET,
    process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, ''),
    process.env.RESEND_API_KEY,
  ];
  return [...new Set(rawSecrets.map((s) => s?.trim()).filter(Boolean))];
}

function verifyConfirmSignature(appointmentId, email, sig) {
  const secrets = getSignatureSecrets();
  if (!secrets.length || !email || !sig) return false;

  return secrets.some((secret) => {
    const expected = crypto
      .createHmac('sha256', secret)
      .update(`${appointmentId}:${email}`)
      .digest('hex');

    if (expected.length !== sig.length) return false;
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig));
  });
}

function resolveFromAddress(gmailUser, rawFrom) {
  const fallback = `C & R Studio <${gmailUser}>`;
  if (!rawFrom || !rawFrom.trim()) return fallback;

  const trimmed = rawFrom.trim();
  const match = trimmed.match(/<([^>]+)>/);
  const emailPart = match ? match[1].trim() : trimmed;

  if (emailPart.toLowerCase() !== gmailUser.toLowerCase()) {
    const displayName = match
      ? trimmed.replace(/<[^>]+>/, '').replace(/^["']|["']$/g, '').trim()
      : 'C & R Studio';
    return `${displayName || 'C & R Studio'} <${gmailUser}>`;
  }

  return trimmed;
}

async function getAdminOrServerClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (supabaseUrl && serviceRoleKey) {
    return {
      isAdmin: true,
      supabase: createSupabaseClient(supabaseUrl, serviceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      }),
    };
  }

  return {
    isAdmin: false,
    supabase: await createServerClient(),
  };
}

async function resolveCustomerEmail({
  supabase,
  isAdmin,
  appointmentId,
  userId,
  signedEmail,
  sig,
}) {
  if (signedEmail && sig && verifyConfirmSignature(appointmentId, signedEmail, sig)) {
    return signedEmail;
  }

  if (isAdmin && userId) {
    const { data: userData } = await supabase.auth.admin.getUserById(userId);
    if (userData?.user?.email) {
      return userData.user.email;
    }
  }

  if (userId) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('email')
      .eq('id', userId)
      .maybeSingle();

    if (profile?.email) {
      return profile.email;
    }
  }

  return null;
}

async function sendCustomerConfirmedEmail({ email, appointment }) {
  const gmailUser = process.env.GMAIL_USER?.trim();
  const gmailPass = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, '').trim();

  if (!email || !gmailUser || !gmailPass) {
    console.error('Onay maili için alıcı veya Gmail SMTP bilgileri eksik.');
    return false;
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

  const service = Array.isArray(appointment.services)
    ? appointment.services[0]
    : appointment.services;

  const staff = Array.isArray(appointment.staff)
    ? appointment.staff[0]
    : appointment.staff;

  const formattedDate = appointment.appointment_date
    ? appointment.appointment_date.split('-').reverse().join('.')
    : '-';
  const startTime = appointment.start_time?.slice(0, 5) || '-';
  const endTime = appointment.end_time?.slice(0, 5) || '';

  const details = `
Hizmet: ${service?.name ?? '-'}
Uzman: ${staff?.full_name ?? '-'}
Tarih: ${formattedDate}
Saat: ${endTime ? `${startTime} - ${endTime}` : startTime}
Süre: ${service?.duration_minutes ?? '-'} dakika
Ücret: ${service?.price ?? '-'} TL
Durum: Onaylandı
  `;

  try {
    await transporter.sendMail({
      from,
      to: email,
      subject: 'C & R Studio - Randevunuz Onaylandı!',
      text: `Merhaba,\n\nRandevu talebiniz salonumuz tarafından onaylanmıştır.\n${details}\nSizi C & R Studio'da ağırlamaktan mutluluk duyarız.\n\nC & R STUDIO`,
      html: `
        <div style="background:#111;color:white;padding:30px;border-radius:15px;font-family:Arial,sans-serif;max-width:520px;">
          <h2 style="color:#f59e0b;margin-top:0;">C &amp; R STUDIO</h2>
          <h3 style="color:#22c55e;">Randevunuz Onaylandı!</h3>
          <p style="line-height:1.6;color:#e4e4e7;">
            Randevu talebiniz salonumuz tarafından onaylanmıştır. Detaylar aşağıdadır:
          </p>
          <pre style="white-space:pre-wrap;font-family:Arial,sans-serif;line-height:1.8;background:#18181b;padding:16px;border-radius:12px;border:1px solid #27272a;">${escapeHtml(details)}</pre>
          <p style="color:#f59e0b;font-weight:bold;margin-top:24px;">
            Görüşmek üzere!
          </p>
        </div>
      `,
    });

    return true;
  } catch (error) {
    console.error('Müşteri onay maili hatası:', error);
    return false;
  }
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  const signedEmail = searchParams.get('email');
  const sig = searchParams.get('sig');

  if (!id) {
    return htmlResponse('Geçersiz Bağlantı', 'Randevu bilgisi bulunamadı.', false);
  }

  const { supabase, isAdmin } = await getAdminOrServerClient();

  const { data: existing, error: fetchError } = await supabase
    .from('appointments')
    .select(`
      id,
      user_id,
      appointment_date,
      start_time,
      end_time,
      status,
      services (
        name,
        price,
        duration_minutes
      ),
      staff (
        full_name
      )
    `)
    .eq('id', id)
    .single();

  if (fetchError || !existing) {
    console.error('Randevu getirme hatası:', fetchError);
    return htmlResponse(
      'Onay İşlemi Tamamlanamadı',
      'Randevu kaydına erişilemedi veya yetki/RLS kuralı engelledi. Telefondan onay için SUPABASE_SERVICE_ROLE_KEY ayarlı olmalıdır.',
      false
    );
  }

  if (existing.status !== 'confirmed') {
    const { error: updateError } = await supabase
      .from('appointments')
      .update({ status: 'confirmed' })
      .eq('id', id);

    if (updateError) {
      console.error('Randevu onaylama hatası:', updateError);
      return htmlResponse(
        'Onay İşlemi Tamamlanamadı',
        'Randevu durumu güncellenemedi. Supabase RLS/yetki ayarlarını kontrol edin.',
        false
      );
    }
  }

  const customerEmail = await resolveCustomerEmail({
    supabase,
    isAdmin,
    appointmentId: existing.id,
    userId: existing.user_id,
    signedEmail,
    sig,
  });

  const emailSent = await sendCustomerConfirmedEmail({
    email: customerEmail,
    appointment: existing,
  });

  const formattedDate = existing.appointment_date
    ? existing.appointment_date.split('-').reverse().join('.')
    : '';

  const emailNote = emailSent
    ? ' Müşteriye onaylandı e-postası da gönderildi.'
    : ' (Müşteri e-posta bildirimi gönderilemedi; Gmail SMTP ayarlarını veya müşteri e-posta bilgisini kontrol edin.)';

  return htmlResponse(
    'Randevu Onaylandı',
    `${formattedDate} tarihli ve ${existing.start_time?.slice(0, 5) || ''} saatli randevu başarıyla onaylandı.${emailNote}`,
    true
  );
}