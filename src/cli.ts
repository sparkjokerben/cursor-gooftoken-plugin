/** Cursor integration CLI: account, quota, catalog, BYOK guide and MCP config. */
import { openBrowser as openUrl, readSecretFromFile, readSecretFromStdin } from '../../gooftoken-harness-core/src/cli.js'
import { GoofTokenError, messageOf } from '../../gooftoken-harness-core/src/errors.js'
import {
  formatLoginChallenge,
  formatModelCatalog,
  formatSearchResults,
  formatStatus,
  formatUsage,
} from '../../gooftoken-harness-core/src/format.js'
import { runMcpServer } from '../../gooftoken-harness-core/src/mcp.js'
import type { GoofTokenService } from '../../gooftoken-harness-core/src/service.js'
import { buildByokGuide, formatByokGuide } from './byok.js'
import { boolFlag, listFlag, parseCliArgs, stringFlag } from './cli-args.js'
import { MCP_SERVER_NAME, PLUGIN_VERSION } from './constants.js'
import {
  MCP_CONFIG_LOCATIONS,
  buildCursorMcpJson,
  buildCursorMcpRegistration,
  formatCursorMcpJson,
} from './mcp-config.js'
import { createCursorService } from './service.js'

export interface CliStreams {
  out(text: string): void
  err(text: string): void
}

const defaultStreams: CliStreams = {
  out: text => process.stdout.write(text.endsWith('\n') ? text : `${text}\n`),
  err: text => process.stderr.write(text.endsWith('\n') ? text : `${text}\n`),
}

export interface RunCursorCliOptions {
  service?: GoofTokenService
  streams?: Partial<CliStreams>
  mcpScriptPath?: string
  nodePath?: string
  openBrowser?: (url: string) => void
  now?: () => number
}

const HELP = `GoofToken × Cursor 集成 CLI

用法：gooftoken-cursor <command> [options]

命令：
  login [--no-browser] [--manual-key | --manual-key-file <path>]  设备码登录或保存手动 API Key
  logout                                      退出并清理本机凭据
  status [--json]                             账号与保存状态
  usage [--json] [--force]                    订阅额度
  models [--json] [--selected-only] [--force] 模型目录与已选模型
  search <query> [--limit 5] [--json]         通过 GoofToken 搜索网页
  setup [--models id1,id2] [--default id] [--json]
                                              保存模型选择并输出 BYOK 指引与 MCP 配置
  mcp                                         启动 MCP stdio 服务
  help / version

全局选项：
  --state <path>       覆盖状态文件路径（默认 ~/.gooftoken/cursor/state.json）
  --issuer <url>       覆盖 OIDC issuer
  --gateway <url>      覆盖网关地址
  --client-id <id>     覆盖 OIDC client_id

注意：本 CLI 不打印 API Key；BYOK 指引与 MCP 配置均不包含 Key。
`

function makeService(flags: Record<string, string | boolean>, options: RunCursorCliOptions): GoofTokenService {
  if (options.service) return options.service
  return createCursorService({
    statePath: stringFlag(flags, 'state'),
    issuerUrl: stringFlag(flags, 'issuer'),
    gatewayUrl: stringFlag(flags, 'gateway'),
    clientId: stringFlag(flags, 'client-id'),
  })
}

function print(lines: readonly string[], streams: CliStreams): void {
  for (const line of lines) streams.out(line)
}

function mcpJsonFor(service: GoofTokenService, options: RunCursorCliOptions) {
  const registration = buildCursorMcpRegistration({
    nodePath: options.nodePath ?? process.execPath,
    mcpScriptPath: options.mcpScriptPath ?? 'bin/mcp.mjs',
    statePath: service.statePath,
  })
  return { registration, mcpJson: buildCursorMcpJson(registration) }
}

async function runLogin(
  service: GoofTokenService,
  flags: Record<string, string | boolean>,
  options: RunCursorCliOptions,
  streams: CliStreams,
): Promise<void> {
  if (flags['manual-key'] !== undefined || flags['manual-key-file'] !== undefined) {
    if (typeof flags['manual-key'] === 'string') {
      throw new GoofTokenError('SETUP_INVALID', '不要把 API Key 放在命令行参数中；请用 `login --manual-key` 从 stdin 输入，或 `--manual-key-file <path>`。')
    }
    const keyFile = stringFlag(flags, 'manual-key-file')
    const manualKey = keyFile ? await readSecretFromFile(keyFile) : await readSecretFromStdin('GoofToken API Key（不会写入 shell 历史）: ')
    if (!manualKey) throw new GoofTokenError('SETUP_INVALID', '没有读到 API Key。')
    const credentials = await service.setManualCredential(manualKey, stringFlag(flags, 'gateway'))
    streams.out(`已保存手动 API Key（网关 ${credentials.gatewayBaseUrl}）。`)
    const catalog = await service.models({ force: true })
    streams.out(`模型目录：${catalog.length} 个可调用 ID。`)
    return
  }
  const state = await service.getState()
  if (state.grant && state.grant.expiresAt > Date.now()) {
    streams.out('GoofToken 已登录。')
  } else {
    const challenge = await service.beginLogin()
    print(formatLoginChallenge(challenge), streams)
    if (!boolFlag(flags, 'no-browser')) (options.openBrowser ?? openUrl)(challenge.authorizationUrl)
    await service.waitForLogin({ onChallenge: () => undefined })
    streams.out('GoofToken 登录成功。')
  }
  const credentials = await service.ensureCredentials()
  streams.out(`已获取 AI API Key（${credentials.source === 'auto' ? '自动签发' : '手动'}）。`)
  print(formatStatus(await service.status()), streams)
}

export async function runCursorCli(
  argv: readonly string[],
  options: RunCursorCliOptions = {},
): Promise<number> {
  const streams: CliStreams = { ...defaultStreams, ...options.streams }
  const { command, args, flags } = parseCliArgs(argv)
  if (command === 'help' || boolFlag(flags, 'help')) {
    streams.out(HELP)
    return 0
  }
  if (command === 'version' || boolFlag(flags, 'version')) {
    streams.out(PLUGIN_VERSION)
    return 0
  }

  const service = makeService(flags, options)
  try {
    switch (command) {
      case 'login':
        await runLogin(service, flags, options, streams)
        return 0
      case 'logout':
        await service.logout()
        streams.out('已退出 GoofToken 并清理本机凭据。')
        return 0
      case 'status': {
        const status = await service.status()
        if (boolFlag(flags, 'json')) streams.out(JSON.stringify(status, null, 2))
        else print(formatStatus(status), streams)
        return 0
      }
      case 'usage': {
        const usage = await service.usage({ force: boolFlag(flags, 'force') })
        if (boolFlag(flags, 'json')) streams.out(JSON.stringify(usage, null, 2))
        else print(formatUsage(usage, options.now ? options.now() : Date.now()), streams)
        return 0
      }
      case 'models': {
        const [catalog, state] = await Promise.all([
          service.models({ force: boolFlag(flags, 'force') }),
          service.getState(),
        ])
        const selection = state.selection
        const filtered = boolFlag(flags, 'selected-only') && selection
          ? catalog.filter(model => selection.ids.includes(model.id))
          : catalog
        if (boolFlag(flags, 'json')) {
          streams.out(JSON.stringify({ models: filtered, selection: selection ?? null }, null, 2))
        } else {
          print(formatModelCatalog(filtered, selection), streams)
        }
        return 0
      }
      case 'search': {
        const query = args.join(' ').trim()
        if (!query) {
          streams.err('错误：用法 gooftoken-cursor search <关键词>')
          return 2
        }
        const response = await service.search(query, Number(stringFlag(flags, 'limit') ?? 5))
        if (boolFlag(flags, 'json')) streams.out(JSON.stringify(response, null, 2))
        else streams.out(formatSearchResults(response))
        return 0
      }
      case 'setup': {
        const ids = listFlag(flags, 'models')
        const preferred = stringFlag(flags, 'default') ?? ''
        const snapshot = await service.setupSnapshot(ids, preferred)
        const guide = buildByokGuide({
          gatewayBaseUrl: snapshot.credentials.gatewayBaseUrl,
          modelIds: snapshot.selection.ids,
        })
        const { registration, mcpJson } = mcpJsonFor(service, options)
        if (boolFlag(flags, 'json')) {
          streams.out(JSON.stringify({
            harness: service.harness,
            models: snapshot.selection.ids,
            defaultModel: snapshot.selection.defaultModel,
            gatewayBaseUrl: snapshot.credentials.gatewayBaseUrl,
            baseUrl: guide.baseUrl,
            keyConfigured: Boolean(snapshot.credentials.key),
            byok: guide,
            mcp: mcpJson,
            notes: [...MCP_CONFIG_LOCATIONS],
          }, null, 2))
          return 0
        }
        print(formatByokGuide(guide).split('\n'), streams)
        streams.out('')
        streams.out('MCP 配置（不含 API Key；MCP 服务从状态文件读取 Key）：')
        streams.out(formatCursorMcpJson(registration))
        streams.out('')
        for (const location of MCP_CONFIG_LOCATIONS) streams.out(`- ${location}`)
        return 0
      }
      case 'mcp':
        await runMcpServer({ service, name: MCP_SERVER_NAME, version: PLUGIN_VERSION })
        return 0
      default:
        streams.err(`未知命令：${command}`)
        streams.err(HELP)
        return 2
    }
  } catch (error) {
    const text = error instanceof GoofTokenError ? error.message : messageOf(error)
    streams.err(`错误：${text}`)
    if (process.env.GOOFTOKEN_DEBUG === '1' && error instanceof Error && error.stack) {
      streams.err(error.stack)
    }
    return 1
  }
}
