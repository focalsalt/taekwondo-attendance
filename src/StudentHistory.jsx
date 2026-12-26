import { useCallback, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { SESSIONS, STATUSES } from './schedule.js'
import { supabase } from './supabase.js'
import { useLive } from './useLive.js'

const RECORDED = ['present', 'late', 'leave'] // 缺席不存紀錄，所以不列也不算

export default function StudentHistory() {
  const { id } = useParams()
  const [student, setStudent] = useState(undefined) // null = 找不到
  const [records, setRecords] = useState(null)
  const [failed, setFailed] = useState(false)
  const latest = useRef(0)

  const load = useCallback(async () => {
    const turn = ++latest.current
    const [who, rows] = await Promise.all([
      supabase.from('students').select('name, active').eq('id', id).maybeSingle(),
      // shortcut: PostgREST 單次最多回 1000 列；單一學員超過 1000 筆時再分頁
      supabase.from('attendance').select('date, session, status').eq('student_id', id)
        .order('date', { ascending: false })
        .order('session'), // 同一天晚上（evening）排在早上前面
    ])
    if (turn !== latest.current) return
    // 22P02 = 網址裡的 id 不是 uuid
    if (who.error?.code === '22P02') return setStudent(null)
    setFailed(!!(who.error || rows.error))
    if (who.error || rows.error) return
    setStudent(who.data)
    setRecords(rows.data)
  }, [id])
  useLive('students', load)
  useLive('attendance', load)

  return (
    <main className="page">
      <Link className="back" to="/students">回學員名單</Link>
      <h1>
        {student ? student.name : '出席紀錄'}
        {student && !student.active && '（已停用）'}
      </h1>
      <p className="error" role="alert">{failed ? '讀取失敗，畫面可能不是最新資料' : ''}</p>
      {student === undefined && !failed && <p>載入中</p>}
      {student === null && <p>找不到這位學員</p>}
      {student && (
        <>
          <p role="status">
            {RECORDED.map((s) => `${STATUSES[s]} ${records.filter((r) => r.status === s).length}`).join('・')}
          </p>
          {records.length === 0 && <p>還沒有紀錄</p>}
          <ul className="list">
            {records.map((r) => (
              <li key={`${r.date} ${r.session}`}>
                {r.date}　{SESSIONS[r.session]}　<strong>{STATUSES[r.status]}</strong>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  )
}
