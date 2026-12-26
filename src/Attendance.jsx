import { useCallback, useRef, useState } from 'react'
import { Link } from 'react-router'
import { defaultDate, defaultSession, sessionsOf, toDateString } from './schedule.js'
import { supabase } from './supabase.js'
import { useLive } from './useLive.js'

const STATUSES = { present: '出席', absent: '缺席', late: '遲到', leave: '請假' } // absent 不存紀錄
const SESSIONS = { morning: '早上', evening: '晚上' }

export default function Attendance() {
  const [date, setDate] = useState(() => defaultDate(new Date()))
  const [session, setSession] = useState(() => defaultSession(defaultDate(new Date()), new Date()))
  const [students, setStudents] = useState(null)
  const [records, setRecords] = useState({}) // { key, byId }
  const [loadError, setLoadError] = useState({})
  const [error, setError] = useState('')
  const [saving, setSaving] = useState([]) // 儲存中的學員 id

  const key = `${date} ${session}`
  const current = useRef(key)
  current.current = key
  const turns = useRef({ students: 0, attendance: 0 })

  // 較舊的回應、或已切走的日期場次，都不能蓋掉畫面
  const read = useCallback(async (table, query, apply) => {
    const turn = ++turns.current[table]
    const { data, error } = await query
    if (turn !== turns.current[table]) return
    setLoadError((old) => ({ ...old, [table]: !!error }))
    if (!error) apply(data)
  }, [])

  const loadStudents = useCallback(
    () =>
      read('students', supabase.from('students').select('id, name').eq('active', true), (data) =>
        setStudents(data.sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant'))),
      ),
    [read],
  )
  const loadRecords = useCallback(() => {
    if (current.current !== key) return
    return read(
      'attendance',
      supabase.from('attendance').select('student_id, status').eq('date', date).eq('session', session),
      (data) => setRecords({ key, byId: Object.fromEntries(data.map((r) => [r.student_id, r.status])) }),
    )
  }, [read, key, date, session])
  useLive('students', loadStudents)
  useLive('attendance', loadRecords)

  // 不先改畫面：存完重讀，畫面只顯示資料庫的內容
  async function mark(id, status) {
    setError('')
    setSaving((ids) => [...ids, id])
    const table = supabase.from('attendance')
    const { error } = await (status === 'absent'
      ? table.delete().match({ student_id: id, date, session })
      : table.upsert({ student_id: id, date, session, status }))
    if (error) setError('儲存失敗，請稍後再試')
    await loadRecords()
    setSaving((ids) => ids.filter((x) => x !== id))
  }

  function changeDate(next) {
    if (!next) return
    setError('')
    setDate(next)
    setSession(defaultSession(next, new Date()))
  }

  const today = toDateString(new Date())
  const sessions = sessionsOf(date)
  const closed = date > today ? '不能點未來日期' : sessions.length === 0 ? '週日休息' : ''
  const ready = !closed && students && records.key === key
  const statusOf = (id) => records.byId[id] ?? 'absent'

  return (
    <main className="page">
      <Link className="back" to="/">回首頁</Link>
      <h1>點名</h1>

      <div className="field">
        <label htmlFor="date">日期</label>
        <input id="date" type="date" value={date} max={today} onChange={(e) => changeDate(e.target.value)} />
      </div>
      {!closed && (
        <div className="actions">
          {sessions.map((s) => (
            <button key={s} className="btn btn-auto btn-toggle" type="button" aria-pressed={s === session}
              onClick={() => setSession(s)}>
              {SESSIONS[s]}
            </button>
          ))}
        </div>
      )}

      <p className="error" role="alert">
        {error || (loadError.students || loadError.attendance ? '讀取失敗，畫面可能不是最新資料' : '')}
      </p>
      {closed && <p>{closed}</p>}
      {!closed && !ready && <p>載入中</p>}
      {ready && students.length === 0 && <p>還沒有在學學員</p>}
      {ready && (
        <>
          <p role="status">
            {Object.entries(STATUSES)
              .map(([value, label]) => `${label} ${students.filter((s) => statusOf(s.id) === value).length}`)
              .join('・')}
          </p>
          <ul className="list">
            {students.map((student) => (
              <li key={student.id}>
                <strong id={`s-${student.id}`}>{student.name}</strong>
                <div className="statuses" role="group" aria-labelledby={`s-${student.id}`}>
                  {Object.entries(STATUSES).map(([value, label]) => (
                    <button key={value} className="btn btn-toggle" type="button"
                      aria-pressed={statusOf(student.id) === value} disabled={saving.includes(student.id)}
                      // 再點一次已選的狀態 = 回到缺席
                      onClick={() => mark(student.id, statusOf(student.id) === value ? 'absent' : value)}>
                      {label}
                    </button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  )
}
