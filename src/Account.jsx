import { useState } from 'react'
import { Link } from 'react-router'
import { passwordMessage } from './errors.js'
import Field from './Field.jsx'
import { isValidPassword, PASSWORD_HINT } from './password.js'
import { supabase } from './supabase.js'

export default function Account() {
  const [error, setError] = useState('')
  const [done, setDone] = useState('')
  const [busy, setBusy] = useState(false)

  async function onSubmit(e) {
    e.preventDefault()
    const element = e.currentTarget
    const { current, password, confirm } = Object.fromEntries(new FormData(element))
    setDone('')
    if (!isValidPassword(password)) return setError(PASSWORD_HINT)
    if (password !== confirm) return setError('兩次輸入的新密碼不一致')

    setError('')
    setBusy(true)
    const { error } = await supabase.auth.updateUser({ password, current_password: current })
    setBusy(false)
    if (error) return setError(passwordMessage(error))
    element.reset()
    setDone('密碼已更改')
  }

  return (
    <main>
      <Link className="back" to="/">回首頁</Link>
      <form className="card" onSubmit={onSubmit}>
        <h1>改密碼</h1>
        <Field label="目前密碼" name="current" type="password" autoComplete="current-password" />
        <Field label="新密碼" name="password" type="password" autoComplete="new-password" />
        <Field label="再輸入一次新密碼" name="confirm" type="password" autoComplete="new-password" />
        <p className="error" role="alert">{error}</p>
        <p role="status">{done}</p>
        <button className="btn" type="submit" disabled={busy}>{busy ? '處理中…' : '更改密碼'}</button>
      </form>
    </main>
  )
}
