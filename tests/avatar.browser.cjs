const assert = require('node:assert/strict')
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = process.env.BASE || 'http://localhost:3000'

// Four quadrants make it possible to distinguish rotations from mirror images.
async function jpegFixture(page) {
  const data = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 120
    canvas.height = 80
    const ctx = canvas.getContext('2d')
    for (const [index, color] of ['red', 'lime', 'blue', 'white'].entries()) {
      ctx.fillStyle = color
      ctx.fillRect(index % 2 * 60, Math.floor(index / 2) * 40, 60, 40)
    }
    return canvas.toDataURL('image/jpeg', 0.96).split(',')[1]
  })
  return Buffer.from(data, 'base64')
}

function withOrientation(jpeg, orientation) {
  const app1 = Buffer.from('ffe1002245786966000049492a0008000000010012010300010000000100000000000000', 'hex')
  app1.writeUInt16LE(orientation, 28)
  return Buffer.concat([jpeg.subarray(0, 2), app1, jpeg.subarray(2)])
}

async function pixels(image) {
  return image.evaluate(async img => {
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = img.naturalWidth
    canvas.height = img.naturalHeight
    const ctx = canvas.getContext('2d')
    ctx.drawImage(img, 0, 0)
    const colors = []
    for (const y of [0.25, 0.75]) for (const x of [0.25, 0.75]) {
      const [r, g, b] = ctx.getImageData(canvas.width * x, canvas.height * y, 1, 1).data
      colors.push(Math.min(r, g, b) > 200 ? 'W' : r > 200 ? 'R' : g > 200 ? 'G' : 'B')
    }
    return [canvas.width, canvas.height, colors.join('')]
  })
}

async function main() {
  const browser = await chromium.launch({ channel: 'msedge' })
  try {
    const page = await browser.newPage({ viewport: { width: 375, height: 812 } })
    const user = { id: 'guest-test', username: 'test', displayName: 'Тест', avatar: '' }
    let saves = 0
    const errors = []
    page.on('pageerror', err => errors.push(err.message))
    await page.addInitScript(() => localStorage.setItem('cookie_consent', '1'))
    await page.context().addCookies([{ name: 'auth_session', value: 'synthetic', url: base, httpOnly: true }])
    await page.route('**/*', async route => {
      const req = route.request()
      const url = new URL(req.url())
      if (!url.pathname.includes('/api/v1/')) return url.origin === base ? route.continue() : route.abort()
      const path = url.pathname.split('/api/v1/')[1]
      const headers = {
        'access-control-allow-origin': base, 'access-control-allow-credentials': 'true',
        'access-control-allow-headers': req.headers()['access-control-request-headers'] || 'content-type',
        'access-control-allow-methods': 'GET,PATCH,OPTIONS',
      }
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
      if (req.method() === 'PATCH' && path === 'users/me') {
        const form = await new Response(req.postDataBuffer(), { headers: req.headers() }).formData()
        const file = form.get('avatar')
        assert.match(file.type, /^image\/(webp|png)$/)
        const bytes = Buffer.from(await file.arrayBuffer())
        assert.equal(bytes.includes('Exif'), false)
        user.avatar = 'data:' + file.type + ';base64,' + bytes.toString('base64')
        saves++
      }
      const json = path === 'auth/csrf' ? { csrfToken: 'test' }
        : path === 'auth/sessions' ? { sessions: [] }
        : path === 'users/me/security' ? { userId: user.id, securityNoticeVersion: 1, hasPassword: true, emailVerified: true }
        : { user }
      return route.fulfill({ json, headers })
    })

    await page.goto(base + '/wishlist/settings')
    const avatar = page.getByRole('button', { name: 'Выбрать фото профиля' })
    await avatar.waitFor()
    const jpeg = await jpegFixture(page)
    const expected = ['RGBW', 'GRWB', 'WBGR', 'BWRG', 'RBGW', 'BRWG', 'WGBR', 'GWRB']
    for (let orientation = 1; orientation <= 8; orientation++) {
      const size = orientation >= 5 ? [80, 120] : [120, 80]
      const result = [...size, expected[orientation - 1]]
      await page.locator('input[type=file]').setInputFiles({
        name: 'phone.jpg', mimeType: 'image/jpeg', buffer: withOrientation(jpeg, orientation),
      })
      const preview = avatar.locator('img[src^="blob:"]')
      assert.deepEqual(await pixels(preview), result, 'preview EXIF ' + orientation)
      await page.getByRole('button', { name: 'Сохранить', exact: true }).click()
      const saved = avatar.locator('img[src^="data:"]')
      assert.deepEqual(await pixels(saved), result, 'upload EXIF ' + orientation)
    }
    assert.equal(saves, 8)
    assert.deepEqual(errors, [])
    console.log('PASS: profile preview and uploaded file for all eight EXIF orientations')
  } finally {
    await browser.close()
  }
}

main().catch(error => {
  console.error(error)
  process.exitCode = 1
})
