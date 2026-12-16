const { test } = require('node:test')
const assert = require('node:assert/strict')
const { load } = require('./load.cjs')
const { giftSuggestions, photoSelection } = load('shared/gift-screenshot.ts')

test('заполнение по скриншоту сохраняет введённые вручную поля', () => {
  const gift = {
    title: 'Кружка Лес', price: 1290.5, description: 'Зелёная, 350 мл',
    marketplace: 'Wildberries', article: '128634721', link: 'https://shop.example/gift',
  }
  assert.deepEqual(giftSuggestions(gift, { title: 'Моя кружка', link: 'https://my.shop' }), {
    price: '1290.5', description: 'Зелёная, 350 мл\nWildberries · Артикул 128634721',
  })
  assert.deepEqual(giftSuggestions(gift, { description: 'Мои заметки', price: '0' }), {
    title: 'Кружка Лес', link: 'https://shop.example/gift',
  })
})

test('распознавание не добавляет неизвестную цену, сомнительную ссылку или лишние поля', () => {
  assert.deepEqual(giftSuggestions({ title: 'Шарф', price: 0, link: 'javascript:alert(1)', isMain: true }, {}), { title: 'Шарф' })
  assert.ok(giftSuggestions({ title: 'А', description: 'я'.repeat(1000), article: '12345' }, {}).description.length <= 1000)
})

test('границы распознанного фото пересчитываются в проценты, ошибочные координаты отбрасываются', () => {
  assert.deepEqual(photoSelection([39, 72, 958, 610]), { unit: '%', x: 3.9, y: 7.2, width: 91.9, height: 53.8 })
  for (const p of [undefined, [], [0, 0, 0, 0], [1, 2, 3], [-1, 0, 90, 800], [0, 0, 1001, 800]]) {
    assert.equal(photoSelection(p), undefined)
  }
})
