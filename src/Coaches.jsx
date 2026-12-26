import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import Field from './Field.jsx'
import { toEmail } from './phone.js'
import { isValidPassword, PASSWORD_HINT } from './password.js'
import { supabase } from './supabase.js'

async function api(method, body) {
  const { data } = await supabase.auth.getSession()
  const res = await fetch('/api/coaches', {
    method,
    headers: { Authorization: `Bearer ${data.session?.access_token}`, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  }).catch(() => null)
  if (!res) throw new Error('連線失敗，請稍後再試')
  const json = await res.json().catch(() => null)
  if (!res.ok || !json) throw new Error(json?.error ?? '操作失敗，請稍後再試')
  return json
}

export default function Coaches() {
  const [coaches, setCoaches] = useState(null)
  const [error, setError] = useState('')
  const [done, setDone] = useState('')
  const [busy, setBusy] = useState(false)
  const [editing, setEditing] = useState(null) // { userId, action }：正在輸入新密碼的那一列

  const load = async () => setCoaches(await api('GET'))

  useEffect(() => {
    load().catch((e) => setError(e.message))
  }, [])

  // 成功回傳 true。失敗也重讀清單，停用做到一半時畫面才是實際狀態
  async function run(method, body, message) {
    setError('')
    setDone('')
    setBusy(true)
    let ok = false
    try {
      await api(method, body)
      ok = true
      setDone(message)
    } catch (e) {
      setError(e.message)
    }
    await load().catch((e) => setError(e.message))
    setBusy(false)
    return ok
  }

  async function add(e) {
    e.preventDefault()
    const element = e.currentTarget
    const body = Object.fromEntries(new FormData(element))
    if (!toEmail(body.phone)) return setError('請輸入 09 開頭的 10 碼手機號碼')
    if (!isValidPassword(body.password)) return setError(PASSWORD_HINT)
    if (await run('POST', body, '已新增教練')) element.reset()
  }

  async function setPassword(e) {
    e.preventDefault()
    const password = new FormData(e.currentTarget).get('new-password')
    if (!isValidPassword(password)) return setError(PASSWORD_HINT)
    const message = editing.action === 'enable' ? '已啟用' : '密碼已重設'
    if (await run('PATCH', { ...editing, password }, message)) setEditing(null)
  }

  function disable({ user_id: userId, phone }) {
    if (!window.confirm(`確定停用 ${phone}？對方的所有裝置會登出。`)) return
    setEditing(null)
    run('PATCH', { userId, action: 'disable' }, '已停用')
  }

  return (
    <main className="page">
      <Link className="back" to="/">回首頁</Link>
      <h1>教練管理</h1>
      <p className="error" role="alert">{error}</p>
      <p role="status">{done}</p>

      {!coaches && !error && <p>載入中</p>}
      <ul className="list">
        {coaches?.map((coach) => (
          <li key={coach.user_id}>
            <strong>{coach.phone || '（非手機帳號）'}</strong>{' '}
            {coach.role === 'head_coach' ? '總教練' : '教練'}・{coach.disabled ? '已停用' : '啟用中'}
            {coach.role === 'coach' && (
              <div className="actions">
                <button className="btn btn-auto" type="button" disabled={busy}
                  onClick={() => setEditing({ userId: coach.user_id, action: coach.disabled ? 'enable' : 'reset_password' })}>
                  {coach.disabled ? '啟用' : '重設密碼'}
                </button>
                {/* 已停用也保留：停用做到一半失敗時可以重按 */}
                <button className="btn btn-auto btn-danger" type="button" disabled={busy} onClick={() => disable(coach)}>
                  {coach.disabled ? '再次停用' : '停用'}
                </button>
              </div>
            )}
            {editing?.userId === coach.user_id && (
              <form onSubmit={setPassword}>
                <Field label={`${coach.phone} 的新密碼`} name="new-password" type="password" autoComplete="new-password" autoFocus />
                <div className="actions">
                  <button className="btn btn-auto" type="submit" disabled={busy}>
                    {editing.action === 'enable' ? '設定密碼並啟用' : '確定重設'}
                  </button>
                  <button className="btn btn-auto" type="button" onClick={() => setEditing(null)}>取消</button>
                </div>
              </form>
            )}
          </li>
        ))}
      </ul>

      <form className="card" onSubmit={add}>
        <h2>新增教練</h2>
        <Field label="手機號碼" name="phone" type="tel" inputMode="numeric" autoComplete="off" />
        <Field label="初始密碼" name="password" type="password" autoComplete="new-password" />
        <button className="btn" type="submit" disabled={busy}>{busy ? '處理中…' : '新增'}</button>
      </form>
    </main>
  )
}
