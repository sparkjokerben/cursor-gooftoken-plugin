import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { GoofTokenService } from '../../gooftoken-harness-core/src/service.js'
import { createMemoryStore } from '../../gooftoken-harness-core/src/state.js'
import type { StoredState } from '../../gooftoken-harness-core/src/types.js'
import { boolFlag, parseCliArgs, stringFlag } from '../src/cli-args.js'
import { runCursorCli } from '../src/cli.js'
import { PLUGIN_VERSION } from '../src/constants.js'
import { createFakeFetch, makeStreams } from './helpers.js'

const manualState: StoredState = {
  version: 1,
  credential: {
    source: 'manual',
    value: 'sk-secret-key',
    gatewayBaseUrl: 'https://gateway.test',
    configuredAt: 1,
  },
}

function serviceWith(fake: ReturnType<typeof createFakeFetch>, initial?: StoredState): GoofTokenService {
  return new GoofTokenService({
    harness: 'cursor',
    store: createMemoryStore(initial),
    fetch: fake.fetch,
    sleep: async () => undefined,
    config: { issuerUrl: 'https://issuer.test', gatewayUrl: 'https://gateway.test', requestTimeoutMs: 1_000 },
  })
}

describe('CLI argv parsing', () => {
  it('supports commands, positional args and flags with values or booleans', () => {
    const parsed = parseCliArgs(['setup', '--models', 'a,b', '--json', '--state=/tmp/s.json'])
    expect(parsed.command).toBe('setup')
    expect(parsed.flags.models).toBe('a,b')
    expect(boolFlag(parsed.flags, 'json')).toBe(true)
    expect(stringFlag(parsed.flags, 'state')).toBe('/tmp/s.json')
    expect(parseCliArgs([]).command).toBe('help')
    expect(parseCliArgs(['search', 'hello', 'world']).args).toEqual(['hello', 'world'])
  })
})

describe('Cursor CLI', () => {
  it('prints help and version', async () => {
    const help = makeStreams()
    expect(await runCursorCli(['help'], { streams: help.streams })).toBe(0)
    expect(help.out.join('\n')).toContain('setup')
    expect(help.out.join('\n')).toContain('不打印 API Key')
    const version = makeStreams()
    expect(await runCursorCli(['version'], { streams: version.streams })).toBe(0)
    expect(version.out.join('\n')).toContain(PLUGIN_VERSION)
  })

  it('reports an empty status before login', async () => {
    const fake = createFakeFetch({})
    const service = serviceWith(fake)
    const { out, streams } = makeStreams()
    expect(await runCursorCli(['status'], { service, streams })).toBe(0)
    expect(out.join('\n')).toContain('GoofToken：未登录')
  })

  it('logs in with the device flow, provisions a key and never prints it', async () => {
    const fake = createFakeFetch({
      token: [
        { oauthError: 'authorization_pending' },
        { access_token: 'at-1', refresh_token: 'rt-1', token_type: 'Bearer', expires_in: 3600 },
      ],
    })
    const service = serviceWith(fake)
    const { out, streams } = makeStreams()
    const opened: string[] = []
    expect(await runCursorCli(['login', '--no-browser'], {
      service,
      streams,
      openBrowser: url => opened.push(url),
    })).toBe(0)
    const text = out.join('\n')
    expect(text).toContain('GoofToken 登录成功。')
    expect(text).toContain('已获取 AI API Key（自动签发）')
    expect(opened).toEqual([])
    expect(text).not.toContain('sk-test-secret')
    expect(text).not.toContain('at-1')
  })

  it('opens the browser when --no-browser is absent', async () => {
    const fake = createFakeFetch({})
    const service = serviceWith(fake)
    const { streams } = makeStreams()
    const opened: string[] = []
    await runCursorCli(['login'], { service, streams, openBrowser: url => opened.push(url) })
    expect(opened[0]).toContain('user_code=ABCD-EFGH')
  })

  it('rejects an inline manual key and accepts a key file', async () => {
    const fake = createFakeFetch({})
    const service = serviceWith(fake)
    const inline = makeStreams()
    expect(await runCursorCli(['login', '--manual-key', 'sk-manual-secret'], { service, streams: inline.streams })).toBe(1)
    expect(inline.err.join('\n')).toContain('不要把 API Key 放在命令行参数中')

    const dir = await mkdtemp(join(tmpdir(), 'gooftoken-cursor-cli-'))
    const keyFile = join(dir, 'key.txt')
    await writeFile(keyFile, 'sk-manual-secret\n', { mode: 0o600 })
    try {
      const file = makeStreams()
      expect(await runCursorCli(['login', '--manual-key-file', keyFile], { service, streams: file.streams })).toBe(0)
      const text = file.out.join('\n')
      expect(text).toContain('已保存手动 API Key')
      expect(text).toContain('模型目录：3')
      expect(text).not.toContain('sk-manual-secret')
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it('prints usage, models and search results as JSON when asked', async () => {
    const fake = createFakeFetch({})
    const service = serviceWith(fake, manualState)

    const usage = makeStreams()
    expect(await runCursorCli(['usage', '--json'], { service, streams: usage.streams })).toBe(0)
    expect(JSON.parse(usage.out.join('\n')).availableBalance).toBe(12)

    const models = makeStreams()
    expect(await runCursorCli(['models', '--json'], { service, streams: models.streams })).toBe(0)
    const catalog = JSON.parse(models.out.join('\n'))
    expect(catalog.models).toHaveLength(3)
    expect(catalog.selection).toBeNull()

    const search = makeStreams()
    expect(await runCursorCli(['search', 'go 1.23', '--json'], { service, streams: search.streams })).toBe(0)
    const results = JSON.parse(search.out.join('\n'))
    expect(results.results[0].url).toBe('https://go.dev/blog/go1.23')
    expect(search.out.join('\n')).not.toContain('sk-secret-key')
  })

  it('setup outputs BYOK guidance and MCP config without a key or false writers', async () => {
    const fake = createFakeFetch({})
    const service = serviceWith(fake, manualState)
    const { out, streams } = makeStreams()
    const code = await runCursorCli(
      ['setup', '--models', 'deepseek-v4.1-pro-standard,claude-sonnet-5-standard', '--json'],
      { service, streams, nodePath: '/usr/bin/node', mcpScriptPath: '/opt/gooftoken/mcp.mjs' },
    )
    expect(code).toBe(0)
    const raw = out.join('\n')
    expect(raw).not.toContain('sk-secret-key')
    const payload = JSON.parse(raw)
    expect(payload.harness).toBe('cursor')
    expect(payload.models).toEqual(['deepseek-v4.1-pro-standard', 'claude-sonnet-5-standard'])
    expect(payload.baseUrl).toBe('https://gateway.test/v1')
    expect(payload.keyConfigured).toBe(true)
    expect(payload.mcp).toEqual({
      mcpServers: {
        gooftoken: { command: '/usr/bin/node', args: ['/opt/gooftoken/mcp.mjs'] },
      },
    })
    expect(payload.byok.steps.join('\n')).toContain('Override OpenAI Base URL')
    expect((await service.getState()).selection?.ids).toEqual([
      'deepseek-v4.1-pro-standard',
      'claude-sonnet-5-standard',
    ])
  })

  it('setup text output includes the guide and mcp.json snippet', async () => {
    const fake = createFakeFetch({})
    const service = serviceWith(fake, manualState)
    const { out, streams } = makeStreams()
    expect(await runCursorCli(['setup'], {
      service,
      streams,
      nodePath: '/usr/bin/node',
      mcpScriptPath: '/opt/gooftoken/mcp.mjs',
    })).toBe(0)
    const text = out.join('\n')
    expect(text).toContain('GoofToken × Cursor BYOK 指引')
    expect(text).toContain('"mcpServers"')
    expect(text).toContain('.cursor/mcp.json')
    expect(text).not.toContain('sk-secret-key')
  })

  it('rejects unknown models and commands with non-zero exits', async () => {
    const fake = createFakeFetch({})
    const service = serviceWith(fake, manualState)
    const bad = makeStreams()
    expect(await runCursorCli(['setup', '--models', 'nope'], { service, streams: bad.streams })).toBe(1)
    expect(bad.err.join('\n')).toContain('错误：')
    const unknown = makeStreams()
    expect(await runCursorCli(['frobnicate'], { service, streams: unknown.streams })).toBe(2)
  })

  it('logs out and clears stored credentials', async () => {
    const fake = createFakeFetch({})
    const service = serviceWith(fake, manualState)
    const { out, streams } = makeStreams()
    expect(await runCursorCli(['logout'], { service, streams })).toBe(0)
    expect(out.join('\n')).toContain('已退出 GoofToken')
    expect((await service.getState()).credential).toBeUndefined()
  })
})
