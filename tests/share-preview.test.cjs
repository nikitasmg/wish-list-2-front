const { test } = require('node:test')
const assert = require('node:assert/strict')
const { load } = require('./load.cjs')
const { sharePreview, trustedCoverUrl } = load('shared/share-preview.ts')
const wishlist = extra => ({ title: 'День рождения', description: 'Мои желания', cover: '', settings: { colorScheme: 'space' }, ...extra })

test('превью берёт публичную обложку конструктора и сокращает текст', () => {
  const result = sharePreview(wishlist({ blocks: [{ type: 'cover', title: 'Мой праздник', data: { subtitle: 'Приходите!', imageUrl: '/wishlist-covers/birthday.png' } }] }))
  assert.equal(result.title, 'Мой праздник')
  assert.equal(result.description, 'Приходите!')
  assert.equal(result.cover, 'https://prosto-namekni.ru/wishlist-covers/birthday.png')
  assert.ok(sharePreview(wishlist({ title: 'я'.repeat(500), description: 'а'.repeat(800) })).title.length <= 90)
  assert.ok(sharePreview(wishlist({ description: 'а'.repeat(800) })).description.length <= 160)
})

test('скрытые и нераскрытые cover не попадают в карточку', () => {
  for (const flags of [{ hidden: true }, { revealAt: '2999-01-01' }, { secretMode: 'lock', data: {} }]) {
    const result = sharePreview(wishlist({ blocks: [{ type: 'cover', title: 'Секрет', data: { subtitle: 'Секрет' }, ...flags }] }))
    assert.equal(result.title, 'День рождения')
    assert.equal(result.description, 'Мои желания')
  }
})

test('схемы и пустой ответ имеют читаемые запасные значения', () => {
  assert.equal(sharePreview(wishlist()).background, '#0B1226')
  assert.equal(sharePreview(wishlist({ settings: { colorScheme: 'powder' } })).background, '#FBF3F5')
  const custom = sharePreview(wishlist({ settings: { colorScheme: 'custom', customScheme: { base: 'light', accent: '#123456' } } }))
  assert.equal(custom.accent, '#123456')
  assert.equal(custom.foreground, '#182024')
  assert.equal(sharePreview(null).title, 'Просто намекни')
  assert.match(sharePreview(wishlist({ description: '<p>Привет</p>\n   друзья' })).description, /^Привет друзья$/)
})

test('изображения разрешены только на доверенных публичных хостах', () => {
  assert.equal(trustedCoverUrl(''), '')
  assert.equal(trustedCoverUrl('   '), '')
  assert.equal(trustedCoverUrl('https://files.prosto-namekni.ru/a.jpg'), 'https://files.prosto-namekni.ru/a.jpg')
  assert.equal(trustedCoverUrl('https://storage.yandexcloud.net/prosto-namekni-prod/a.jpg'), 'https://storage.yandexcloud.net/prosto-namekni-prod/a.jpg')
  assert.equal(trustedCoverUrl('https://storage.yandexcloud.net/another-bucket/a.jpg'), '')
  for (const url of ['http://127.0.0.1/a', 'https://evil.test/a', '//evil.test/a', 'https://files.prosto-namekni.ru:8443/a', 'https://user:pass@files.prosto-namekni.ru/a', 'data:image/png;base64,eA==']) {
    assert.equal(trustedCoverUrl(url), '')
  }
})
