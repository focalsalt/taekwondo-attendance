import test from 'node:test'
import assert from 'node:assert/strict'
import { handle } from '../api/coaches.js'
import { isHeadCoach, parseCreate, parsePatch, targetStatus } from './coach-rules.js'

const ID = '11111111-2222-3333-4444-555555555555'
const HEAD = { role: 'head_coach', disabled: false }
const COACH = { role: 'coach', disabled: false }

test('rules', () => {
  assert.equal(isHeadCoach(HEAD), true)
  for (const staff of [COACH, { role: 'head_coach', disabled: true }, null]) assert.equal(isHeadCoach(staff), false)
  assert.equal(targetStatus(COACH), null)
  assert.equal(targetStatus(HEAD), 403)
  assert.equal(targetStatus(null), 404)

  const ok = (password) => parseCreate({ phone: '0912-345 678', password }) !== null
  assert.deepEqual(['a'.repeat(7), 'a'.repeat(8), 'a'.repeat(72), 'a'.repeat(73)].map(ok), [false, true, true, false])
  for (const bad of ['中'.repeat(25), 'has space 1', undefined, 12345678]) assert.equal(ok(bad), false, String(bad))
  assert.deepEqual(parseCreate({ phone: '0912345678', password: 'abcd1234', role: 'head_coach' }), {
    email: '0912345678@phone.invalid',
    password: 'abcd1234',
  })
  for (const body of [null, 'x', {}, { phone: 912345678, password: 'abcd1234' }]) assert.equal(parseCreate(body), null)

  assert.equal(parsePatch({ userId: 'x', action: 'disable' }), null)
  assert.equal(parsePatch({ userId: ID, action: 'delete' }), null)
  assert.equal(parsePatch({ userId: ID, action: 'reset_password' }), null)
  assert.equal(parsePatch({ userId: ID, action: 'enable', password: 'short' }), null)
  assert.deepEqual(parsePatch({ userId: ID, action: 'disable', role: 'x' }), { userId: ID, action: 'disable' })
})

// 假的 supabase：記下寫入順序；fail 指定哪一步回錯誤
function fake({ me = HEAD, target = COACH, fail: failAt, authError } = {}) {
  const calls = []
  const result = (name, arg, data) => {
    calls.push([name, arg])
    return { data, error: failAt === name ? { code: name === 'createUser' ? 'email_exists' : 'boom' } : null }
  }
  let reads = 0
  const query = {
    select: () => query,
    eq: () => query,
    order: async () => ({ data: [{ user_id: ID, email: '0912345678@phone.invalid', ...COACH }], error: null }),
    maybeSingle: async () => ({ data: reads++ === 0 ? me : target, error: null }),
    insert: async (row) => result('insert', row),
    update: (row) => ({ eq: async () => result('update', row) }),
  }
  return {
    calls,
    from: () => query,
    auth: {
      getUser: async () => ({ data: { user: { id: 'me' } }, error: authError ?? null }),
      admin: {
        createUser: async (a) => result('createUser', a, { user: { id: ID } }),
        updateUserById: async (_id, a) => result('updateUserById', a),
        deleteUser: async (id) => result('deleteUser', id),
      },
    },
  }
}

async function call(method, body, db = fake(), authorization = 'Bearer t') {
  const headers = authorization ? { authorization } : {}
  const init = { method, headers, body: body && JSON.stringify(body) }
  const res = await handle(new Request('http://x/api/coaches', init), db)
  return { status: res.status, headers: res.headers, body: await res.json(), calls: db.calls }
}

const names = (calls) => calls.map(([name]) => name)

test('授權與方法', async () => {
  assert.equal((await call('GET', null, fake(), '')).status, 401)
  assert.equal((await call('GET', null, fake({ authError: { status: 403 } }))).status, 401)
  for (const me of [COACH, { role: 'head_coach', disabled: true }, null]) {
    for (const method of ['GET', 'POST', 'PATCH']) {
      const res = await call(method, method === 'GET' ? null : { userId: ID, action: 'disable' }, fake({ me }))
      assert.equal(res.status, 403)
      assert.deepEqual(res.calls, [])
    }
  }
  assert.equal((await call('PUT')).status, 405)
  assert.equal((await call('DELETE')).status, 405)
  const list = await call('GET')
  assert.deepEqual(list.body, [{ user_id: ID, ...COACH, phone: '0912345678' }])
  assert.equal(list.headers.get('cache-control'), 'no-store')
})

test('新增', async () => {
  const body = { phone: '0912345678', password: 'abcd1234', role: 'head_coach' }
  const ok = await call('POST', body)
  assert.equal(ok.status, 201)
  assert.equal(ok.calls[1][1].role, 'coach')
  assert.equal((await call('POST', body, fake({ fail: 'createUser' }))).status, 409)
  const rollback = await call('POST', body, fake({ fail: 'insert' }))
  assert.equal(rollback.status, 500)
  assert.deepEqual(names(rollback.calls), ['createUser', 'insert', 'deleteUser'])
  assert.equal((await call('POST', null)).status, 400)
})

test('重設、停用、啟用', async () => {
  for (const action of ['reset_password', 'disable', 'enable']) {
    const body = { userId: ID, action, password: 'abcd1234' }
    assert.equal((await call('PATCH', body, fake({ target: HEAD }))).status, 403)
    assert.equal((await call('PATCH', body, fake({ target: null }))).status, 404)
  }
  for (const body of [{ userId: 'x', action: 'disable' }, { userId: ID, action: 'delete' }, { userId: ID, action: 'enable' }]) {
    const res = await call('PATCH', body)
    assert.equal(res.status, 400)
    assert.deepEqual(res.calls, [])
  }
  // 重設與啟用都把登入 Email 還原成 staff 表的值
  const email = '0912345678@phone.invalid'
  for (const action of ['reset_password', 'enable']) {
    const res = await call('PATCH', { userId: ID, action, password: 'abcd1234' }, fake({ target: { ...COACH, email } }))
    const attributes = res.calls.find(([name]) => name === 'updateUserById')[1]
    assert.equal(attributes.email, email)
    assert.equal(attributes.email_confirm, true)
    assert.equal(attributes.password, 'abcd1234')
  }
  const disable = await call('PATCH', { userId: ID, action: 'disable' })
  assert.deepEqual(names(disable.calls), ['update', 'updateUserById'])
  assert.equal(disable.calls[1][1].ban_duration, '876000h')
  const enable = await call('PATCH', { userId: ID, action: 'enable', password: 'abcd1234' })
  assert.deepEqual(names(enable.calls), ['updateUserById', 'update'])
  const stuck = await call('PATCH', { userId: ID, action: 'enable', password: 'abcd1234' }, fake({ fail: 'updateUserById' }))
  assert.equal(stuck.status, 500)
  assert.deepEqual(names(stuck.calls), ['updateUserById'])
})
