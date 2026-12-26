import { useState } from 'react'
import { supabase } from './supabase.js'

export default function SignOutButton() {
  const [busy, setBusy] = useState(false)

  async function signOut() {
    setBusy(true)
    // token 過期又離線時，signOut 會先重試更新約 25 秒才清本機；先清掉，這段時間關分頁才不會留著登入
    // shortcut: 只認 navigator.onLine，有 Wi-Fi 沒外網仍要等
    if (!navigator.onLine) localStorage.removeItem(supabase.auth.storageKey)
    // 清掉後 App 自動換頁
    await supabase.auth.signOut({ scope: 'local' })
  }

  return (
    <button className="btn btn-auto" type="button" onClick={signOut} disabled={busy}>
      {busy ? '登出中…' : '登出'}
    </button>
  )
}
