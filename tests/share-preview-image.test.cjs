const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const ts = require('typescript')
const { load } = require('./load.cjs')
const { sharePreview } = load('shared/share-preview.ts')

function loadTsx(file, overrides = {}) {
  const output = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText
  const loadedModule = { exports: {} }
  new Function('require', 'module', 'exports', output)(id => {
    if (id in overrides) return overrides[id]
    if (id.startsWith('@/')) return load(id.slice(2) + '.ts')
    return require(id)
  }, loadedModule, loadedModule.exports)
  return loadedModule.exports
}

const { renderShareImage } = loadTsx('lib/share-preview-image.tsx')
const wishlist = { title: 'Никите на день рождения', description: 'Выберите, чем порадовать', settings: { colorScheme: 'space' } }

async function assertPng(preview) {
  const response = await renderShareImage(preview)
  assert.equal(response.headers.get('content-type'), 'image/png')
  const bytes = Buffer.from(await response.arrayBuffer())
  assert.equal(bytes.subarray(1, 4).toString(), 'PNG')
  assert.equal(bytes.readUInt32BE(16), 1200)
  assert.equal(bytes.readUInt32BE(20), 630)
  return bytes
}

test('PNG с кириллицей: тёмная, светлая, своя схема, длинный текст, ошибка API', async () => {
  for (const data of [wishlist, { ...wishlist, settings: { colorScheme: 'powder' } },
    { ...wishlist, settings: { colorScheme: 'custom', customScheme: { base: 'light', accent: '#123456' } } },
    { ...wishlist, title: 'ДлинноеНазвание'.repeat(40), description: 'Описание '.repeat(60) }, null]) {
    await assertPng(sharePreview(data))
  }
})

test('обложка рендерится, недоступная и повреждённая заменяются подарком', async t => {
  const preview = sharePreview({ ...wishlist, cover: 'https://files.prosto-namekni.ru/a.png' })
  const bytes = fs.readFileSync('public/wishlist-covers/birthday.png')
  let mode = 'ok'
  t.mock.method(globalThis, 'fetch', async (_url, options) => {
    assert.equal(options.redirect, 'error')
    if (mode === 'offline') throw new Error('offline')
    return new Response(mode === 'ok' ? bytes : 'corrupt', { headers: { 'content-type': 'image/png' } })
  })
  const withCover = await assertPng(preview)
  mode = 'offline'
  const withoutCover = await assertPng(preview)
  assert.notDeepEqual(withCover, withoutCover)
  mode = 'corrupt'
  assert.deepEqual(await assertPng(preview), withoutCover)
})

test('OG/Twitter используют название, описание и PNG конкретного вишлиста; noindex сохранён', async () => {
  const { generateMetadata } = loadTsx('app/s/[shortId]/layout.tsx', {
    '@/lib/wishlist-share': { getShareWishlist: async () => wishlist },
  })
  const meta = await generateMetadata({ params: Promise.resolve({ shortId: 'abc-def' }) })
  assert.equal(meta.openGraph.title, wishlist.title)
  assert.equal(meta.openGraph.description, wishlist.description)
  assert.equal(meta.openGraph.url, 'https://prosto-namekni.ru/s/abc-def')
  assert.equal(meta.openGraph.images[0].url, 'https://prosto-namekni.ru/s/abc-def/preview')
  assert.deepEqual(meta.twitter.images, meta.openGraph.images)
  assert.equal(meta.robots.index, false)
})

test('заголовок с emoji генерирует PNG без внешних сервисов', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => { throw new Error('Внешняя сеть недоступна') })
  await assertPng(sharePreview({ ...wishlist, title: 'На день рождения 🎂🎉', description: 'Буду рад 💛' }))
  assert.equal(fetch.mock.callCount(), 0)
})

test('загрузчик использует публичный API без cookie, ошибки возвращают fallback', async t => {
  const { getShareWishlist } = load('lib/wishlist-share.ts')
  let mode = 'ok'
  let calls = 0
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls++
    assert.match(url, /\/wishlists\/s\/test-share$/)
    assert.equal(options.headers, undefined)
    assert.equal(options.next.revalidate, 300)
    assert.ok(options.signal instanceof AbortSignal)
    if (mode === 'offline') throw new Error('offline')
    if (mode === 'missing') return new Response('', { status: 404 })
    if (mode === 'malformed') return new Response('{}')
    return Response.json({ data: wishlist })
  })
  assert.equal((await getShareWishlist('test-share')).title, wishlist.title)
  for (mode of ['offline', 'missing', 'malformed']) assert.equal(await getShareWishlist('test-share'), null)
  const before = calls
  assert.equal(await getShareWishlist('../invalid'), null)
  assert.equal(calls, before)
})
