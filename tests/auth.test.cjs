const { test } = require('node:test')
const assert = require('node:assert/strict')
const { load } = require('./load.cjs')

test('адрес возврата авторизации не переносит секреты query/fragment', () => {
  const { safeAuthNext } = load('shared/santa-route.ts')
  assert.equal(safeAuthNext('/santa/r/abcd?t=personal-secret#token=reset', ['https://prosto-namekni.ru']), '/santa/r/abcd')
  assert.equal(safeAuthNext('https://santa.prosto-namekni.ru/r/abcd?t=secret', ['https://santa.prosto-namekni.ru']), 'https://santa.prosto-namekni.ru/r/abcd')
  assert.equal(safeAuthNext('/wishlist/create?template=birthday&t=private#token=secret', ['https://prosto-namekni.ru']), '/wishlist/create?template=birthday')
  assert.equal(safeAuthNext('/wishlist/create?template=first&template=second', ['https://prosto-namekni.ru']), '/wishlist/create')
})

test('запрос формы привязан к показанному аккаунту после обновления CSRF', async () => {
  const axios = require('axios')
  const old = axios.defaults.adapter
  const sent = []
  axios.defaults.adapter = async config => {
    if (config.method === 'patch') sent.push(config.headers.get('X-Expected-User-ID'))
    const data = config.url === 'users/me' && config.method === 'get' ? { user: { id: 'account-a' } } : { csrfToken: 'rotated' }
    return { data, status: 200, statusText: 'OK', headers: {}, config }
  }
  try {
    const { ApiHelper } = load('lib/api.ts')
    const api = new ApiHelper({ baseURL: 'https://api.example.org/' })
    await api.get('users/me')
    api.resetSecurityContext()
    await api.patch('users/me', { display_name: 'New name' })
    assert.deepEqual(sent, ['account-a'])
  } finally { axios.defaults.adapter = old }
})

test('почтовый секрет забирается из URL до запуска аналитики и не становится enumerable', () => {
  const { AUTH_LINK_CAPTURE_SCRIPT } = load('shared/auth-link.ts')
  const vm = require('node:vm')
  let url = new URL('https://prosto-namekni.ru/reset-password#token=secret&purpose=password_reset')
  const window = { get location() { return url }, history: { replaceState(_state, _title, value) { url = new URL(value, url) } } }
  vm.runInNewContext(AUTH_LINK_CAPTURE_SCRIPT, { window, URLSearchParams, Object })
  assert.equal(window.location.href, 'https://prosto-namekni.ru/reset-password')
  assert.ok(window.__authLinkData.params.includes('token=secret'))
  assert.equal(Object.keys(window).includes('__authLinkData'), false)
})

test('новый пароль требует 8 символов и латиницу в обоих регистрах; старый вход принимает короткий пароль', () => {
  const { newPasswordError, loginError, normalizeEmail } = load('shared/auth-validation.ts')
  assert.ok(newPasswordError('Abcdefg'))
  assert.equal(newPasswordError('Abcdefgh'), null)
  assert.ok(newPasswordError('СТРОКАwithlowercase'))
  assert.ok(newPasswordError('строкаWITHUPPERCASE'))
  assert.equal(newPasswordError('Ab фраза'), null)
  assert.equal(newPasswordError(`Aa${'я'.repeat(35)}`), null)
  assert.ok(newPasswordError(`Aa${'я'.repeat(36)}`))
  assert.equal(loginError('old-user', 'short'), null)
  assert.ok(loginError('', 'short'))
  assert.equal(normalizeEmail(' Owner@Example.org '), 'owner@example.org')
})

test('API получает один CSRF-контекст для одновременных запросов и принимает ротацию', async () => {
  const axios = require('axios')
  let csrfCalls = 0
  const sent = []
  const previous = axios.defaults.adapter
  axios.defaults.adapter = async config => {
    let data = {}
    if (config.url === 'auth/csrf') { csrfCalls++; await new Promise(resolve => setTimeout(resolve, 5)); data = { csrfToken: 'first' } }
    else { sent.push(config.headers.get('X-CSRF-Token')); if (config.url === 'auth/login') data = { csrfToken: 'rotated' } }
    return { data, status: 200, statusText: 'OK', headers: {}, config }
  }
  try {
    const { ApiHelper } = load('lib/api.ts')
    const client = new ApiHelper({ baseURL: 'https://api.example.org/' })
    await Promise.all([client.post('one', {}), client.post('two', {})])
    assert.equal(csrfCalls, 1)
    assert.deepEqual(sent, ['first', 'first'])
    await client.post('auth/login', {})
    await client.patch('users/me', {})
    assert.equal(sent.at(-1), 'rotated')
  } finally { axios.defaults.adapter = previous }
})

test('API не повторяет изменяющий запрос после отказа CSRF', async () => {
  const axios = require('axios')
  const previous = axios.defaults.adapter
  let mutations = 0
  axios.defaults.adapter = async config => {
    if (config.url === 'auth/csrf') return { data: { csrfToken: 'csrf' }, status: 200, statusText: 'OK', headers: {}, config }
    mutations++
    throw new axios.AxiosError('forbidden', 'ERR_BAD_REQUEST', config, null, { status: 403, data: { code: 'csrf' } })
  }
  try {
    const { ApiHelper } = load('lib/api.ts')
    await assert.rejects(new ApiHelper({ baseURL: 'https://api.example.org/' }).post('purchase', {}))
    assert.equal(mutations, 1)
  } finally { axios.defaults.adapter = previous }
})
