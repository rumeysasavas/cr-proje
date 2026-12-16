import { createClient } from '@supabase/supabase-js'
const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://zfoylfzwpygvayggekcu.supabase.co'
const SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_5uRx9tZMeT7G5XrAV4zCcw_-6D0SpaQ'

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)