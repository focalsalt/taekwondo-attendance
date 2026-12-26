import { isValidPassword } from '../src/password.js'
import { toEmail } from '../src/phone.js'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const ACTIONS = ['reset_password', 'disable', 'enable']

export const isHeadCoach = (staff) => staff?.role === 'head_coach' && !staff.disabled

// 只挑需要的欄位，請求裡的 role 一律丟掉
export function parseCreate(body) {
  const email = typeof body?.phone === 'string' ? toEmail(body.phone) : null
  return email && isValidPassword(body.password) ? { email, password: body.password } : null
}

export function parsePatch(body) {
  const { userId, action, password } = body ?? {}
  if (typeof userId !== 'string' || !UUID.test(userId) || !ACTIONS.includes(action)) return null
  if (action === 'disable') return { userId, action }
  return isValidPassword(password) ? { userId, action, password } : null
}

// 只能操作一般教練；總教練（含自己）由系統管理員在 Supabase 處理
export function targetStatus(target) {
  if (!target) return 404
  return target.role === 'coach' ? null : 403
}
