const { test } = require('node:test')
const assert = require('node:assert/strict')
const { load } = require('./load.cjs')
const { readLearning, observeBlocks, completeStep } = load('shared/constructor-learning.ts')
const block = (id, type, data = {}, extra = {}) => ({ id, type, row: 0, col: 0, colSpan: 1, data, ...extra })

test('invalid saved learning falls back safely; only known steps and visibility are restored', () => {
  for (const raw of [null, 'broken', 'null', '[]']) {
    assert.deepEqual(readLearning(raw), { completed: [], visibility: 'open' })
  }
  assert.deepEqual(readLearning('{"completed":["text","unknown","text",42],"visibility":"hidden"}'), { completed: ['text'], visibility: 'hidden' })
  assert.equal(readLearning('{"visibility":"invalid"}').visibility, 'open')
})

test('existing extra blocks count, but a cover and wishlist template do not', () => {
  const basic = [block('c', 'cover'), block('w', 'wishlist')]
  assert.deepEqual(observeBlocks(basic, basic), [])
  const extra = [...basic, block('t', 'text', { html: 'Hello' })]
  assert.deepEqual(observeBlocks(extra, extra), ['block'])
})

test('actual text edit counts; styling, moving, new blocks and unchanged values do not', () => {
  const before = [block('t', 'text', { html: 'Hello' })]
  assert.ok(observeBlocks(before, [block('t', 'text', { html: 'Changed' })]).includes('text'))
  for (const after of [[block('t', 'text', { html: 'Hello', align: 'center' })], [{ ...before[0], row: 3 }], [...before, block('n', 'text', { html: 'New' })]]) {
    assert.ok(!observeBlocks(before, after).includes('text'))
  }
  assert.ok(observeBlocks([block('c', 'cover', {}, { title: 'Old' })], [block('c', 'cover', {}, { title: 'New' })]).includes('text'))
})

test('inline formatting without changing words does not complete text editing', () => {
  const before = [block('t', 'text', { html: '<p>Hello world</p>' })]
  assert.ok(!observeBlocks(before, [block('t', 'text', { html: '<p><strong>Hello</strong> <mark>world</mark></p>' })]).includes('text'))
})

test('completion is idempotent and preserves hidden/collapsed state and out-of-order steps', () => {
  const state = { completed: ['share'], visibility: 'collapsed' }
  const next = completeStep(state, 'text')
  assert.deepEqual(next, { completed: ['share', 'text'], visibility: 'collapsed' })
  assert.equal(completeStep(next, 'text'), next)
})
