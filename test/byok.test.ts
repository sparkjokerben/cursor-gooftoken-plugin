import { describe, expect, it } from 'vitest'

import {
  BYOK_NOTES,
  buildByokClipboardConfig,
  buildByokGuide,
  byokBaseUrl,
  formatByokGuide,
} from '../src/byok.js'

describe('Cursor BYOK guide', () => {
  it('normalizes the gateway base URL to /v1', () => {
    expect(byokBaseUrl()).toBe('https://code.gooftoken.cloud/v1')
    expect(byokBaseUrl('https://gateway.test/')).toBe('https://gateway.test/v1')
    expect(byokBaseUrl('https://gateway.test/v1/')).toBe('https://gateway.test/v1')
  })

  it('builds steps with the base URL and exact model ids', () => {
    const guide = buildByokGuide({
      gatewayBaseUrl: 'https://gateway.test',
      modelIds: ['deepseek-v4-pro-standard', ' deepseek-v4-pro-standard ', 'claude-sonnet-5-standard'],
    })
    expect(guide.baseUrl).toBe('https://gateway.test/v1')
    expect(guide.modelIds).toEqual(['deepseek-v4-pro-standard', 'claude-sonnet-5-standard'])
    const text = guide.steps.join('\n')
    expect(text).toContain('Override OpenAI Base URL')
    expect(text).toContain('https://gateway.test/v1')
    expect(text).toContain('+ Add Custom Model')
    expect(text).toContain('deepseek-v4-pro-standard')
    expect(text).toContain('claude-sonnet-5-standard')
  })

  it('documents Cursor limitations without carrying a key', () => {
    const notes = BYOK_NOTES.join('\n')
    expect(notes).toContain('Cursor 后端')
    expect(notes).toContain('Plus/Free')
    expect(notes).toContain('Anthropic')
    expect(notes).toContain('state.vscdb')
    const formatted = formatByokGuide(buildByokGuide({ modelIds: ['m-1'] }))
    expect(formatted).toContain('Base URL：https://code.gooftoken.cloud/v1')
    expect(formatted).toContain('m-1')
    expect(formatted).not.toContain('API Key:')
  })

  it('puts base URL and key into the explicit clipboard payload only', () => {
    const clipboard = buildByokClipboardConfig({ gatewayBaseUrl: 'https://gateway.test', apiKey: '  sk-clipboard  ' })
    expect(clipboard).toContain('Base URL: https://gateway.test/v1')
    expect(clipboard).toContain('API Key: sk-clipboard')
    expect(clipboard).toContain('Settings → Models')
  })
})
