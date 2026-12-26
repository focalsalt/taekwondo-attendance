import { useCallback, useRef, useState } from 'react'
import { Link } from 'react-router'
import Field from './Field.jsx'
import { supabase } from './supabase.js'
import { useLive } from './useLive.js'

const byName = (a, b) => b.active - a.active || a.name.localeCompare(b.name, 'zh-Hant')

export default function Students() {
  const [students, setStudents] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [editing, setEditing] = useState(null) // 正在改名的學員 id
  const latest = useRef(0)

  const load = useCallback(async () => {
    const turn = ++latest.current
    const { data, error } = await supabase.from('students').select('id, name, active')
    if (turn !== latest.current) return // 較舊的回應不能蓋掉較新的
    setLoadError(error ? '讀取失敗，請稍後再試' : '')
    if (!error) setStudents(data.sort(byName))
  }, [])
  useLive('students', load)

  // 成功回傳 true。RLS 擋下的 update 不會有 error，只會回 0 列
  async function save(query) {
    setError('')
    setBusy(true)
    const { data, error } = await query.select('id')
    const ok = !error && data.length > 0
    if (!ok) setError('儲存失敗，請稍後再試')
    await load()
    setBusy(false)
    return ok
  }

  const update = (id, values) => save(supabase.from('students').update(values).eq('id', id))

  async function add(e) {
    e.preventDefault()
    const form = e.currentTarget
    const name = new FormData(form).get('name').trim()
    if (!name) return setError('請輸入姓名')
    if (await save(supabase.from('students').insert({ name }))) form.reset()
  }

  async function rename(e, id) {
    e.preventDefault()
    const name = new FormData(e.currentTarget).get('new-name').trim()
    if (!name) return setError('請輸入姓名')
    if (await update(id, { name })) setEditing(null)
  }

  function deactivate({ id, name }) {
    if (window.confirm(`確定停用 ${name}？停用後不會出現在點名畫面。`)) update(id, { active: false })
  }

  return (
    <main className="page">
      <Link className="back" to="/">回首頁</Link>
      <h1>學員名單</h1>

      <form className="card" onSubmit={add}>
        <h2>新增學員</h2>
        <Field label="姓名" name="name" maxLength={50} autoComplete="off" />
        <button className="btn" type="submit" disabled={busy}>{busy ? '處理中…' : '新增'}</button>
      </form>

      <p className="error" role="alert">{error || loadError}</p>
      {!students && !loadError && <p>載入中</p>}
      {students?.length === 0 && <p>還沒有學員</p>}
      <ul className="list">
        {students?.map((student) => (
          <li key={student.id}>
            <strong>{student.name}</strong>
            {!student.active && '（已停用）'}
            {editing === student.id ? (
              <form onSubmit={(e) => rename(e, student.id)}>
                <Field label="新姓名" name="new-name" maxLength={50} defaultValue={student.name} autoComplete="off" autoFocus />
                <div className="actions">
                  <button className="btn btn-auto" type="submit" disabled={busy}>儲存</button>
                  <button className="btn btn-auto" type="button" onClick={() => setEditing(null)}>取消</button>
                </div>
              </form>
            ) : (
              <div className="actions">
                <Link className="btn btn-auto" to={`/students/${student.id}`}>紀錄</Link>
                <button className="btn btn-auto" type="button" disabled={busy} onClick={() => setEditing(student.id)}>改名</button>
                {student.active ? (
                  <button className="btn btn-auto btn-danger" type="button" disabled={busy} onClick={() => deactivate(student)}>停用</button>
                ) : (
                  <button className="btn btn-auto" type="button" disabled={busy} onClick={() => update(student.id, { active: true })}>啟用</button>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
    </main>
  )
}
