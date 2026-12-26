import assert from 'node:assert/strict'
import test from 'node:test'
import { defaultDate, defaultSession, sessionsOf, toDateString } from './schedule.js'

test('本地日期與課表', () => {
  // 月份從 0 起算：11 = 12 月。2026-12-26 是週六
  assert.equal(toDateString(new Date(2026, 0, 5, 0, 30)), '2026-01-05')
  assert.deepEqual(sessionsOf('2026-12-25'), ['evening'])
  assert.deepEqual(sessionsOf('2026-12-26'), ['morning', 'evening'])
  assert.deepEqual(sessionsOf('2026-12-27'), [])
  assert.equal(defaultDate(new Date(2026, 11, 27, 9)), '2026-12-26')
  assert.equal(defaultDate(new Date(2026, 11, 28, 9)), '2026-12-28')
  assert.equal(defaultSession('2026-12-26', new Date(2026, 11, 26, 11)), 'morning')
  assert.equal(defaultSession('2026-12-26', new Date(2026, 11, 26, 12)), 'evening')
  assert.equal(defaultSession('2026-12-25', new Date(2026, 11, 26, 9)), 'evening')
})
