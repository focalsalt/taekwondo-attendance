import test from 'node:test'
import assert from 'node:assert/strict'
import { toEmail, toPhone } from './phone.js'

test('toEmail', () => {
  assert.equal(toEmail('0912345678'), '0912345678@phone.invalid')
  assert.equal(toEmail(' 0912-345 678 '), '0912345678@phone.invalid')
  for (const bad of ['', '912345678', '091234567', '09123456789', '0812345678', '+886912345678', '0912345678@x.com']) {
    assert.equal(toEmail(bad), null, bad)
  }
})

test('toPhone', () => {
  assert.equal(toPhone('0912345678@phone.invalid'), '0912345678')
  assert.equal(toPhone('someone@example.com'), '')
  assert.equal(toPhone(undefined), '')
})
