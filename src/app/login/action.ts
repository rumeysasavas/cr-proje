'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import nodemailer from 'nodemailer'
import { createClient } from '@/lib/supabase/server'

function escapeHtml(value: unknown) {
  return String(value ?? '').replace(
    /[&<>"']/g,
    (char) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[char] || char
  )
}

function resolveFromAddress(gmailUser: string, rawFrom?: string) {
  const fallback = `C & R Studio <${gmailUser}>`
  if (!rawFrom || !rawFrom.trim()) return fallback

  const trimmed = rawFrom.trim()
  const match = trimmed.match(/<([^>]+)>/)
  const emailPart = match ? match[1].trim() : trimmed

  if (emailPart.toLowerCase() !== gmailUser.toLowerCase()) {
    const displayName = match
      ? trimmed.replace(/<[^>]+>/, '').replace(/^["']|["']$/g, '').trim()
      : 'C & R Studio'
    return `${displayName || 'C & R Studio'} <${gmailUser}>`
  }

  return trimmed
}

function resolveSiteUrl() {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim()
  if (configured) {
    return configured.replace(/\/+$/, '')
  }
  return 'http://localhost:3000'
}

async function sendWelcomeEmail(email: string, fullName?: string) {
  const gmailUser = process.env.GMAIL_USER?.trim()
  const gmailPass = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, '').trim()

  if (!email || !gmailUser || !gmailPass) {
    console.error('Hoş geldiniz maili için alıcı veya Gmail SMTP bilgileri eksik.')
    return
  }

  const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: {
      user: gmailUser,
      pass: gmailPass,
    },
  })

  const from = resolveFromAddress(gmailUser, process.env.EMAIL_FROM)
  const cleanName = fullName?.trim() || 'Değerli Misafirimiz'
  const displayName = escapeHtml(cleanName)

  await transporter.sendMail({
    from,
    to: email,
    subject: 'C & R Studio’ya Hoş Geldiniz!',
    text: `Merhaba ${cleanName},\n\nC & R Studio ailesine hoş geldiniz! Hesabınız başarıyla oluşturuldu. Artık dilediğiniz zaman randevu alabilir ve randevularınızı takip edebilirsiniz.\n\nC & R STUDIO`,
    html: `
      <div style="background:#111;color:white;padding:30px;border-radius:15px;font-family:Arial,sans-serif;max-width:520px;">
        <h2 style="color:#f59e0b;margin-top:0;">C &amp; R STUDIO</h2>
        <h3>Hoş Geldiniz, ${displayName}!</h3>
        <p style="line-height:1.6;color:#e4e4e7;">
          C &amp; R Studio ailesine katıldığınız için teşekkür ederiz. Hesabınız başarıyla oluşturuldu.
        </p>
        <p style="line-height:1.6;color:#e4e4e7;">
          Artık sistem üzerinden kolayca randevu oluşturabilir ve randevularınızı yönetebilirsiniz.
        </p>
        <p style="color:#f59e0b;font-weight:bold;margin-top:24px;">
          Görüşmek üzere!
        </p>
      </div>
    `,
  })
}

export async function login(formData: FormData) {
  const supabase = await createClient()

  const data = {
    email: formData.get('email') as string,
    password: formData.get('password') as string,
  }

  const { error } = await supabase.auth.signInWithPassword(data)

  if (error) {
    redirect(`/login?error=${encodeURIComponent(error.message)}`)
  }

  revalidatePath('/', 'layout')
  redirect('/')
}

export async function signup(formData: FormData) {
  const supabase = await createClient()

  const email = formData.get('email') as string
  const password = formData.get('password') as string
  const fullName = (formData.get('full_name') as string) || ''

  const siteUrl = resolveSiteUrl()

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${siteUrl}/auth/confirm`,
      ...(fullName ? { data: { full_name: fullName } } : {}),
    },
  })

  if (error) {
    redirect(`/login?error=${encodeURIComponent(error.message)}`)
  }

  // Kayıt başarılıysa hoş geldiniz mailini dene; hata alsa bile kayıt akışını kesme
  try {
    await sendWelcomeEmail(email, fullName)
  } catch (mailError) {
    console.error('Hoş geldiniz maili hatası:', mailError)
  }

  revalidatePath('/', 'layout')

  if (data.session) {
    redirect('/')
  }

  redirect(
    `/login?message=${encodeURIComponent(
      'Kayıt başarılı! E-posta adresinize gönderilen onay bağlantısına tıkladığınızda otomatik olarak sayfaya yönlendirileceksiniz.'
    )}`
  )
}