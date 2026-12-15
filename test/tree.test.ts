import { describe, expect, it } from 'vitest'

import type { StatusSnapshot } from '../../gooftoken-harness-core/src/types.js'
import type { GatewayUsage } from '../../gooftoken-harness-core/src/usage.js'
import { buildTree, type TreeNode } from '../src/tree.js'
import { catalog } from './helpers.js'

const usage: GatewayUsage = {
  mode: 'subscription',
  valid: true,
  planName: 'Pro',
  unit: 'CNY',
  observedAt: 1,
  availableBalance: 12,
  balance: 10,
  rewardBalance: 2,
  tier: {
    tierCode: 'pro',
    tierName: 'Pro',
    tierRank: 3,
    fiveHourEnabled: true,
    weeklyEnabled: true,
    monthlyEnabled: true,
    quota5hCny: 12.5,
    quotaWeeklyCny: 100,
    weeklyUsedCny: 42,
    quotaMonthlyCny: 300,
    monthlyUsedCny: 90,
    quotaRemainingCny: 12.5,
    quotaWindowStart: '',
    quotaWindowEnd: '2027-01-01T00:00:00Z',
    weeklyWindowStart: '',
    weeklyWindowEnd: '2026-12-20T00:00:00Z',
    expiresAt: '2027-01-01T00:00:00Z',
  },
}

const loggedIn: StatusSnapshot = {
  harness: 'cursor',
  loggedIn: true,
  loginPending: false,
  loginExpiresAt: 0,
  account: { email: 'user@example.com', name: 'Goof User', tierName: 'Pro', keySource: 'auto' },
  credential: { source: 'auto', gatewayBaseUrl: 'https://code.gooftoken.cloud' },
  selection: { ids: ['deepseek-v4.1-pro-standard'], defaultModel: 'deepseek-v4.1-pro-standard' },
}

function find(nodes: TreeNode[], predicate: (node: TreeNode) => boolean): TreeNode | undefined {
  for (const node of nodes) {
    if (predicate(node)) return node
    const nested = node.children ? find(node.children, predicate) : undefined
    if (nested) return nested
  }
  return undefined
}

describe('GoofToken sidebar tree', () => {
  it('shows only login and guidance actions before login', () => {
    const nodes = buildTree({
      status: { harness: 'cursor', loggedIn: false, loginPending: false, loginExpiresAt: 0 },
    })
    expect(nodes.map(node => node.id)).toContain('action:login')
    expect(find(nodes, node => node.id === 'usage')).toBeUndefined()
    expect(find(nodes, node => node.id === 'models')).toBeUndefined()
    expect(find(nodes, node => node.id === 'action:copy-byok')).toBeUndefined()
  })

  it('shows account, usage, selected models and BYOK copy action after login', () => {
    const nodes = buildTree({ status: loggedIn, usage, models: catalog, now: Date.parse('2026-12-15T00:00:00Z') })
    expect(find(nodes, node => node.id === 'account')?.label).toBe('Goof User')
    expect(find(nodes, node => node.id === 'usage')?.label).toContain('周 42%')
    expect(find(nodes, node => node.id === 'usage')?.children?.length).toBeGreaterThan(0)
    const modelNode = find(nodes, node => node.id === 'model:deepseek-v4.1-pro-standard')
    expect(modelNode?.command).toBe('gooftoken.copyModelId')
    expect(modelNode?.commandArgs).toEqual(['deepseek-v4.1-pro-standard'])
    expect(find(nodes, node => node.id === 'action:copy-byok')).toBeDefined()
    expect(find(nodes, node => node.id === 'action:login')).toBeUndefined()
  })

  it('shows a prompt when no models are selected yet', () => {
    const nodes = buildTree({ status: { ...loggedIn, selection: undefined }, usage, models: catalog })
    expect(find(nodes, node => node.id === 'model:none')?.command).toBe('gooftoken.models')
  })
})
