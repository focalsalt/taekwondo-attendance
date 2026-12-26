import { useState } from 'react'
import { loginMessage } from './errors.js'
import { toEmail } from './phone.js'
import { supabase } from './supabase.js'

export default function Login() {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function onSubmit(e) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const email = toEmail(form.get('phone'))
    if (!email) return setError('請輸入 09 開頭的 10 碼手機號碼')

    setError('')
    setBusy(true)
    const { error } = await supabase.auth.signInWithPassword({ email, password: form.get('password') })
    // 成功時 App 收到新 session 就會換頁
    if (error) {
      setError(loginMessage(error))
      setBusy(false)
    }
  }

  return (
    <main>
      <form className="card" onSubmit={onSubmit}>
        <h1>教練登入</h1>
        <div className="field">
          <label htmlFor="phone">手機號碼</label>
          <input id="phone" name="phone" type="tel" inputMode="numeric" autoComplete="username" placeholder="0912345678" required />
        </div>
        <div className="field">
          <label htmlFor="password">密碼</label>
          <input id="password" name="password" type="password" autoComplete="current-password" required />
        </div>
        <p className="error" role="alert">{error}</p>
        <button className="btn" type="submit" disabled={busy}>{busy ? '登入中…' : '登入'}</button>
      </form>
    </main>
  )
}
