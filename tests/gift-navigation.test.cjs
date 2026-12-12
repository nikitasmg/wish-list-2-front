const { test } = require('node:test')
const assert = require('node:assert/strict')
const { load } = require('./load.cjs')

test('после регистрации сразу возвращаем только к подарку на основном сайте', () => {
  const { giftReturnPath } = load('shared/gift-navigation.ts')
  const { MAIN_ORIGIN } = load('shared/santa-route.ts')
  const gift = '/gifts/55555555-5555-4555-8555-555555555555'
  assert.equal(giftReturnPath(gift), gift)
  assert.equal(giftReturnPath(`${MAIN_ORIGIN}${gift}`), gift)
  for (const raw of [null, '/wishlist', '/s/demo', '/gifts/not-an-id', '//evil.example' + gift, 'https://evil.example' + gift, '/\\evil.example' + gift]) {
    assert.equal(giftReturnPath(raw), null, raw)
  }
})
