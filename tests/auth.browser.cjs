const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright')
const assert = require('node:assert/strict')
const base = process.env.BASE || 'http://localhost:3007'
const user = { id: '00000000-0000-0000-0000-000000000001', username: 'legacy', displayName: 'Никита', avatar: '' }
async function main() {
  const browser = await chromium.launch({ headless: true, channel: 'msedge' })
  try {
    const context = await browser.newContext({ viewport: { width: 1200, height: 1000 } })
    await context.addInitScript(() => localStorage.setItem('cookie_consent', '1'))
    await context.addCookies([{ name: 'auth_session', value: 'test-session', url: base, httpOnly: true }])
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    let settings = { userId: user.id, legacyLogin: user.username, email: null, pendingEmail: null, emailVerified: false, hasPassword: true, telegramLinked: false, giftEmailNotifications: false, securityNoticeVersion: 0, registrationPending: false }
    let sessions = [{ id: 'one', current: true, browser: 'Test browser', lastSeenAt: new Date().toISOString() }, { id: 'two', current: false, browser: 'Other browser', lastSeenAt: new Date().toISOString() }]
    const sent = []
    let analyticsRequests = 0
    let telegramUnavailable = true
    page.on('request', request => { if (/googletagmanager|mc\.yandex/.test(request.url())) analyticsRequests++ })
    await page.route('**/*', route => new URL(route.request().url()).origin === base ? route.continue() : route.abort())
    await page.route('https://telegram.org/**', route => route.fulfill({ contentType: 'text/javascript', body: `const current = document.currentScript;const callback = current.getAttribute('data-onauth').replace('(user)', '');const button=document.createElement('button');button.textContent='Тестовый вход Telegram';button.onclick=()=>window[callback]({id:42,first_name:'Friend',auth_date:123,hash:'test-signature'});current.parentElement.appendChild(button);` }))
    await page.route('**/api/v1/**', async route => {
      const req = route.request();const path = new URL(req.url()).pathname.replace('/api/v1/', '')
      const headers = { 'access-control-allow-origin': base, 'access-control-allow-credentials': 'true', 'access-control-allow-headers': 'content-type,x-csrf-token,x-expected-user-id', 'access-control-allow-methods': 'GET,POST,PATCH,DELETE,OPTIONS' }
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
      let body = {};try { body = req.postDataJSON() || {} } catch {}
      if (req.method() !== 'GET') { sent.push({ path, body }); assert.equal(req.headers()['x-csrf-token'], 'csrf') }
      let data = {};let status = 200
      if (path === 'auth/csrf') data = { csrfToken: 'csrf' }
      else if (path === 'auth/me' || path === 'users/me') data = { user }
      else if (path === 'auth/login') { status = 401;data = { error: 'неверный логин или пароль', code: 'credentials' } }
      else if (path === 'users/me/security') data = settings
      else if (path === 'auth/sessions') data = { sessions }
      else if (path === 'auth/reauth/password') data = { reauthToken: 'grant' }
      else if (path === 'users/me/email') { settings = { ...settings, pendingEmail: body.email };data = { message: 'Письмо отправлено' } }
      else if (path === 'users/me/notifications') { settings = { ...settings, giftEmailNotifications: body.giftEmailNotifications };data = settings }
      else if (path === 'users/me/security-notice') { settings = { ...settings, securityNoticeVersion: 1 };data = settings }
      else if (path === 'auth/sessions/revoke-others') { sessions = sessions.slice(0, 1);data = { message: 'Готово' } }
      else if (path === 'auth/email/confirm') data = { message: 'Почта подтверждена' }
      else if (path === 'auth/password/forgot') data = { message: 'Если для адреса доступно восстановление, письмо будет отправлено' }
      else if (path === 'auth/email/resend') data = { message: 'Если адрес ожидает подтверждения, письмо будет отправлено' }
      else if (path === 'auth/telegram/start') {
        if (telegramUnavailable) { status = 503; data = { error: 'сервис временно недоступен' } }
        else data = { state: 'test-state' }
      }
      else if (path === 'auth/telegram') { assert.equal(body.state, 'test-state');data = { user, csrfToken: 'csrf', purpose: 'login' } }
      return route.fulfill({ status, headers, contentType: 'application/json', body: JSON.stringify(data) })
    })
    await page.goto(`${base}/login?reason=session`)
    await page.getByRole('status').filter({ hasText: 'Сессия завершилась или вход был обновлён' }).waitFor()
    const retryTelegram = page.getByRole('button', { name: 'Повторить подключение' })
    await retryTelegram.waitFor()
    assert.equal(await page.locator('a[href="/registration"]').count(), 1)
    telegramUnavailable = false
    await retryTelegram.click()
    await page.getByRole('button', { name: 'Тестовый вход Telegram' }).waitFor()
    const loginMethod = page.getByLabel('Способ входа')
    const email = page.getByLabel('Почта', { exact: true })
    const initialLoginPositions = await loginFieldPositions(page)
    await assertMatchingControls(loginMethod, email)
    await email.focus()
    const inputFocus = await email.evaluate(element => getComputedStyle(element).boxShadow)
    await page.keyboard.press('Shift+Tab')
    assert.equal(await loginMethod.evaluate(element => document.activeElement === element), true)
    assert.notEqual(inputFocus, 'none')
    assert.equal(await loginMethod.evaluate(element => getComputedStyle(element).boxShadow), inputFocus)
    const methodBox = await loginMethod.boundingBox()
    await loginMethod.press('ArrowDown')
    const methodList = page.getByRole('listbox')
    await methodList.waitFor()
    const listBox = await methodList.boundingBox()
    assert.ok(methodBox && listBox && Math.abs(listBox.width - methodBox.width) <= 1)
    assert.notEqual(await methodList.evaluate(element => getComputedStyle(element).borderRadius), '0px')
    await page.keyboard.press('Escape')
    await methodList.waitFor({ state: 'hidden' })
    await loginMethod.and(page.locator(':focus')).waitFor()
    await loginMethod.press('ArrowDown')
    await methodList.getByRole('option', { name: 'По почте', exact: true }).waitFor()
    await page.keyboard.press('End')
    await methodList.getByRole('option', { name: 'По старому логину', exact: true }).and(page.locator(':focus')).waitFor()
    await page.keyboard.press('Enter')
    const legacyLogin = page.getByLabel('Старый логин', { exact: true })
    await legacyLogin.waitFor()
    assert.deepEqual(await loginFieldPositions(page), initialLoginPositions)
    await legacyLogin.fill('legacy')
    const password = page.getByLabel('Пароль', { exact: true })
    await password.fill('old')
    const revealPassword = page.getByRole('button', { name: 'Показать пароль' })
    const inputBox = await password.boundingBox()
    const revealBox = await revealPassword.boundingBox()
    assert.ok(inputBox && revealBox && revealBox.x > inputBox.x && revealBox.x + revealBox.width <= inputBox.x + inputBox.width)
    assert.ok(revealBox.y >= inputBox.y && revealBox.y + revealBox.height <= inputBox.y + inputBox.height)
    await password.press('Tab')
    await page.keyboard.press('Space')
    assert.equal(await password.getAttribute('type'), 'text')
    await page.getByRole('button', { name: 'Скрыть пароль' }).press('Space')
    assert.equal(await password.getAttribute('type'), 'password')
    assert.equal(await password.inputValue(), 'old')
    await page.getByRole('button', { name: 'Войти', exact: true }).click()
    await page.getByRole('alert').filter({ hasText: 'неверный логин или пароль' }).waitFor()
    assert.equal(sent.find(item => item.path === 'auth/login').body.method, 'legacy')
    await page.goto(`${base}/wishlist/settings`)
    await page.getByRole('heading', { name: 'Вход и безопасность' }).waitFor()
    await page.getByRole('button', { name: 'Позже', exact: true }).click()
    await page.getByRole('heading', { name: 'Новые настройки безопасности' }).waitFor({ state: 'hidden' })
    await page.getByRole('button', { name: 'Привязать почту', exact: true }).click()
    await page.getByLabel('Текущий пароль').fill('old')
    await page.getByRole('button', { name: 'Подтвердить паролем' }).click()
    await page.getByLabel('Новый адрес').fill('owner@example.org')
    await page.getByRole('button', { name: 'Отправить подтверждение' }).click()
    await page.getByText('Ожидает подтверждения: owner@example.org', { exact: true }).waitFor()
    assert.equal(await page.getByRole('checkbox', { name: 'Уведомлять на почту о событиях в складчинах' }).isEnabled(), false)
    settings = { ...settings, email: 'owner@example.org', pendingEmail: null, emailVerified: true }
    await page.reload()
    await page.getByRole('checkbox', { name: 'Уведомлять на почту о событиях в складчинах' }).click()
    await page.getByText('Настройка уведомлений сохранена', { exact: true }).waitFor()
    assert.equal(settings.giftEmailNotifications, true)
    await page.getByRole('button', { name: 'Выйти на остальных устройствах' }).click()
    await page.getByText('Остальные устройства вышли из аккаунта', { exact: true }).waitFor()
    assert.equal(sessions.length, 1)
    await page.screenshot({ path: '.superpowers/sdd/2026-12-10-auth-security/profile-desktop.png', fullPage: true })
    await page.setViewportSize({ width: 390, height: 844 })
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true)
    await page.screenshot({ path: '.superpowers/sdd/2026-12-10-auth-security/profile-mobile.png', fullPage: true })
    const before = sent.filter(item => item.path === 'auth/email/confirm').length
    await page.goto(`${base}/verify-email#token=test-mail-token&purpose=registration&next=%2Fs%2Fdemo`)
    await page.getByLabel('Новый пароль', { exact: true }).fill('Preview8')
    assert.equal(sent.filter(item => item.path === 'auth/email/confirm').length, before)
    assert.equal(new URL(page.url()).hash, '')
    await page.getByRole('button', { name: 'Подтвердить почту', exact: true }).click()
    await page.getByText('Почта подтверждена', { exact: true }).waitFor()
    assert.ok((await page.getByRole('link', { name: 'Войти в аккаунт' }).getAttribute('href')).includes('next=%2Fs%2Fdemo'))
    await page.goto(`${base}/forgot-password`)
    await page.getByLabel('Почта', { exact: true }).fill('owner@example.org')
    await page.getByRole('button', { name: 'Отправить письмо', exact: true }).click()
    await page.getByRole('status').filter({ hasText: 'Если для адреса доступно восстановление' }).waitFor()
    await page.goto(`${base}/resend-confirmation`)
    await page.getByLabel('Почта', { exact: true }).fill('owner@example.org')
    await page.getByRole('button', { name: 'Отправить письмо', exact: true }).click()
    await page.getByRole('status').filter({ hasText: 'Если адрес ожидает подтверждения' }).waitFor()
    await page.goto(`${base}/login?next=%2Fwishlist%2Fsettings`)
    const telegramLogin = page.getByRole('button', { name: 'Тестовый вход Telegram' })
    await telegramLogin.waitFor()
    const mobileLoginPositions = await loginFieldPositions(page)
    await loginMethod.click()
    await page.getByRole('option', { name: 'По старому логину', exact: true }).click()
    await legacyLogin.waitFor()
    assert.deepEqual(await loginFieldPositions(page), mobileLoginPositions)
    await loginMethod.click()
    await page.getByRole('option', { name: 'По почте', exact: true }).click()
    await email.waitFor()
    assert.deepEqual(await loginFieldPositions(page), mobileLoginPositions)
    await telegramLogin.click()
    await page.waitForURL('**/wishlist/settings')
    assert.ok(sent.some(item => item.path === 'auth/telegram'))
    assert.equal(analyticsRequests, 0, 'auth/profile pages must not start analytics')
    assert.deepEqual(errors, [])
    console.log('PASS: legacy login errors, profile/email reauth, notification opt-in, session revoke, activation POST, safe next, recovery, Telegram callback, mobile layout')
  } finally { await browser.close() }
}
async function loginFieldPositions(page) {
  const fields = [
    page.getByRole('combobox', { name: 'Способ входа' }),
    page.getByLabel('Пароль', { exact: true }),
    page.getByRole('button', { name: 'Войти', exact: true }),
  ]
  return Promise.all(fields.map(async field => Math.round((await field.boundingBox()).y)))
}
async function assertMatchingControls(select, input) {
  const fieldStyle = element => {
    const style = getComputedStyle(element)
    return [style.height, style.borderRadius, style.borderColor, style.fontSize, style.paddingLeft]
  }
  assert.deepEqual(await select.evaluate(fieldStyle), await input.evaluate(fieldStyle))
}
main().catch(error => { console.error(error); process.exitCode = 1 })
