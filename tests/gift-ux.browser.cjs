// Isolated UI contract tests. All API and Telegram traffic is intercepted.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright')
const assert = require('node:assert/strict')
const base = process.env.BASE || 'http://localhost:3000'
const wid = '44444444-4444-4444-8444-444444444444'
const pid = '55555555-5555-4555-8555-555555555555'
const owner = '11111111-1111-4111-8111-111111111111'
const visitor = '22222222-2222-4222-8222-222222222222'
const next = `/gifts/${pid}`
const wishlist = {
  id: wid, title: 'Праздник', description: '', cover: '', shortId: 'gift-demo', userId: owner,
  blocksVersion: 3, presentsCount: 1, reservedCount: 0, viewsCount: 0,
  createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:01Z', location: { name: '' },
  settings: { colorScheme: 'dark', showGiftAvailability: true }, rows: [{ columns: 1 }],
  blocks: [{ id: 'gifts', type: 'wishlist', row: 0, col: 0, colSpan: 1, title: 'Подарки', view: 'cards', data: {} }],
}
const gift = { id: pid, wishlistId: wid, title: 'Большая мечта', price: 15000, type: 'single', poolConfigured: true, reserved: false }

async function main() {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM || '/usr/bin/chromium', args: ['--no-sandbox'] })
  const contexts = []
  const errors = []
  async function setup(isOwner, mobile = false) {
    const context = await browser.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 1000 } })
    contexts.push(context)
    await context.addInitScript(() => { localStorage.setItem('cookie_consent', '1'); localStorage.setItem('constructor_practice_seen_v1', '1') })
    let signed = isOwner, pending = false, failCreate = true
    const writes = [], created = []
    if (signed) await context.addCookies([{ name: 'auth_session', value: 'synthetic', url: base, httpOnly: true }])
    const page = await context.newPage()
    page.setDefaultTimeout(10000)
    page.on('pageerror', e => errors.push(e.message))
    await context.route('**/*', async route => {
      const request = route.request(), url = new URL(request.url())
      if (!url.pathname.includes('/api/v1/')) return url.origin === base ? route.continue() : route.abort()
      const path = url.pathname.split('/api/v1/')[1], method = request.method()
      if (process.env.DEBUG_GIFT_UX) console.log(isOwner ? 'OWNER' : 'GUEST', method, path)
      const headers = { 'access-control-allow-origin': base, 'access-control-allow-credentials': 'true', 'access-control-allow-headers': request.headers()['access-control-request-headers'] || 'content-type', 'access-control-allow-methods': 'GET,POST,PUT,OPTIONS' }
      const reply = (json, status = 200) => route.fulfill({ json, status, headers })
      if (method === 'OPTIONS') return route.fulfill({ status: 204, headers })
      if (method !== 'GET') writes.push({ path, data: request.postData() })
      const user = { id: isOwner ? owner : visitor, username: isOwner ? 'owner' : 'visitor', displayName: 'Друг' }
      if (path === 'auth/csrf') return reply({ csrfToken: 'csrf', ...(signed ? { userId: user.id } : {}) })
      if (path === 'auth/me' || path === 'users/me') return signed ? reply({ user }) : reply({ code: 'unauthenticated', error: 'требуется вход' }, 401)
      if (path === 'users/me/security') return reply({ userId: user.id, registrationPending: pending, emailVerified: !pending, hasPassword: true })
      if (path === 'auth/register' || path === 'auth/login') {
        signed = true; pending = path === 'auth/register'
        await context.addCookies([{ name: 'auth_session', value: 'synthetic', url: base, httpOnly: true }])
        return reply({ user, csrfToken: 'csrf' })
      }
      if (path === 'auth/email/confirm') {
        signed = false; pending = false
        await context.clearCookies()
        return reply({ message: 'Адрес подтверждён' })
      }
      if (path === 'auth/telegram/start') return reply({ state: 'synthetic-state' })
      if (path === `gifts/${pid}`) return reply({ error: 'сбор недоступен' }, 404)
      if ((path === `wishlists/${wid}/presents` || path === `wishlists/${wid}/presents/with-pool`) && method === 'POST') {
        if (failCreate) { failCreate = false; return reply({ error: 'Не удалось сохранить подарок' }, 503) }
        const multipart = request.postData()
        const pooled = multipart.includes('name="pool_target"')
        const result = { ...gift, id: pooled ? pid : '66666666-6666-4666-8666-666666666666', poolConfigured: pooled }
        created.push(result)
        return reply({ data: result }, 201)
      }
      if (path.endsWith('/presents')) return reply({ data: isOwner ? created : [gift] })
      if (path.startsWith('wishlists/')) return reply({ data: wishlist })
      return reply({})
    })
    return { page, context, writes, created }
  }
  try {
    const own = await setup(true)
    await own.page.goto(`${base}/wishlist/${wid}`)
    await own.page.getByRole('button', { name: 'Добавить подарок' }).click()
    const modal = own.page.getByRole('dialog')
    await modal.getByLabel('Название', { exact: true }).fill('Большая мечта')
    await modal.getByRole('switch', { name: 'Можно подарить в складчину' }).click()
    await modal.getByLabel('Цель складчины, ₽').fill('0')
    await modal.getByRole('button', { name: 'Добавить', exact: true }).click()
    await modal.getByText('Укажите цель от 0,01 до 100 000 000 ₽').waitFor()
    assert.equal(own.writes.filter(w => w.path.includes('/presents')).length, 0)
    await modal.getByLabel('Цель складчины, ₽').fill('15000,50')
    if (process.env.SCREENSHOT_DIR) {
      await modal.evaluate(element => { element.scrollTop = 0 })
      await own.page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/create-pool.png`, animations: 'disabled' })
    }
    await modal.getByRole('button', { name: 'Добавить', exact: true }).click()
    await modal.getByText('Не удалось сохранить подарок', { exact: true }).waitFor()
    assert.equal(await modal.getByLabel('Цель складчины, ₽').inputValue(), '15000,50')
    await modal.getByRole('button', { name: 'Добавить', exact: true }).click()
    await modal.waitFor({ state: 'hidden' })
    assert.equal(own.created.length, 1)
    assert.ok(own.writes.some(w => w.path.endsWith('/presents/with-pool')))
    assert.match(own.writes.find(w => /1500050/.test(w.data)).data, /name="pool_target"\r\n\r\n1500050/)
    assert.ok(!own.writes.some(w => w.path.endsWith('/config')))
    await own.page.getByRole('button', { name: 'Добавить подарок' }).click()
    await modal.getByLabel('Название', { exact: true }).fill('Обычный подарок')
    assert.equal(await modal.getByRole('switch').getAttribute('aria-checked'), 'false')
    await modal.getByRole('button', { name: 'Добавить', exact: true }).click()
    await modal.waitFor({ state: 'hidden' })
    assert.equal(own.created.length, 2)
    assert.equal(own.created[1].poolConfigured, false)

    const guest = await setup(false, true)
    await guest.page.goto(`${base}/s/gift-demo`)
    await guest.page.getByRole('button', { name: 'Подарить в складчину' }).first().click()
    assert.equal(new URL(guest.page.url()).pathname, '/s/gift-demo')
    const popover = guest.page.getByRole('dialog', { name: 'Участие в складчине' })
    await popover.getByText('Объединитесь ради подарка').waitFor()
    const bounds = await popover.boundingBox()
    assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= 391)
    if (process.env.SCREENSHOT_DIR) await guest.page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/guest-popover.png`, animations: 'disabled' })
    assert.equal(await popover.getByRole('link', { name: 'Уже есть аккаунт? Войти' }).getAttribute('href'), `/login?next=${encodeURIComponent(next)}`)
    await popover.getByRole('link', { name: 'Зарегистрироваться' }).click()
    await guest.page.waitForLoadState('networkidle')
    await guest.page.getByLabel('Как вас зовут').fill('Друг')
    await guest.page.getByLabel('Почта', { exact: true }).fill('synthetic@example.org')
    await guest.page.getByLabel('Пароль', { exact: true }).fill('GiftPass8')
    await guest.page.getByRole('checkbox', { name: /Я принимаю/ }).check()
    await guest.page.getByRole('button', { name: 'Создать аккаунт' }).click()
    await guest.page.waitForURL(`${base}${next}`)
    await guest.page.getByText(/Аккаунт создан. Подтвердите почту/).waitFor()
    const registration = JSON.parse(guest.writes.find(w => w.path === 'auth/register').data)
    assert.equal(registration.next, next)
    await guest.page.goto(`${base}/verify-email#token=synthetic-token&purpose=registration&next=${encodeURIComponent(base + next)}`)
    await guest.page.getByLabel('Новый пароль', { exact: true }).fill('Confirmed8')
    await guest.page.getByRole('button', { name: 'Подтвердить почту', exact: true }).click()
    await guest.page.getByRole('link', { name: 'Войти в аккаунт' }).click()
    await guest.page.getByLabel('Почта', { exact: true }).fill('synthetic@example.org')
    await guest.page.getByLabel('Пароль', { exact: true }).fill('Confirmed8')
    await guest.page.getByRole('button', { name: 'Войти', exact: true }).click()
    await guest.page.waitForURL(`${base}${next}`)
    await guest.page.getByRole('button', { name: 'Вступить в складчину' }).waitFor()
    await guest.page.goto(`${base}/s/gift-demo`)
    assert.equal(await guest.page.getByRole('link', { name: 'Подарить в складчину' }).first().getAttribute('href'), next)
    await guest.page.getByRole('link', { name: 'Подарить в складчину' }).first().click()
    await guest.page.waitForURL(`${base}${next}`)
    assert.deepEqual(errors, [])
    console.log('PASS: inline pool creation, precise amounts, validation/retry, ordinary gifts, mobile popover, registration and email/login return to gift')
  } catch (error) {
    console.error('PAGE ERRORS', errors)
    for (const context of contexts) for (const page of context.pages()) {
      console.error('PAGE', page.url(), await page.locator('body').innerText())
    }
    throw error
  } finally { for (const context of contexts) await context.close(); await browser.close() }
}
main().catch(e => { console.error(e); process.exitCode = 1 })
