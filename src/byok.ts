/** Cursor BYOK guidance. Cursor stores its model settings in state.vscdb, so we only guide and copy. */
import { GOOFTOKEN_GATEWAY } from '../../gooftoken-harness-core/src/constants.js'

export const BYOK_NOTES: readonly string[] = [
  '模型接入只能走 BYOK：Cursor 没有实现 VS Code LM API，扩展无法向 Cursor Chat 注册模型。',
  '仅本地 Chat/Agent 生效；请求经 Cursor 后端代发，Cursor 会看到 GoofToken API Key。',
  'Cursor Plus/Free 不支持自定义 OpenAI Base URL；Teams/Enterprise 管理员可能已禁用。',
  '只支持 OpenAI 兼容路径，Cursor 没有 Anthropic Base URL 覆盖项。',
  '模型需用精确调用 ID 手动添加（“+ Add Custom Model”），例如 deepseek-v4-pro-standard。',
  'GoofToken 网关必须公网可达；Cursor 后端会拦截私网与回环地址。',
  '不要手动修改 state.vscdb：Cursor 会覆盖，升级后也可能失效。',
]

export interface ByokGuideInput {
  gatewayBaseUrl?: string
  modelIds?: readonly string[]
}

export interface ByokGuide {
  baseUrl: string
  modelIds: string[]
  steps: string[]
  notes: string[]
}

export function byokBaseUrl(gatewayBaseUrl = GOOFTOKEN_GATEWAY): string {
  const base = gatewayBaseUrl.trim().replace(/\/+$/, '')
  return base.endsWith('/v1') ? base : `${base}/v1`
}

export function buildByokGuide(input: ByokGuideInput = {}): ByokGuide {
  const baseUrl = byokBaseUrl(input.gatewayBaseUrl)
  const modelIds = [...new Set((input.modelIds ?? []).map(id => id.trim()).filter(Boolean))]
  const steps = [
    '打开 Cursor Settings → Models（命令面板：GoofToken: 打开 Cursor 设置）。',
    '在 OpenAI API Key 填入 GoofToken API Key（命令：GoofToken: 复制 API Key）。',
    `开启 Override OpenAI Base URL，填入 ${baseUrl}。`,
    modelIds.length > 0
      ? `点击 “+ Add Custom Model”，逐个输入以下调用 ID：${modelIds.join('、')}。`
      : '点击 “+ Add Custom Model”，输入 GoofToken 模型目录中的精确调用 ID。',
    '保存后在本地 Chat/Agent 中选择刚添加的自定义模型。',
  ]
  return { baseUrl, modelIds, steps, notes: [...BYOK_NOTES] }
}

export function formatByokGuide(guide: ByokGuide): string {
  const lines = ['GoofToken × Cursor BYOK 指引', '', `Base URL：${guide.baseUrl}`]
  if (guide.modelIds.length > 0) {
    lines.push('模型调用 ID：')
    for (const id of guide.modelIds) lines.push(`  - ${id}`)
  } else {
    lines.push('模型调用 ID：请先在扩展的“选择模型”中勾选。')
  }
  lines.push('', '手动步骤：')
  guide.steps.forEach((step, index) => lines.push(`${index + 1}. ${step}`))
  lines.push('', '限制：')
  for (const note of guide.notes) lines.push(`- ${note}`)
  return lines.join('\n')
}

/** Clipboard payload for the “复制 BYOK 配置” command. Never log or print the result. */
export function buildByokClipboardConfig(input: { gatewayBaseUrl?: string; apiKey: string }): string {
  return [
    'GoofToken BYOK（Cursor Settings → Models）',
    `Base URL: ${byokBaseUrl(input.gatewayBaseUrl)}`,
    `API Key: ${input.apiKey.trim()}`,
  ].join('\n')
}
