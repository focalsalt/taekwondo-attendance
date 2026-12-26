import { createClient } from '@supabase/supabase-js'
import { isHeadCoach, parseCreate, parsePatch, targetStatus } from '../lib/coach-rules.js'
import { toPhone } from '../src/phone.js'

const fail = (status, error) => Response.json({ error }, { status })

// log 只記步驟與錯誤代碼，不記密碼、token 或原始訊息
function serverError(step, error) {
  console.error('api/coaches', step, error.code ?? error.status)
  return fail(500, '操作失敗，請稍後再試')
}

async function create(supabase, body) {
  const input = parseCreate(body)
  if (!input) return fail(400, '手機號碼或密碼格式不正確')
  const { data, error } = await supabase.auth.admin.createUser({ ...input, email_confirm: true })
  if (error?.code === 'email_exists') return fail(409, '這個手機號碼已經有帳號')
  if (error?.code === 'weak_password') return fail(400, '密碼強度不足')
  if (error) return serverError('createUser', error)

  const id = data.user.id
  const insert = await supabase.from('staff').insert({ user_id: id, email: input.email, role: 'coach' })
  if (insert.error) {
    const undo = await supabase.auth.admin.deleteUser(id)
    if (undo.error) console.error('api/coaches', 'deleteUser', id, undo.error.code)
    return serverError('insert', insert.error)
  }
  return Response.json({ ok: true }, { status: 201 })
}

async function patch(supabase, body) {
  const input = parsePatch(body)
  if (!input) return fail(400, '資料格式不正確')
  const { userId, action, password } = input

  const target = await supabase.from('staff').select('role,email').eq('user_id', userId).maybeSingle()
  if (target.error) return serverError('target', target.error)
  const status = targetStatus(target.data)
  if (status) return fail(status, status === 404 ? '找不到這位教練' : '不能對總教練執行這個操作')

  const setAuth = (attributes) => supabase.auth.admin.updateUserById(userId, attributes)
  const setDisabled = (disabled) => supabase.from('staff').update({ disabled }).eq('user_id', userId)
  // 一併還原登入 Email：拿到 session 的人可能改過它，再用忘記密碼回來（admin API 不寄信）
  const restore = { password, email: target.data.email, email_confirm: true }
  // 停用先鎖資料、啟用最後才解鎖：中途失敗時偏向鎖住，重按即可。改密碼會刪掉對方全部 session
  const steps = {
    reset_password: [() => setAuth(restore)],
    disable: [
      () => setDisabled(true),
      () => setAuth({ ban_duration: '876000h', password: crypto.randomUUID() + 'Aa1!' }),
    ],
    enable: [() => setAuth({ ...restore, ban_duration: 'none' }),() => setDisabled(false)],
  }[action]

  for (const step of steps) {
    const { error } = await step()
    if (error?.code === 'weak_password') return fail(400, '密碼強度不足')
    if (error) return serverError(action, error)
  }
  return Response.json({ ok: true })
}

export async function handle(request, supabase) {
  const token = /^Bearer (\S+)$/.exec(request.headers.get('authorization') ?? '')?.[1]
  if (!token) return fail(401, '請重新登入')
  const { data, error } = await supabase.auth.getUser(token)
  if (error) return fail(401, '請重新登入')

  const me = await supabase.from('staff').select('role,disabled').eq('user_id', data.user.id).maybeSingle()
  if (me.error) return serverError('caller', me.error)
  if (!isHeadCoach(me.data)) return fail(403, '沒有權限')

  if (request.method === 'GET') {
    const list = await supabase.from('staff').select('user_id,email,role,disabled').order('created_at')
    if (list.error) return serverError('list', list.error)
    const coaches = list.data.map(({ email, ...row }) => ({ ...row, phone: toPhone(email) }))
    // 含手機號碼，不留在共用電腦的快取
    return Response.json(coaches, { headers: { 'cache-control': 'no-store' } })
  }
  if (request.method !== 'POST' && request.method !== 'PATCH') return fail(405, '不支援的操作')
  const body = await request.json().catch(() => null)
  return request.method === 'POST' ? create(supabase, body) : patch(supabase, body)
}

export default {
  fetch(request) {
    const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
    return handle(request, supabase)
  },
}
