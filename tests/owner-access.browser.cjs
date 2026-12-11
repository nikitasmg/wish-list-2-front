// Real synthetic API only; run against the local gift-preview fixture.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright')
const assert = require('node:assert/strict')
const base = process.env.BASE || 'http://localhost:3000'
const api = process.env.API_BASE || `${base}/api/v1`
const wid = '44444444-4444-4444-8444-444444444444'
const pause = () => new Promise(resolve => setTimeout(resolve, 1100))
async function main() {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM || '/usr/bin/chromium', args: ['--no-sandbox'] })
  const contexts = []
  const errors = []
  async function account(name) {
    await pause()
    const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } })
    contexts.push(context)
    await context.addInitScript(() => { localStorage.setItem('cookie_consent', '1'); localStorage.setItem('constructor_practice_seen_v1', '1') })
    await context.route('**/*', route => [base, new URL(api).origin].includes(new URL(route.request().url()).origin) ? route.continue() : route.abort())
    const csrf = await (await context.request.get(`${api}/auth/csrf`)).json()
    const login = await context.request.post(`${api}/auth/login`, { headers: { Origin: base, 'X-CSRF-Token': csrf.csrfToken }, data: { method: 'email', identifier: `${name}@example.org`, password: 'PreviewGiftAa8' } })
    assert.equal(login.status(), 200, await login.text())
    return context
  }
  try {
    const anon = await browser.newContext()
    contexts.push(anon)
    assert.equal((await anon.request.get(`${api}/wishlists/${wid}`)).status(), 401)
    assert.equal((await anon.request.get(`${api}/wishlists/s/mvp-gft-one`)).status(), 200)
    const stranger = await account('boris')
    const foreign = await stranger.request.get(`${api}/wishlists/${wid}`)
    assert.equal(foreign.status(), 403)
    assert.equal((await foreign.json()).data, undefined)
    const page = await stranger.newPage()
    page.on('pageerror', e => errors.push(e.message))
    let writes = 0
    let presentReads = 0
    page.on('request', request => {
      if (/\/api\/v1\/(wishlists|presents|gifts)\//.test(request.url()) && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method())) writes++
      if (request.method() === 'GET' && request.url().includes(`/wishlists/${wid}/presents`)) presentReads++
    })
    for (const path of [`/wishlist/edit/${wid}`, `/wishlist/edit/${wid}?add=gift`, `/wishlist/${wid}`]) {
      await pause()
      await page.goto(`${base}${path}`)
      await page.getByRole('heading', { name: 'Нет доступа к редактору', exact: true }).waitFor()
      assert.equal(await page.getByRole('navigation', { name: 'Раздел', exact: true }).count(), 0)
      assert.equal(await page.getByRole('button', { name: 'Добавить подарок', exact: true }).count(), 0)
    }
    assert.equal(writes, 0, 'foreign editor must never mount autosave')
    assert.equal(presentReads, 0, 'foreign management must not mount presents')
    const owner = await account('owner')
    const before = await (await owner.request.get(`${api}/wishlists/${wid}`)).json()
    await pause()
    const csrf = await (await stranger.request.get(`${api}/auth/csrf`)).json()
    const headers = { Origin: base, 'X-CSRF-Token': csrf.csrfToken }
    assert.equal((await stranger.request.put(`${api}/wishlists/${wid}`, { headers, form: { title: 'FORBIDDEN-CHANGE' } })).status(), 403)
    assert.equal((await stranger.request.put(`${api}/wishlists/${wid}/blocks`, { headers, data: [] })).status(), 403)
    assert.equal((await stranger.request.delete(`${api}/wishlists/${wid}`, { headers })).status(), 403)
    const after = await (await owner.request.get(`${api}/wishlists/${wid}`)).json()
    assert.deepEqual(after, before)
    await pause()
    const ownerPage = await owner.newPage()
    ownerPage.on('pageerror', e => errors.push(e.message))
    await ownerPage.goto(`${base}/wishlist/edit/${wid}`)
    await ownerPage.getByRole('navigation', { name: 'Раздел', exact: true }).waitFor()
    await pause()
    await ownerPage.goto(`${base}/wishlist/${wid}`)
    await ownerPage.getByRole('button', { name: 'Добавить подарок', exact: true }).waitFor()
    assert.deepEqual(errors, [])
    console.log('PASS: anonymous UUID 401, foreign UUID 403, public short URL 200; both owner pages protected; no autosave; writes 403 and unchanged document; owner editor works')
  } finally { for (const context of contexts) await context.close(); await browser.close() }
}
main().catch(e => { console.error(e); process.exitCode = 1 })
