import { Buffer } from 'node:buffer'
import test from 'node:test'
import assert from 'node:assert/strict'

import {
  isTokenExpired,
  clearSession,
} from '../src/services/sessionService.js'

function createToken(exp) {
  const payload = Buffer.from(
    JSON.stringify({ exp })
  ).toString('base64url')

  return `header.${payload}.signature`
}

test('valid future token is not expired', () => {
  const token = createToken(Date.now() / 1000 + 3600)
  assert.equal(isTokenExpired(token), false)
})

test('past token is expired', () => {
  const token = createToken(Date.now() / 1000 - 60)
  assert.equal(isTokenExpired(token), true)
})

test('missing token is rejected', () => {
  assert.equal(isTokenExpired(null), true)
})

test('malformed token is rejected', () => {
  assert.equal(isTokenExpired('invalid-token'), true)
})

test('token without expiration is rejected', () => {
  assert.equal(isTokenExpired(createToken(undefined)), true)
})

test('string expiration is rejected', () => {
  assert.equal(isTokenExpired(createToken('9999999999')), true)
})

function mockStorage() {
  const data = new Map()

  globalThis.localStorage = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: (key) => data.delete(key),
  }
}

test('matching session is cleared', () => {
  mockStorage()

  localStorage.setItem('access_token', 'current-token')
  localStorage.setItem('user', '{}')

  assert.equal(clearSession('current-token'), true)
  assert.equal(localStorage.getItem('access_token'), null)
  assert.equal(localStorage.getItem('user'), null)
})

test('old request cannot clear a newer session', () => {
  mockStorage()

  localStorage.setItem('access_token', 'new-token')
  localStorage.setItem('user', '{}')

  assert.equal(clearSession('old-token'), false)
  assert.equal(
    localStorage.getItem('access_token'),
    'new-token'
  )
  assert.equal(localStorage.getItem('user'), '{}')
})
