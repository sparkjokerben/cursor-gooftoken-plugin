/** VS Code-compatible Cursor extension: account, quota, models, BYOK guidance and MCP registration. */
import { existsSync } from 'node:fs'
import * as vscode from 'vscode'

import { GOOFTOKEN_GATEWAY } from '../../gooftoken-harness-core/src/constants.js'
import { messageOf } from '../../gooftoken-harness-core/src/errors.js'
import {
  compactStatusLine,
  formatStatus,
  formatUsage,
} from '../../gooftoken-harness-core/src/format.js'
import type { GatewayModel } from '../../gooftoken-harness-core/src/models.js'
import type { GoofTokenService } from '../../gooftoken-harness-core/src/service.js'
import type { GatewayUsage } from '../../gooftoken-harness-core/src/usage.js'
import {
  buildByokClipboardConfig,
  buildByokGuide,
  formatByokGuide,
} from './byok.js'
import { cursorMcpApi } from './cursor-api.js'
import {
  buildCursorMcpRegistration,
  formatCursorMcpJson,
  type CursorMcpRegistration,
} from './mcp-config.js'
import {
  applyModelPick,
  buildModelPickItems,
  formatModelIdsForCursor,
  resolveDefaultModel,
} from './models.js'
import { createCursorService } from './service.js'
import { buildTree, type TreeNode } from './tree.js'

interface Controller {
  context: vscode.ExtensionContext
  service: GoofTokenService
  output: vscode.OutputChannel
  provider: GoofTokenTreeProvider
  statusBar: vscode.StatusBarItem
  loginInFlight: boolean
  registeredMcpName?: string
  timer?: ReturnType<typeof setInterval>
  disposed: boolean
}

class GoofTokenTreeProvider implements vscode.TreeDataProvider<TreeNode> {
  private readonly listeners = new Set<(element: TreeNode | undefined) => void>()
  private nodes: TreeNode[] = []

  onDidChangeTreeData = (listener: (element: TreeNode | undefined) => void): vscode.Disposable => {
    this.listeners.add(listener)
    return { dispose: () => this.listeners.delete(listener) }
  }

  setNodes(nodes: TreeNode[]): void {
    this.nodes = nodes
    for (const listener of this.listeners) listener(undefined)
  }

  getTreeItem(node: TreeNode): vscode.TreeItem {
    const state = node.children && node.children.length > 0
      ? vscode.TreeItemCollapsibleState.Collapsed
      : vscode.TreeItemCollapsibleState.None
    const item = new vscode.TreeItem(node.label, state)
    item.description = node.description
    item.tooltip = node.tooltip ?? node.label
    if (node.command) {
      item.command = { command: node.command, title: node.label, arguments: node.commandArgs }
    }
    return item
  }

  getChildren(node?: TreeNode): TreeNode[] {
    return node ? node.children ?? [] : this.nodes
  }
}

let controller: Controller | undefined

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

function notify(c: Controller, lines: readonly string[]): void {
  const text = lines.join('\n')
  c.output.appendLine(text)
  void vscode.window.showInformationMessage(text)
}

async function refresh(c: Controller, options: { quiet?: boolean } = {}): Promise<void> {
  if (c.disposed) return
  const status = await c.service.status()
  let usage: GatewayUsage | undefined
  let models: GatewayModel[] | undefined
  const canUseGateway = status.loggedIn || Boolean(status.credential)
  if (canUseGateway) {
    try {
      usage = await c.service.usage()
    } catch (error) {
      if (!options.quiet) c.output.appendLine(`额度刷新失败：${messageOf(error)}`)
    }
    try {
      models = await c.service.models()
    } catch (error) {
      if (!options.quiet) c.output.appendLine(`模型目录刷新失败：${messageOf(error)}`)
    }
  }
  c.provider.setNodes(buildTree({ status, usage, models }))
  const label = canUseGateway ? compactStatusLine(usage, status.account) : 'GoofToken 未登录'
  c.statusBar.text = `$(key) ${label}`
  c.statusBar.tooltip = formatStatus(status).join('\n')
}

async function login(c: Controller): Promise<void> {
  if (c.loginInFlight) {
    void vscode.window.showInformationMessage('GoofToken 登录已在进行中。')
    return
  }
  const current = await c.service.status()
  if (current.loggedIn) {
    void vscode.window.showInformationMessage('GoofToken 已登录；如需切换账号请先退出登录。')
    return
  }
  c.loginInFlight = true
  try {
    const challenge = await c.service.beginLogin()
    await vscode.env.openExternal(vscode.Uri.parse(challenge.authorizationUrl))
    void vscode.window.showInformationMessage(
      `GoofToken 登录：在浏览器中确认验证码 ${challenge.userCode}。`,
      '复制验证码',
    ).then(choice => {
      if (choice === '复制验证码') void vscode.env.clipboard.writeText(challenge.userCode)
    })
    c.statusBar.text = '$(key) GoofToken 登录中…'
    let transientFailures = 0
    for (;;) {
      if (c.disposed) return
      const poll = await c.service.pollLogin()
      if (poll.status === 'authorized') break
      if (poll.status === 'pending') {
        transientFailures = 0
        await delay(Math.max(poll.challenge.intervalMs, 1_000))
        continue
      }
      if (poll.status === 'error' && poll.retryable) {
        transientFailures += 1
        if (transientFailures > 8) {
          void vscode.window.showErrorMessage(`GoofToken 登录失败：${poll.message}`)
          return
        }
        await delay(2_000)
        continue
      }
      void vscode.window.showErrorMessage(`GoofToken 登录未完成：${poll.message}`)
      return
    }
    try {
      await c.service.ensureCredentials()
    } catch (error) {
      void vscode.window.showWarningMessage(`GoofToken 登录成功，但获取 API Key 失败：${messageOf(error)}`)
    }
    void vscode.window.showInformationMessage('GoofToken 登录成功。')
    await refresh(c)
  } finally {
    c.loginInFlight = false
  }
}

async function logout(c: Controller): Promise<void> {
  const choice = await vscode.window.showWarningMessage(
    '退出 GoofToken 会删除本机状态文件（含 API Key）并吊销登录。',
    { modal: true },
    '退出',
  )
  if (choice !== '退出') return
  await c.service.logout()
  void vscode.window.showInformationMessage('已退出 GoofToken。')
  await refresh(c)
}

async function showStatus(c: Controller): Promise<void> {
  const status = await c.service.status()
  notify(c, formatStatus(status))
}

async function showUsage(c: Controller): Promise<void> {
  const [usage, status] = await Promise.all([
    c.service.usage({ force: true }),
    c.service.status(),
  ])
  notify(c, formatUsage(usage))
  c.statusBar.tooltip = formatStatus(status).join('\n')
  await refresh(c, { quiet: true })
}

async function chooseModels(c: Controller): Promise<void> {
  const catalog = await c.service.models({ force: true })
  const state = await c.service.getState()
  const picked = await vscode.window.showQuickPick(buildModelPickItems(catalog, state.selection), {
    canPickMany: true,
    title: 'GoofToken 模型',
    placeHolder: '勾选要用于 Cursor 自定义模型的调用 ID',
  })
  if (picked === undefined) return
  const chosen = Array.isArray(picked) ? picked : [picked]
  const ids = applyModelPick(chosen.map(item => item.id))
  if (ids.length === 0) {
    void vscode.window.showWarningMessage('至少选择一个模型。')
    return
  }
  const defaultModel = resolveDefaultModel(state.selection?.defaultModel, ids)
  const selection = await c.service.saveSelection(ids, defaultModel, state.selection?.fallback ?? true)
  await refresh(c)
  const action = await vscode.window.showInformationMessage(
    `已保存 ${selection.ids.length} 个模型。在 Cursor Settings → Models 中用 “+ Add Custom Model” 逐个添加这些调用 ID。`,
    '复制模型 ID',
  )
  if (action === '复制模型 ID') {
    await vscode.env.clipboard.writeText(formatModelIdsForCursor(selection.ids))
  }
}

async function copyModelId(c: Controller, arg?: unknown): Promise<void> {
  let id = typeof arg === 'string' && arg.trim() ? arg.trim() : undefined
  if (!id) {
    const catalog = await c.service.models()
    const state = await c.service.getState()
    const picked = await vscode.window.showQuickPick(buildModelPickItems(catalog, state.selection), {
      placeHolder: '选择要复制的模型调用 ID',
    })
    if (!picked) return
    id = Array.isArray(picked) ? picked[0]?.id : picked.id
    if (!id) return
  }
  await vscode.env.clipboard.writeText(id)
  void vscode.window.showInformationMessage(`已复制模型 ID：${id}`)
}

async function copyApiKey(c: Controller): Promise<void> {
  const credentials = await c.service.ensureCredentials()
  await vscode.env.clipboard.writeText(credentials.key)
  void vscode.window.showInformationMessage('已复制 GoofToken API Key。请勿分享；Cursor 会将 Key 发送到其后端。')
}

async function copyByok(c: Controller): Promise<void> {
  const credentials = await c.service.ensureCredentials()
  const text = buildByokClipboardConfig({
    gatewayBaseUrl: credentials.gatewayBaseUrl,
    apiKey: credentials.key,
  })
  await vscode.env.clipboard.writeText(text)
  void vscode.window.showInformationMessage('已复制 BYOK 配置（Base URL 与 API Key）。请在 Cursor Settings → Models 中填写；Key 会随请求发送到 Cursor 后端。')
}

async function showByokGuide(c: Controller): Promise<void> {
  const status = await c.service.status()
  const guide = buildByokGuide({
    gatewayBaseUrl: status.credential?.gatewayBaseUrl ?? GOOFTOKEN_GATEWAY,
    modelIds: status.selection?.ids,
  })
  c.output.show(true)
  c.output.appendLine(formatByokGuide(guide))
  void vscode.window.showInformationMessage(`BYOK 指引已输出到 GoofToken 输出面板（Base URL：${guide.baseUrl}）。`)
}

async function openCursorSettings(c: Controller): Promise<void> {
  try {
    await vscode.commands.executeCommand('cursor.openSettings')
  } catch {
    try {
      await vscode.commands.executeCommand('workbench.action.openSettings')
    } catch {
      // Older Cursor builds may not expose either settings command; the guide still works.
    }
  }
  const choice = await vscode.window.showInformationMessage(
    '在 Cursor Settings → Models 中填写 GoofToken Base URL 与 API Key，并用 “+ Add Custom Model” 手动添加模型调用 ID。',
    '查看 BYOK 指引',
  )
  if (choice === '查看 BYOK 指引') await showByokGuide(c)
}

async function setManualKey(c: Controller): Promise<void> {
  const key = await vscode.window.showInputBox({
    prompt: '输入 GoofToken API Key（保存在本机 0600 状态文件，不写入 Cursor 配置）',
    password: true,
    ignoreFocusOut: true,
  })
  if (!key?.trim()) return
  await c.service.setManualCredential(key)
  void vscode.window.showInformationMessage('已保存手动 GoofToken API Key。')
  await refresh(c)
}

function mcpRegistration(c: Controller): CursorMcpRegistration {
  return buildCursorMcpRegistration({
    nodePath: process.execPath,
    mcpScriptPath: c.context.asAbsolutePath('bin/mcp.mjs'),
    statePath: c.service.statePath,
    electron: true,
  })
}

async function copyMcpConfig(c: Controller): Promise<void> {
  await vscode.env.clipboard.writeText(formatCursorMcpJson(mcpRegistration(c)))
  void vscode.window.showInformationMessage('已复制 MCP 配置（不含 API Key）。可粘贴到 .cursor/mcp.json 或 ~/.cursor/mcp.json。')
}

async function registerMcp(c: Controller, silent = false): Promise<void> {
  const mcp = cursorMcpApi(vscode)
  if (!mcp || typeof mcp.registerServer !== 'function') {
    if (silent) return
    const choice = await vscode.window.showWarningMessage(
      '当前 Cursor 未提供 vscode.cursor.mcp.registerServer，无法自动注册 MCP。',
      '复制 MCP 配置',
    )
    if (choice === '复制 MCP 配置') await copyMcpConfig(c)
    return
  }
  const script = c.context.asAbsolutePath('bin/mcp.mjs')
  if (!existsSync(script)) {
    if (!silent) void vscode.window.showWarningMessage(`找不到 MCP 入口：${script}。请先运行构建。`)
    return
  }
  const registration = mcpRegistration(c)
  await mcp.registerServer(registration)
  c.registeredMcpName = registration.name
  c.output.appendLine(`已向 Cursor 注册 MCP 服务器：${registration.name}`)
  if (!silent) {
    void vscode.window.showInformationMessage('已向 Cursor 注册 GoofToken MCP 服务器（gooftoken），提供额度、模型与网页搜索工具。')
  }
}

export async function activate(context: vscode.ExtensionContext): Promise<void> {
  const output = vscode.window.createOutputChannel('GoofToken')
  const statePath = vscode.workspace.getConfiguration('gooftokenCursor').get<string>('statePath', '').trim()
  const service = createCursorService({ statePath: statePath || undefined })
  const provider = new GoofTokenTreeProvider()
  const treeView = vscode.window.createTreeView('gooftoken.panel', { treeDataProvider: provider })
  const statusBar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100)
  statusBar.command = 'gooftoken.status'
  statusBar.text = '$(key) GoofToken'
  statusBar.show()

  const c: Controller = {
    context,
    service,
    output,
    provider,
    statusBar,
    loginInFlight: false,
    disposed: false,
  }
  controller = c
  context.subscriptions.push(output, treeView, statusBar)

  const register = (id: string, handler: (...args: unknown[]) => Promise<void> | void): void => {
    context.subscriptions.push(vscode.commands.registerCommand(id, async (...args: unknown[]) => {
      try {
        await handler(...args)
      } catch (error) {
        const message = messageOf(error)
        output.appendLine(`[${id}] ${message}`)
        void vscode.window.showErrorMessage(`GoofToken 操作失败：${message}`)
      }
    }))
  }

  register('gooftoken.login', () => login(c))
  register('gooftoken.logout', () => logout(c))
  register('gooftoken.status', () => showStatus(c))
  register('gooftoken.refresh', () => refresh(c))
  register('gooftoken.usage', () => showUsage(c))
  register('gooftoken.models', () => chooseModels(c))
  register('gooftoken.copyModelId', (id?: unknown) => copyModelId(c, id))
  register('gooftoken.copyApiKey', () => copyApiKey(c))
  register('gooftoken.copyByok', () => copyByok(c))
  register('gooftoken.byokGuide', () => showByokGuide(c))
  register('gooftoken.openCursorSettings', () => openCursorSettings(c))
  register('gooftoken.setManualKey', () => setManualKey(c))
  register('gooftoken.copyMcpConfig', () => copyMcpConfig(c))
  register('gooftoken.registerMcp', () => registerMcp(c))

  c.timer = setInterval(() => {
    if (!c.loginInFlight && !c.disposed) {
      void refresh(c, { quiet: true }).catch(error => output.appendLine(`自动刷新失败：${messageOf(error)}`))
    }
  }, 60_000)

  await refresh(c, { quiet: true }).catch(error => output.appendLine(`初始化失败：${messageOf(error)}`))
  void registerMcp(c, true).catch(error => output.appendLine(`注册 MCP 失败：${messageOf(error)}`))
}

export async function deactivate(): Promise<void> {
  const c = controller
  if (!c) return
  c.disposed = true
  if (c.timer) clearInterval(c.timer)
  controller = undefined
  if (c.registeredMcpName) {
    try {
      const mcp = cursorMcpApi(vscode)
      await mcp?.unregisterServer?.(c.registeredMcpName)
    } catch {
      // Best-effort cleanup only.
    }
  }
}
