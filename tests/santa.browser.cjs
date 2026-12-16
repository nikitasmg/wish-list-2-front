const assert = require('node:assert/strict')
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright')

const mainSite = process.env.BASE || 'http://localhost:3000'
const origin = process.env.SANTA_ORIGIN || mainSite
const prefix = origin === mainSite ? '/santa' : ''
const santa = path => origin + prefix + path
const slug = 'Hny12345'
const id = '11111111-2222-4333-8444-555555555555'
const user = { id: 'test', username: 'test', displayName: 'Никита' }
const room = {
  slug, id, title: 'Новогодний обмен', organizerName: user.displayName,
  budget: 2000, exchangeDate: null, drawAt: null, participantsCount: 3, message: 'Встречаемся у ёлки.',
  status: 'open', drawnAt: null,
}

async function main() {
  const browser = await chromium.launch({ ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : { channel: 'msedge' }) })
  try {
    const page = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 390, height: 844 } })
    const errors = []
    let role = 'guest'
    let privateRequests = 0
    let recoveries = 0
    let linked = false
    let missing = false
    page.on('pageerror', error => errors.push(error.message))
    await page.addInitScript(() => localStorage.setItem('cookie_consent', '1'))
    await page.route('**/*', route => {
      const req = route.request()
      const url = new URL(req.url())
      if (!url.pathname.includes('/api/v1/')) {
        return [origin, mainSite].includes(url.origin) ? route.continue() : route.abort()
      }
      const path = url.pathname.split('/api/v1/')[1]
      const headers = {
        'access-control-allow-origin': req.headers().origin || origin, 'access-control-allow-credentials': 'true',
        'access-control-allow-headers': req.headers()['access-control-request-headers'] || 'content-type',
      }
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
      const respond = (json, status = 200) => route.fulfill({ status, headers, json })
      if (path === 'auth/csrf') return respond({ csrfToken: 'test-csrf' })
      if (path === 'auth/me' || path === 'users/me') return role === 'guest' ? respond({}, 401) : respond({ user })
      if (path.startsWith('santa/rooms')) privateRequests++
      if (path === 'santa/rooms') return respond({ data: [{ ...room, isOwner: role === 'owner', isParticipant: true }] })
      if (path === `santa/rooms/${id}/participants/two/recover` && req.method() === 'POST') {
        assert.equal(req.headers()['x-csrf-token'], 'test-csrf')
        recoveries++
        return respond({ data: true })
      }
      if (path === 'santa/rooms/' + id && role === 'owner') {
        return respond({ data: { room, giftsReady: 0, participants: [
          { id: 'one', name: user.displayName, ready: true, isOwner: true, canRecover: false },
          { id: 'two', name: 'Аня', ready: true, isOwner: false, canRecover: true },
        ] } })
      }
      if (path === 'santa/r/' + slug) return respond({ data: room })
      if (path === 'santa/r/' + slug + '/me/profile/code') {
        assert.equal(req.headers()['x-expected-user-id'], user.id)
        return respond({ data: true })
      }
      if (path === 'santa/r/' + slug + '/me/profile') {
        assert.equal(req.headers()['x-expected-user-id'], user.id)
        assert.equal(req.headers()['x-csrf-token'], 'test-csrf')
        if (missing) assert.deepEqual(req.postDataJSON(), { code: 'abcDEF123456' })
        else {
          assert.equal(req.headers()['x-santa-token'], 'synthetic-recovery-link-test')
          assert.deepEqual(req.postDataJSON(), { participantId: 'one' })
        }
        missing = false
        linked = true
        return respond({ data: true })
      }
      if (path === 'santa/r/' + slug + '/me') {
        if (missing) return respond({}, 404)
        return respond({ data: {
          linked, name: user.displayName, participantId: 'one', wishes: '', wishlistUrl: '', room,
          notify: { channel: 'email', email: 'test@example.org', emailVerified: true, ready: true },
          receiver: room.status === 'drawn' ? { name: 'Дарья', wishes: 'Коньки', wishlistUrl: '' } : null,
        } })
      }
      if (path === 'santa/r/' + slug + '/me/chat') return respond({ data: { messages: [] } })
      if (path === 'wishlists') return respond({ data: [] })
      return respond({}, 404)
    })

    const link = name => page.getByRole('link', { name, exact: true })
    const card = santa('/r/' + slug)
    const manage = santa('/rooms/' + id)
    await page.goto(santa('/'))
    await page.locator('#santa-title').waitFor()
    assert.equal(await page.locator('main').count(), 1)
    assert.equal(await page.locator('h1').count(), 1)
    for (const width of [320, 375, 390, 768, 851, 1024, 1440]) {
      await page.setViewportSize({ width, height: 850 })
      await page.waitForFunction(expected => window.innerWidth === expected, width)
      await page.evaluate(async () => {
        await document.fonts.ready
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      })
      const [guide, create] = await page.locator('section[aria-labelledby="santa-title"] a').evaluateAll(
        anchors => anchors.map(a => ({ href: a.href, ...a.getBoundingClientRect().toJSON() }))
      )
      assert.equal(create.href, santa('/rooms/new'))
      assert.ok(guide.right <= create.left && create.right <= width && create.height >= 44, 'Кнопки при ширине ' + width)
      assert.ok(Math.abs(guide.y + guide.height / 2 - create.y - create.height / 2) < 2)
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width)
    }
    await page.getByRole('button', { name: 'Переключить тему' }).click()
    await page.locator('html.light').waitFor()
    await page.locator('main a[href="#how"]').click()
    await page.waitForURL(url => url.hash === '#how')
    await page.locator('summary').first().press('Enter')
    assert.equal(await page.locator('details[open]').count(), 1)
    await page.setViewportSize({ width: 320, height: 820 })
    await page.getByRole('button', { name: 'Меню', exact: true }).click()
    const menu = page.getByRole('navigation', { name: 'Мобильная навигация' })
    assert.equal(await menu.getByText('Мои вишлисты').getAttribute('href'), mainSite + '/wishlist')
    await page.keyboard.press('Escape')
    await link('Создать комнату').first().click()
    await page.waitForURL(url => url.origin === mainSite && url.pathname === '/login')
    assert.equal(new URL(page.url()).searchParams.get('next'), santa('/rooms/new'))

    const token = 'synthetic-personal-link-test'
    await page.goto(card + '?t=' + token)
    await page.waitForURL(card)
    await page.getByText('Вы в комнате', { exact: true }).waitFor()
    assert.equal(await link('Вернуться в комнату').count(), 0)
    assert.equal(await link('Мои комнаты').count(), 0)
    assert.equal(privateRequests, 0)
    assert.ok(await page.locator('a').evaluateAll((anchors, secret) => anchors.every(a => !a.href.includes(secret)), token))
    assert.equal(await link('Вишлисты').getAttribute('href'), mainSite + '/')
    room.status = 'drawn'
    room.drawnAt = '2026-12-10T12:00:00Z'
    await page.goto(santa('/'))
    await page.goto(card + '#t=synthetic-recovery-link-test')
    await page.waitForURL(card)
    assert.equal(await page.evaluate(key => localStorage.getItem(key), 'santa:' + slug), 'synthetic-recovery-link-test')
    await page.locator('summary').filter({ hasText: room.title }).press('Enter')
    await page.getByText(room.message).waitFor()
    assert.equal(await page.getByRole('heading', { name: 'Дарья' }).count(), 0)
    assert.equal(privateRequests, 0)
    room.status = 'open'
    room.drawnAt = null

    await page.evaluate(() => localStorage.clear())
    await page.context().addCookies([...new Set([mainSite, origin])].map(url => ({
      name: 'auth_session', value: 'synthetic', url, httpOnly: true,
    })))
    role = 'member'
    await page.goto(santa('/'))
    await page.goto(card + '#t=synthetic-recovery-link-test')
    const bind = page.getByRole('button', { name: 'Привязать к профилю' })
    await bind.click()
    await page.getByRole('button', { name: 'Привязать', exact: true }).click()
    await bind.waitFor({ state: 'hidden' })
    assert.equal(await page.evaluate(key => localStorage.getItem(key), 'santa:' + slug), null)
    await page.reload()
    await page.getByText('Вы в комнате', { exact: true }).waitFor()
    missing = true
    linked = false
    room.status = 'drawn'
    await page.reload()
    await page.getByRole('button', { name: 'Получить код на почту' }).click()
    await page.getByLabel('Код привязки').fill('abcDEF123456')
    await bind.click()
    await page.getByRole('button', { name: 'Открыть конверт' }).waitFor()
    room.status = 'open'
    await link('Мои комнаты').waitFor()
    assert.equal(await link('Вернуться в комнату').count(), 0)
    await link('Мои комнаты').click()
    await page.waitForURL(santa('/rooms'))
    await page.getByText('Вы участник', { exact: false }).waitFor()

    role = 'owner'
    await page.reload()
    await page.getByRole('heading', { name: 'Я организатор' }).waitFor()
    await page.getByRole('heading', { name: 'Я участвую' }).waitFor()
    await page.goto(manage)
    const recover = page.getByRole('button', { name: 'Восстановить доступ — Аня' })
    await recover.click()
    await page.getByRole('button', { name: 'Отмена' }).click()
    await recover.waitFor()
    assert.equal(recoveries, 0)
    assert.equal(await page.getByRole('button', { name: /Восстановить доступ/ }).count(), 1)
    await link('Моя карточка').click()
    await page.waitForURL(card)
    await link('Вернуться в комнату').waitFor()
    assert.equal(await link('Вишлисты').getAttribute('href'), mainSite + '/wishlist')
    const header = page.locator('header').first()
    assert.ok(await header.evaluate(el => el.scrollWidth <= innerWidth))
    await link('Вернуться в комнату').click()
    await page.waitForURL(manage)
    await link('Моя карточка').waitFor()
    room.status = 'drawn'
    room.drawnAt = '2026-12-10T12:00:00Z'
    await page.goto(card)
    await page.getByRole('button', { name: 'Открыть конверт' }).click()
    await page.getByRole('heading', { name: 'Дарья' }).waitFor()
    await link('Вернуться в комнату').click()
    await page.waitForURL(manage)
    await recover.click()
    await page.getByRole('button', { name: 'Отправить ссылку' }).click()
    await page.getByText('Ссылка отправлена на почту участника').first().waitFor()
    assert.equal(recoveries, 1)
    await page.goto(santa('/'))
    await page.getByRole('button', { name: 'Мой аккаунт' }).click()
    assert.equal(await page.getByRole('button', { name: 'Меню', exact: true }).count(), 0)
    await page.getByRole('menuitem', { name: 'Мои комнаты' }).waitFor()
    await page.getByRole('menuitem', { name: 'Мои вишлисты' }).click()
    await page.waitForURL(mainSite + '/wishlist')
    assert.deepEqual(errors, [])
    console.log('Santa landing, navigation, mobile menu, room roles and return after the draw passed')
  } finally {
    await browser.close()
  }
}

main().catch(error => {
  console.error(error)
  process.exitCode = 1
})
