const { test } = require('node:test')
const assert = require('node:assert/strict')
const http = require('node:http')
const { QueryClient, onlineManager } = require('@tanstack/react-query')
const { load } = require('./load.cjs')
const api = load('lib/api.ts').default
const { santaInviteQueryOptions, santaMeQueryOptions, SANTA_LOAD_TIMEOUT_MS } = load('api/santa/index.ts')
const { AxiosError } = require('axios')
const slug = 'AbCd2345'

test('initial invitation requests are bounded and execute despite stale offline status', async () => {
  const get = api.get
  const online = onlineManager.isOnline()
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: 0 } } })
  const calls = []
  try {
    onlineManager.setOnline(false)
    api.get = async (url, config) => {
      calls.push(url)
      assert.equal(config.timeout, SANTA_LOAD_TIMEOUT_MS)
      assert.ok(config.timeout > 0 && config.timeout <= 15000)
      assert.ok(config.signal instanceof AbortSignal)
      return { data: { title: 'Test' } }
    }
    await client.fetchQuery(santaInviteQueryOptions(slug))
    await client.fetchQuery(santaMeQueryOptions(slug, true))
    assert.equal(calls.length, 2)
  } finally { api.get = get; onlineManager.setOnline(online); client.clear() }
})

test('stalled transport becomes an error and retry can recover without joining', async () => {
  const server = http.createServer(() => {})
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const get = api.get
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: 0 } } })
  try {
    api.get = (url, config) => get.call(api, `http://127.0.0.1:${server.address().port}/`, { ...config, timeout: 50, proxy: false })
    const options = santaMeQueryOptions(slug, true)
    await assert.rejects(client.fetchQuery(options), err => err.code === 'ECONNABORTED')
    assert.equal(client.getQueryState(options.queryKey).status, 'error')
    api.get = async () => ({ data: { participantId: 'existing-member' } })
    assert.equal((await client.fetchQuery(options)).data.participantId, 'existing-member')
  } finally {
    api.get = get; client.clear(); server.closeAllConnections()
    await new Promise(resolve => server.close(resolve))
  }
})

test('only a confirmed missing participant becomes null; authorization and network failures stay errors', async () => {
  const get = api.get
  try {
    for (const status of [401, 403, 429, 500, undefined]) {
      api.get = async () => { throw new AxiosError('failed', undefined, undefined, undefined, status ? { status } : undefined) }
      await assert.rejects(santaMeQueryOptions(slug, true).queryFn({ signal: new AbortController().signal }))
    }
    api.get = async () => { throw new AxiosError('missing', undefined, undefined, undefined, { status: 404 }) }
    assert.equal(await santaMeQueryOptions(slug, true).queryFn({ signal: new AbortController().signal }), null)
  } finally { api.get = get }
})
