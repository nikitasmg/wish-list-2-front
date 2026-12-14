const assert = require('node:assert/strict')
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright')

const base = process.env.BASE || 'http://localhost:3000'

async function checkButtons(page, secondaryHref) {
  const links = page.locator('section[aria-labelledby="landing-title"] a')
  assert.deepEqual(await links.evaluateAll(items => items.map(item => item.getAttribute('href'))),
    [secondaryHref, '/wishlist/create'])
  for (const width of [320, 375, 390, 768, 851, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    await page.evaluate(() => document.fonts.ready)
    const [left, right] = await Promise.all([links.first().boundingBox(), links.last().boundingBox()])
    assert.ok(left && right && left.x + left.width <= right.x, 'Кнопка создания справа при ' + width)
    assert.ok(Math.abs(left.y + left.height / 2 - right.y - right.height / 2) < 2)
    assert.ok(left.x >= 0 && right.x + right.width <= width && right.height >= 44)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width)
  }
}

async function main() {
  const browser = await chromium.launch({ channel: 'msedge' })
  try {
    const page = await browser.newPage({ reducedMotion: 'reduce' })
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.addInitScript(() => localStorage.setItem('cookie_consent', '1'))
    let user = null
    await page.route('**/*', route => {
      const url = new URL(route.request().url())
      if (url.pathname.endsWith('/system-templates')) {
        return route.fulfill({
          json: { data: { categories: [], templates: [{
            id: 'wedding', blocks: [{ type: 'location', row: 1, col: 0, data: { name: 'Загородный парк' } }],
          }] } },
          headers: { 'access-control-allow-origin': base, 'access-control-allow-credentials': 'true' },
        })
      }
      if (url.pathname.endsWith('/users/me')) {
        return route.fulfill({
          status: user ? 200 : 401,
          json: user ? { user } : {},
          headers: { 'access-control-allow-origin': base, 'access-control-allow-credentials': 'true' },
        })
      }
      return url.origin === base ? route.continue() : route.abort()
    })

    await page.goto(base)
    await checkButtons(page, '#how')
    await page.locator('html.dark').waitFor()
    await page.getByRole('button', { name: 'Переключить тему' }).click()
    await page.locator('html.light').waitFor()
    await page.locator('a[href="#how"]').click()
    await page.waitForURL('**/#how')
    await page.locator('summary').first().press('Enter')
    assert.equal(await page.locator('details[open]').count(), 1)
    await page.locator('#how a[href="/how-it-works"]').click()
    await page.waitForURL('**/how-it-works')
    await page.locator('html.light').waitFor()
    await checkButtons(page, '/wishlist-for')

    const steps = page.getByRole('navigation', { name: 'Шаги' }).getByRole('link')
    assert.equal(await steps.count(), 6)
    for (const step of await steps.all()) {
      const target = await step.getAttribute('href')
      await step.click()
      await page.waitForURL('**/how-it-works' + target)
      assert.ok(await page.locator(target).evaluate(el => el.getBoundingClientRect().top < innerHeight))
    }

    await page.setViewportSize({ width: 375, height: 812 })
    const menu = page.getByRole('navigation', { name: 'Мобильная навигация' })
    await page.getByRole('button', { name: 'Меню' }).click()
    await menu.getByRole('link', { name: 'Зарегистрироваться' }).waitFor()
    await page.keyboard.press('Escape')
    await menu.waitFor({ state: 'hidden' })
    await page.goto(base + '/wishlist-for')
    const cards = page.locator('main a[href^="/wishlist-for/"]')
    const links = await cards.evaluateAll(items => items.map(item => item.getAttribute('href')))
    assert.ok(links.length >= 13)
    assert.equal(new Set(links).size, links.length)
    await page.getByRole('button', { name: 'Свадьба', exact: true }).click()
    assert.equal(await cards.count(), 1)
    await cards.first().click()
    await page.waitForURL('**/wishlist-for/wedding')
    await page.getByRole('heading', { name: 'Вишлист на свадьбу', exact: true }).waitFor()
    await page.getByText('Что ещё есть в шаблоне').click()
    await page.getByText('Загородный парк').waitFor()
    assert.equal(await page.getByRole('link', { name: 'Взять за основу' }).getAttribute('href'), '/wishlist/create?template=wedding')
    await page.goto(base + '/wishlist-for/new-year')
    await page.getByRole('heading', { name: 'Вишлист на Новый год' }).waitFor()
    assert.equal(await page.locator('main a[href="/wishlist/create"]').count(), 2)

    user = { id: 'guest-test', username: 'test', displayName: 'Тест' }
    await page.goto(base)
    await page.getByRole('button', { name: 'Мой аккаунт' }).click()
    assert.equal(await page.getByRole('button', { name: 'Меню', exact: true }).count(), 0)
    for (const name of ['Настройки профиля', 'Шаблоны', 'Как это работает', 'Блог', 'Мои вишлисты', 'Тайный Санта', 'Выйти']) {
      await page.getByRole('menuitem', { name, exact: true }).waitFor()
    }
    assert.deepEqual(errors, [])
    console.log('Лендинг и инструкция — кнопки, темы, шаги, FAQ, меню и профиль проверены')
  } finally {
    await browser.close()
  }
}

main().catch(error => {
  console.error(error)
  process.exitCode = 1
})
