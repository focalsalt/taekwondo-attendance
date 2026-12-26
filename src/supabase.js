import { createClient } from '@supabase/supabase-js'

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  // 本系統不用網址登入；開著的話，惡意連結可把瀏覽器換成別人的帳號
  { auth: { detectSessionInUrl: false } },
)
