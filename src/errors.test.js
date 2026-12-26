import test from 'node:test'
import assert from 'node:assert/strict'
import { isAuthRejected, loginMessage } from './errors.js'

test('loginMessage', () => {
  assert.equal(loginMessage({ code: 'invalid_credentials', status: 400 }), '帳號或密碼錯誤')
  assert.equal(loginMessage({ name: 'AuthRetryableFetchError', status: 0 }), '連線失敗，請稍後再試')
  assert.equal(loginMessage({ code: 'user_banned', status: 400 }), '登入失敗，請稍後再試')
})

test('isAuthRejected', () => {
  assert.equal(isAuthRejected({ status: 403, code: 'user_banned' }), true)
  assert.equal(isAuthRejected({ status: 403, code: 'user_not_found' }), true)
  assert.equal(isAuthRejected({ status: 403, code: 'bad_jwt' }), false)
  for (const status of [0, 400, 401, 403, 429, 500, 503]) assert.equal(isAuthRejected({ status }), false, String(status))
  assert.equal(isAuthRejected(null), false)
})
