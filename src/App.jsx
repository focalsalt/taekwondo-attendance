import { useEffect, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import Account from './Account.jsx'
import Attendance from './Attendance.jsx'
import Coaches from './Coaches.jsx'
import { isAuthRejected } from './errors.js'
import Home from './Home.jsx'
import Login from './Login.jsx'
import { toPhone } from './phone.js'
import SignOutButton from './SignOutButton.jsx'
import StudentHistory from './StudentHistory.jsx'
import Students from './Students.jsx'
import { supabase } from './supabase.js'

const currentUserId = async () => (await supabase.auth.getSession()).data.session?.user.id

async function checkUser() {
  if (document.visibilityState !== 'visible') return
  const before = await currentUserId()
  const { error } = await supabase.auth.getUser()
  // 檢查期間換了帳號就不動它
  if (isAuthRejected(error) && (await currentUserId()) === before) await supabase.auth.signOut({ scope: 'local' })
}

export default function App() {
  const [session, setSession] = useState(undefined) // undefined = 還在讀
  const [staff, setStaff] = useState({})
  const userId = session?.user.id

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next))
    checkUser()
    document.addEventListener('visibilitychange', checkUser)
    return () => {
      data.subscription.unsubscribe()
      document.removeEventListener('visibilitychange', checkUser)
    }
  }, [])

  useEffect(() => {
    if (!userId) return setStaff({})
    let live = true
    supabase.from('staff').select('role').eq('user_id', userId).maybeSingle().then(({ data, error }) => {
      // row: null = 沒開通或已停用；undefined = 讀取失敗，照常顯示首頁（資料仍由 RLS 擋）
      if (live) setStaff({ userId, row: error ? undefined : data })
    })
    return () => {
      live = false
    }
  }, [userId])

  if (session === undefined || (session && staff.userId !== userId)) return <main>載入中</main>

  if (!session) {
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    )
  }

  const isHead = staff.row?.role === 'head_coach'

  return (
    <>
      <header className="topbar">
        <strong>跆拳道點名系統</strong>
        <span>{toPhone(session.user.email)}</span>
      </header>
      {staff.row === null ? (
        <main>
          <h1>此帳號尚未開通</h1>
          <SignOutButton />
        </main>
      ) : (
        <Routes>
          <Route path="/" element={<Home isHead={isHead} />} />
          <Route path="/account" element={<Account />} />
          <Route path="/attendance" element={<Attendance />} />
          <Route path="/students" element={<Students />} />
          <Route path="/students/:id" element={<StudentHistory />} />
          <Route path="/coaches" element={isHead ? <Coaches /> : <Navigate to="/" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      )}
    </>
  )
}
