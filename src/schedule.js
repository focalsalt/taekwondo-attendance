// 課表：週一至週五晚上、週六早晚、週日休。改課表時 supabase/attendance.sql 的 check 也要改
export const STATUSES = { present: '出席', absent: '缺席', late: '遲到', leave: '請假' } // absent 不存紀錄
export const SESSIONS = { morning: '早上', evening: '晚上' }

const pad =(n) => String(n).padStart(2, '0')

// 用本地時間；toISOString() 是 UTC，台灣早上 8 點前會變成前一天
export const toDateString = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

const weekday = (date) => {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y, m - 1, d).getDay()
}

export function sessionsOf(date) {
  const day = weekday(date)
  if (day === 0) return []
  return day === 6 ? ['morning', 'evening'] : ['evening']
}

export function defaultDate(now) {
  const d = new Date(now)
  if (d.getDay() === 0) d.setDate(d.getDate() - 1)
  return toDateString(d)
}

// 週六中午前預設早上
export const defaultSession = (date, now) =>
  sessionsOf(date).includes('morning') && now.getHours() < 12 ? 'morning' : 'evening'
