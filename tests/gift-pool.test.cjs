const { test } = require('node:test')
const assert = require('node:assert/strict')
const { load } = require('./load.cjs')
test('суммы складчины передаются точными целыми копейками', () => {
  const { giftAmount } = load('shared/gift-pool.ts')
  for (const [input, expected] of [['0', 0], ['0,01', 1], ['12.3', 1230], [' 100.05 ', 10005], ['100000000', 10000000000]]) assert.equal(giftAmount(input), expected)
  for (const input of ['', '-1', '1e3', 'Infinity', '1.001', '100000000.01', '99999999999', '1,2.3', '.1']) assert.equal(giftAmount(input), null, input)
})
test('отписка забирает токен до гидратации, не выполняя запрос', () => {
  const vm = require('node:vm')
  const { AUTH_LINK_CAPTURE_SCRIPT } = load('shared/auth-link.ts')
  let url = new URL('https://example.org/gift-unsubscribe#token=restricted-secret')
  const window = { get location() { return url }, history: { replaceState(_s, _t, value) { url = new URL(value, url) } } }
  vm.runInNewContext(AUTH_LINK_CAPTURE_SCRIPT, { window, URLSearchParams, Object })
  assert.equal(url.href, 'https://example.org/gift-unsubscribe')
  assert.equal(window.__authLinkData.params, 'token=restricted-secret')
  assert.ok(!Object.keys(window).includes('__authLinkData'))
})
