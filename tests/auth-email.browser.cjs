const assert = require('node:assert/strict')
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright')

const base = process.env.BASE || 'http://localhost:3008'
const user = { id: '00000000-0000-0000-0000-000000000001', username: 'test', displayName: 'Никита' }
const settings = { userId: user.id, legacyLogin: user.username, email: 'old@example.org', pendingEmail: 'new@example.org', emailVerified: true, hasPassword: true,
  telegramLinked: false, giftEmailNotifications: false, securityNoticeVersion: 1, registrationPending: false }

async function main() {
  const browser = await chromium.launch({ channel: 'msedge' })
  try {
    const context = await browser.newContext()
    await context.addInitScript(() => localStorage.setItem('cookie_consent', '1'))
    await context.addCookies([{ name: 'auth_session', value: 'test-session', url: base, httpOnly: true }])
    const page = await context.newPage()
    const writes = []
    await page.route('**/*', route => new URL(route.request().url()).origin === base ? route.continue() : route.abort())
    await page.route('**/api/v1/**', async route => {
      const request = route.request()
      const path = new URL(request.url()).pathname.replace('/api/v1/', '')
      const headers = { 'access-control-allow-origin': base, 'access-control-allow-credentials': 'true',
        'access-control-allow-headers': request.headers()['access-control-request-headers'] || 'content-type',
        'access-control-allow-methods': 'GET,POST,OPTIONS' }
      if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
      if (request.method() !== 'GET') writes.push({ path, body: request.postDataJSON() })
      const responses = {
        'auth/csrf': { csrfToken: 'csrf', userId: user.id }, 'auth/me': { user }, 'users/me': { user },
        'auth/register': { user, csrfToken: 'csrf' }, 'users/me/security': settings, 'auth/sessions': { sessions: [] },
        'auth/reauth/password': { reauthToken: 'email-grant' }, 'users/me/email': { message: 'Письмо отправлено' },
      }
      return route.fulfill({ headers, json: responses[path] ?? {} })
    })

    await page.goto(`${base}/login`)
    assert.equal(await page.getByRole('link', { name: 'Не пришло письмо подтверждения?' }).getAttribute('href'), '/resend-confirmation')

    await page.goto(`${base}/registration?next=%2Fs%2Fexample`)
    assert.equal(await page.getByRole('link', { name: 'Не пришло письмо подтверждения?' }).getAttribute('href'), '/resend-confirmation')
    await page.getByLabel('Как вас зовут').fill('Никита')
    await page.getByLabel('Почта', { exact: true }).fill('new@example.org')
    await page.getByLabel('Пароль', { exact: true }).fill('Preview8')
    await page.getByRole('checkbox', { name: /Я принимаю/ }).check()
    await page.getByRole('button', { name: 'Создать аккаунт' }).click()
    await page.getByRole('heading', { name: 'Проверьте почту' }).waitFor()
    assert.equal(new URL(page.url()).pathname, '/registration')
    assert.equal(writes.find(entry => entry.path === 'auth/register').body.next, '/s/example')
    assert.equal(await page.getByRole('link', { name: 'Продолжить' }).getAttribute('href'), '/s/example')
    assert.equal(await page.getByRole('link', { name: 'Открыть настройки почты' }).getAttribute('href'), '/wishlist/settings#security')

    await page.goto(`${base}/verify-email#token=test-email-link&purpose=email_link`)
    const repeatLink = page.getByRole('link', { name: 'Запросить новое письмо в профиле' })
    assert.equal(await repeatLink.getAttribute('href'), '/wishlist/settings#security')
    await repeatLink.click()
    await page.getByRole('button', { name: 'Отправить письмо повторно' }).click()
    await page.getByLabel('Текущий пароль').fill('test-password')
    await page.getByRole('button', { name: 'Подтвердить паролем' }).click()
    await page.getByRole('button', { name: 'Отправить подтверждение' }).click()
    await page.getByRole('status').filter({ hasText: 'Новое письмо подтверждения поставлено в очередь' }).waitFor()
    assert.deepEqual(writes.find(entry => entry.path === 'users/me/email').body, { email: 'new@example.org', reauthToken: 'email-grant' })
    assert.equal(writes.some(entry => entry.path === 'auth/email/resend'), false)
    console.log('PASS: resend links, registration confirmation with return URL, and authenticated email-change resend')
  } finally {
    await browser.close()
  }
}

main().catch(error => { console.error(error); process.exitCode = 1 })
