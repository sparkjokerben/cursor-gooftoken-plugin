/** Pure tree model for the GoofToken sidebar; the extension maps nodes to VS Code TreeItems. */
import {
  compactStatusLine,
  formatAccount,
  formatUsage,
} from '../../gooftoken-harness-core/src/format.js'
import { modelName, type GatewayModel } from '../../gooftoken-harness-core/src/models.js'
import type { StatusSnapshot } from '../../gooftoken-harness-core/src/types.js'
import type { GatewayUsage } from '../../gooftoken-harness-core/src/usage.js'

export type TreeNodeKind = 'account' | 'usage' | 'models' | 'action'

export interface TreeNode {
  id: string
  label: string
  description?: string
  tooltip?: string
  kind: TreeNodeKind
  command?: string
  commandArgs?: unknown[]
  children?: TreeNode[]
}

export interface TreeInput {
  status: StatusSnapshot
  usage?: GatewayUsage
  models?: GatewayModel[]
  now?: number
}

function child(id: string, kind: TreeNodeKind, label: string, extra: Partial<TreeNode> = {}): TreeNode {
  return { id, kind, label, ...extra }
}

export function buildTree(input: TreeInput): TreeNode[] {
  const { status, usage, models, now = Date.now() } = input
  const nodes: TreeNode[] = []
  const accountLines = formatAccount(status.account)

  const accountLabel = status.account?.name || status.account?.email || status.account?.tierName
    || (status.loggedIn ? '已登录' : status.credential ? '手动 Key 已配置' : '未登录')
  nodes.push({
    id: 'account',
    kind: 'account',
    label: accountLabel,
    description: status.loggedIn ? '已登录' : status.credential ? '手动 Key' : '未登录',
    tooltip: accountLines.join('\n') || 'GoofToken 账号',
    command: 'gooftoken.status',
    children: accountLines.map((line, index) => child(`account:${index}`, 'account', line)),
  })

  const canUseGateway = status.loggedIn || Boolean(status.credential)
  if (usage) {
    nodes.push({
      id: 'usage',
      kind: 'usage',
      label: compactStatusLine(usage, status.account),
      tooltip: formatUsage(usage, now).join('\n'),
      command: 'gooftoken.usage',
      children: formatUsage(usage, now).map((line, index) => child(`usage:${index}`, 'usage', line)),
    })
  } else if (canUseGateway) {
    nodes.push({
      id: 'usage',
      kind: 'usage',
      label: '额度未加载',
      description: '点击刷新',
      command: 'gooftoken.usage',
    })
  }

  if (canUseGateway) {
    const selected = status.selection?.ids ?? []
    const byId = new Map((models ?? []).map(model => [model.id, model]))
    nodes.push({
      id: 'models',
      kind: 'models',
      label: `模型（已选 ${selected.length}）`,
      description: status.selection?.defaultModel,
      tooltip: '选择 GoofToken 模型，并把调用 ID 添加到 Cursor 自定义模型',
      command: 'gooftoken.models',
      children: selected.length > 0
        ? selected.map(id => child(`model:${id}`, 'models', id, {
            description: byId.has(id) ? modelName(byId.get(id)!) : undefined,
            tooltip: '点击复制模型调用 ID',
            command: 'gooftoken.copyModelId',
            commandArgs: [id],
          }))
        : [child('model:none', 'models', '尚未选择模型', { command: 'gooftoken.models' })],
    })
  }

  if (!status.loggedIn && !status.credential) {
    nodes.push({ id: 'action:login', kind: 'action', label: '登录 GoofToken', command: 'gooftoken.login' })
  }
  nodes.push({ id: 'action:byok', kind: 'action', label: 'BYOK 指引', command: 'gooftoken.byokGuide' })
  if (canUseGateway) {
    nodes.push({ id: 'action:copy-byok', kind: 'action', label: '复制 BYOK 配置（Base URL + Key）', command: 'gooftoken.copyByok' })
  }
  nodes.push({ id: 'action:settings', kind: 'action', label: '打开 Cursor 设置', command: 'gooftoken.openCursorSettings' })
  return nodes
}
