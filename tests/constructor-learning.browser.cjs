// BASE=http://localhost:3001 PLAYWRIGHT_MODULE=... node tests/constructor-learning.browser.cjs
// API is mocked: this test never reads or writes real wishlists.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright')
const assert = require('node:assert/strict')
const base = process.env.BASE || 'http://localhost:3001'
const id = '00000000-0000-0000-0000-000000000001'
const key = `constructor_learning_v1:${id}`

async function assertTextContrast(text, backgroundSelector) {
  await text.waitFor()
  const { foreground, background } = await text.evaluate((element, selector) => {
    const colors = css => css.match(/[\d.]+/g).slice(0, 3).map(Number)
    return {
      foreground: colors(getComputedStyle(element).color),
      background: colors(getComputedStyle(element.closest(selector)).backgroundColor),
    }
  }, backgroundSelector)
  function luminance(rgb) {
    const [r, g, b] = rgb.map(value => {
      const channel = value / 255
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const [low, high] = [luminance(foreground), luminance(background)].sort((a, b) => a - b)
  assert.ok((high + 0.05) / (low + 0.05) >= 4.5, `text contrast: ${foreground} on ${background}`)
}

async function main() {
  const browser = await chromium.launch({ headless: true, channel: 'msedge' })
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
    await context.addCookies([{ name: 'token', value: 'test', domain: 'localhost', path: '/' }])
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    const wishlist = {
      id, title: 'Праздник', description: '', cover: '', shortId: 'demo', userId: 'owner',
      blocksVersion: 3, presentsCount: 0, reservedCount: 0, viewsCount: 0,
      createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:01Z',
      location: { name: '' }, settings: { colorScheme: 'linen', showGiftAvailability: true },
      rows: [{ columns: 1 }],
      blocks: [{ id: 'cover', type: 'cover', row: 0, col: 0, colSpan: 1, title: 'Праздник', view: 'center', data: {} }],
    }
    let version = 1
    await page.route('**/*', async route => {
      const request = route.request(), url = new URL(request.url()), path = url.pathname
      if (path.includes('/api/v1/')) {
        if (path.endsWith('/auth/me')) return route.fulfill({ json: { user: { id: 'owner', username: 'Тест' } } })
        if (path.endsWith('/blocks') && request.method() === 'PUT') {
          Object.assign(wishlist, request.postDataJSON(), { updatedAt: `2026-01-01T00:00:${String(++version).padStart(2, '0')}Z` })
        }
        if (path.endsWith('/presents')) return route.fulfill({ json: { data: [] } })
        return route.fulfill({ json: { data: wishlist } })
      }
      if (url.hostname !== 'localhost' && !url.hostname.endsWith('gstatic.com') && !url.hostname.endsWith('googleapis.com')) return route.abort()
      return route.continue()
    })
    await page.goto(`${base}/wishlist/edit/${id}?learning=checklist`, { timeout: 120000 })
    const card = page.getByRole('region', { name: 'Обучение в конструкторе' })
    await card.waitFor({ timeout: 60000 })
    await card.getByText('0 из 4', { exact: true }).waitFor()

    // Out-of-order actions explain the activated context.
    await card.getByRole('button', { name: 'Добавить блок', exact: true }).click()
    await card.getByText(/Выберите в библиотеке/).waitFor()
    await page.getByRole('textbox', { name: 'Найти блок' }).fill('цитата')
    await page.getByRole('button', { name: /^Цитата/ }).last().click()
    await card.getByText('1 из 4', { exact: true }).waitFor()

    await card.getByRole('button', { name: 'Изменить текст', exact: true }).click()
    await page.locator('[aria-label="Настройки блока"] input').first().fill('Мой день рождения')
    await card.getByText('2 из 4', { exact: true }).waitFor()

    await card.getByRole('button', { name: 'Посмотреть результат', exact: true }).click()
    await card.getByText('3 из 4', { exact: true }).waitFor()
    await card.getByText(/Откройте предпросмотр/).waitFor()

    await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => { throw new Error('denied') } } }))
    await card.getByRole('button', { name: 'Поделиться страницей', exact: true }).click()
    await page.getByText('Не удалось скопировать ссылку', { exact: true }).waitFor()
    assert.ok(!(await page.evaluate(key => JSON.parse(localStorage.getItem(key)).completed, key)).includes('share'))
    await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async value => { window.copiedLink = value } } }))
    await page.getByRole('button', { name: 'Поделиться', exact: true }).click()
    await card.getByText('4 из 4', { exact: true }).waitFor()
    assert.equal(await page.evaluate(() => window.copiedLink), `${base}/s/demo`)

    await card.getByRole('button', { name: /Всё готово для первых гостей/ }).click()
    assert.equal(await card.getByRole('list').count(), 0)
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).visibility === 'collapsed', key)
    await page.reload()
    await card.getByText('4 из 4', { exact: true }).waitFor()
    assert.equal(await card.getByRole('list').count(), 0)
    await card.getByRole('button', { name: 'Скрыть обучение', exact: true }).click()
    await page.getByRole('button', { name: 'Помощь с конструктором', exact: true }).click()
    await card.getByRole('list').waitFor()
    await card.getByText('4 из 4', { exact: true }).waitFor()

    // The full constructor guidance stays out of the mobile editor.
    await page.setViewportSize({ width: 390, height: 844 })
    await card.waitFor({ state: 'hidden' })

    await page.setViewportSize({ width: 1440, height: 1000 })
    await page.goto(`${base}/wishlist/edit/${id}`)
    await page.waitForFunction(() => document.documentElement.classList.contains('dark'))
    const preselected = page.locator('article[data-block-id="cover"]')
    await preselected.click()
    const removeBlock = page.getByRole('button', { name: /Удалить блок/ })
    await removeBlock.waitFor()
    const contentBounds = await preselected.boundingBox()
    const actionsBounds = await removeBlock.boundingBox()
    assert.ok(actionsBounds.y + actionsBounds.height < contentBounds.y, 'block actions should sit fully above the content')
    await page.getByRole('button', { name: 'Начать практику' }).click({ timeout: 30000 })
    const tip = page.locator('.constructor-practice.driver-popover')
    await tip.getByText('Выберите блок').waitFor()
    await assertTextContrast(tip.locator('.driver-popover-instruction-text'), '.driver-popover-instruction')
    assert.equal(await removeBlock.count(), 0)
    await page.locator('article.driver-active-element').click()
    await tip.getByText('Настройки блока справа').waitFor()
    await tip.getByRole('button', { name: 'Попробовать добавить блок' }).click()
    await page.getByRole('button', { name: 'Добавить блок', exact: true }).click()
    await tip.getByText('Выберите блок в библиотеке').waitFor()
    await assertTextContrast(tip.locator('.driver-popover-instruction-text'), '.driver-popover-instruction')
    await page.getByRole('textbox', { name: 'Найти блок' }).fill('цитата')
    await page.getByRole('button', { name: /^Цитата/ }).last().click()
    await tip.getByText('Поставьте блоки рядом').waitFor()
    const source = page.locator('[data-practice-grip]')
    const destination = page.locator('[data-practice-drop]')
    const start = await source.boundingBox()
    const end = await destination.boundingBox()
    const dragBlock = await page.locator('article').filter({ has: source }).boundingBox()
    assert.ok(start.y + start.height < dragBlock.y, 'practice handle should sit fully above the content')
    const savedSideBySide = page.waitForResponse(response => {
      const request = response.request()
      if (request.method() !== 'PUT' || !new URL(request.url()).pathname.endsWith('/blocks') || !response.ok()) return false
      const blocks = request.postDataJSON().blocks
      const cover = blocks.find(block => block.id === 'cover')
      return cover && blocks.some(block => block.type === 'quote' && block.row === cover.row && block.col === cover.col + 1)
    })
    await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2)
    await page.mouse.down()
    await page.mouse.move(start.x + start.width / 2, start.y - 12, { steps: 4 })
    await page.mouse.move(end.x + end.width / 2, end.y + end.height / 2, { steps: 16 })
    await page.mouse.up()
    await tip.getByText('Блоки стоят рядом').waitFor()
    await tip.getByRole('button', { name: 'Готово' }).click()
    await tip.waitFor({ state: 'hidden' })
    await savedSideBySide
    const sideQuote = wishlist.blocks.find(block => block.type === 'quote' && block.col === 1)
    const quoteBounds = await page.locator(`article[data-block-id="${sideQuote.id}"]`).boundingBox()
    const controls = page.getByRole('group', { name: 'Управление блоком' })
    const controlBounds = await controls.boundingBox()
    const labelBounds = await controls.getByText('Цитата', { exact: true }).boundingBox()
    assert.ok(Math.abs(controlBounds.x - quoteBounds.x) < 1 && Math.abs(controlBounds.width - quoteBounds.width) < 1, 'block controls should align with the selected column')
    assert.ok(labelBounds.x >= quoteBounds.x && labelBounds.y + labelBounds.height < quoteBounds.y, 'block label should sit above the selected column')
    await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Практика по конструктору')
    await page.keyboard.press('Enter')
    await tip.getByText('Выберите блок').waitFor()
    await page.keyboard.press('Enter')
    await tip.getByText('Настройки блока справа').waitFor()
    await page.keyboard.press('Escape')
    await tip.waitFor({ state: 'hidden' })

    await page.evaluate(() => localStorage.setItem('theme', 'light'))
    await page.reload()
    await page.waitForFunction(() => document.documentElement.classList.contains('light'))
    await page.getByRole('button', { name: 'Практика по конструктору' }).click()
    await assertTextContrast(tip.locator('.driver-popover-instruction-text'), '.driver-popover-instruction')

    // Three narrow columns with the library open are the tightest desktop layout.
    await page.keyboard.press('Escape')
    await page.evaluate(() => localStorage.setItem('theme', 'dark'))
    wishlist.rows[0].columns = 3
    wishlist.blocks.push({ id: 'right-text', type: 'text', row: 0, col: 2, colSpan: 1, title: 'Привет!', data: { html: '<p>Текст блока.</p>' } })
    await page.setViewportSize({ width: 1024, height: 900 })
    await page.reload()
    await page.getByRole('button', { name: 'Добавить блок', exact: true }).click()
    const rightText = page.locator('article[data-block-id="right-text"]')
    await rightText.waitFor()
    const blockPositions = () => page.locator('article[data-block-id]').evaluateAll(blocks => blocks.map(block => {
      const { x, y, width, height } = block.getBoundingClientRect()
      return { x, y, width, height }
    }))
    const beforeSelection = await blockPositions()
    await rightText.getByText('Привет!', { exact: true }).click()
    const rightBounds = await rightText.boundingBox()
    const rightControls = await controls.boundingBox()
    assert.deepEqual(await blockPositions(), beforeSelection, 'selecting the block should not move or resize any block')
    const actionsMenu = controls.getByRole('button', { name: 'Действия с блоком' })
    const menuBounds = await actionsMenu.boundingBox()
    assert.ok(Math.abs(rightControls.x - rightBounds.x) < 1 && Math.abs(rightControls.width - rightBounds.width) < 1, 'controls should align with the third column')
    assert.ok(menuBounds.x + menuBounds.width <= rightBounds.x + rightBounds.width && menuBounds.y + menuBounds.height < rightBounds.y, 'the menu should fit above the narrow column')
    await actionsMenu.click()
    await page.getByRole('menuitem', { name: /Удалить блок/ }).waitFor()
    await page.getByRole('menuitem', { name: 'Настроить ряд' }).click()
    await page.getByRole('complementary', { name: 'Настройки ряда' }).waitFor()
    assert.deepEqual(await blockPositions(), beforeSelection, 'opening row settings should not move or resize any block')

    await rightText.getByText('Привет!', { exact: true }).click()
    const inspector = page.getByRole('complementary', { name: 'Настройки блока' })
    const textEditor = inspector.getByRole('textbox', { name: 'Текст блока' })
    await textEditor.waitFor({ timeout: 5000 })
    assert.equal(await rightText.locator('[contenteditable]').count(), 0)
    const paragraphStyle = inspector.getByRole('button', { name: /Стиль абзаца/ })
    await paragraphStyle.click({ timeout: 5000 })
    const normalStyle = page.getByRole('menuitemradio', { name: 'Обычный' })
    assert.equal(await normalStyle.getAttribute('aria-checked'), 'true')
    await assertTextContrast(normalStyle, '[role="menu"]')
    await page.getByRole('menuitemradio', { name: 'Заголовок', exact: true }).click()
    assert.match(await paragraphStyle.textContent(), /Заголовок/)
    await rightText.locator('h2').getByText('Текст блока.', { exact: true }).waitFor()
    await normalStyle.waitFor({ state: 'hidden' })
    await paragraphStyle.click()
    assert.equal(await page.getByRole('menuitemradio', { name: 'Заголовок', exact: true }).getAttribute('aria-checked'), 'true')
    await normalStyle.click()
    await normalStyle.waitFor({ state: 'hidden' })
    await paragraphStyle.click()
    await normalStyle.waitFor()
    await inspector.locator('input[value="Привет!"]').click()
    await normalStyle.waitFor({ state: 'hidden' })
    assert.equal(await page.evaluate(() => document.activeElement?.value), 'Привет!')
    await inspector.getByRole('button', { name: 'Ссылка', exact: true }).click()
    const linkInput = inspector.getByRole('textbox', { name: 'Адрес ссылки' })
    await linkInput.waitFor()
    await linkInput.press('Escape')
    await textEditor.fill('Текст из правой панели')
    await textEditor.press('Control+a')
    await inspector.getByRole('button', { name: 'Жирный', exact: true }).click()
    await rightText.locator('b, strong').getByText('Текст из правой панели', { exact: true }).waitFor()
    assert.equal(await inspector.getByRole('button', { name: 'Жирный', exact: true }).getAttribute('aria-pressed'), 'true')
    const savedText = page.waitForResponse(response => {
      const request = response.request()
      if (request.method() !== 'PUT' || !new URL(request.url()).pathname.endsWith('/blocks') || !response.ok()) return false
      return request.postDataJSON().blocks.some(block => block.id === 'right-text' && /<(b|strong)>Текст из правой панели<\/(b|strong)>/.test(block.data.html))
    })
    await savedText
    await textEditor.press('Control+Enter')
    await textEditor.fill('/цитата')
    await inspector.getByRole('option', { name: /Цитата/ }).waitFor()
    await textEditor.press('Enter')
    await inspector.getByPlaceholder('«Лучший праздник — тот, куда зовут лучших людей»').waitFor()
    await rightText.getByText('Текст из правой панели', { exact: true }).waitFor()

    const mediaRow = wishlist.rows.length
    wishlist.rows.push({ columns: 1 })
    wishlist.blocks.push({ id: 'empty-photo', type: 'media', row: mediaRow, col: 0, colSpan: 1, view: 'single', data: { images: [] } })
    await page.setViewportSize({ width: 1440, height: 1000 })
    await page.reload()
    const photo = page.locator('article[data-block-id="empty-photo"]')
    await photo.click()
    const heightHandle = photo.getByRole('slider', { name: 'Высота блока' })
    await heightHandle.scrollIntoViewIfNeeded()
    const beforePhoto = await photo.boundingBox()
    const handleBounds = await heightHandle.boundingBox()
    const handleX = handleBounds.x + handleBounds.width / 2
    const handleY = handleBounds.y + handleBounds.height / 2
    const savedPhoto = page.waitForResponse(response => {
      const request = response.request()
      if (request.method() !== 'PUT' || !new URL(request.url()).pathname.endsWith('/blocks') || !response.ok()) return false
      return request.postDataJSON().blocks.some(block => block.id === 'empty-photo' && block.data.aspect === '21:9' && block.data.images.length === 0)
    })
    await page.mouse.move(handleX, handleY)
    await page.mouse.down()
    await page.mouse.move(handleX, handleY - 150, { steps: 12 })
    await page.mouse.up()
    const resizedPhoto = await photo.boundingBox()
    assert.ok(resizedPhoto.height < beforePhoto.height - 30, 'an empty photo block should visibly resize')
    await savedPhoto
    await page.reload()
    await photo.waitFor()
    assert.ok(Math.abs((await photo.boundingBox()).height - resizedPhoto.height) < 1, 'saved empty photo height should survive a reload')

    assert.deepEqual(errors, [])
    console.log('PASS constructor practice, formatting menu and live state, and persistent empty photo resize')
  } finally {
    await browser.close()
  }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
