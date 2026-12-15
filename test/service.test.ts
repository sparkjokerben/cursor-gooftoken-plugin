import { describe, expect, it } from 'vitest'

import { defaultStatePath } from '../../gooftoken-harness-core/src/config.js'
import { cursorStatePath, createCursorService } from '../src/service.js'

describe('Cursor state path', () => {
  it('defaults to ~/.gooftoken/cursor/state.json and honors explicit overrides', () => {
    expect(cursorStatePath()).toBe(defaultStatePath('cursor'))
    expect(cursorStatePath()).toContain('.gooftoken/cursor/state.json')
    expect(cursorStatePath(' /tmp/custom-state.json ')).toBe('/tmp/custom-state.json')
    expect(cursorStatePath('   ')).toBe(defaultStatePath('cursor'))
  })

  it('creates a service whose store points at the requested file', () => {
    const service = createCursorService({ statePath: '/tmp/gt-cursor-state.json' })
    expect(service.harness).toBe('cursor')
    expect(service.config.clientId).toBe('cursor-gooftoken-plugin')
    expect(service.statePath).toBe('/tmp/gt-cursor-state.json')
  })
})
