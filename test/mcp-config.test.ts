import { describe, expect, it } from 'vitest'

import { canRegisterCursorMcp, cursorMcpApi } from '../src/cursor-api.js'
import {
  buildCursorMcpJson,
  buildCursorMcpRegistration,
  formatCursorMcpJson,
} from '../src/mcp-config.js'

describe('Cursor MCP configuration', () => {
  it('builds registerServer params for a local stdio server', () => {
    const registration = buildCursorMcpRegistration({
      nodePath: '/usr/bin/node',
      mcpScriptPath: '/opt/gooftoken/bin/mcp.mjs',
      statePath: '/home/me/.gooftoken/cursor/state.json',
      electron: true,
    })
    expect(registration).toEqual({
      name: 'gooftoken',
      server: {
        command: '/usr/bin/node',
        args: ['/opt/gooftoken/bin/mcp.mjs'],
        env: {
          ELECTRON_RUN_AS_NODE: '1',
          GOOFTOKEN_STATE: '/home/me/.gooftoken/cursor/state.json',
        },
      },
    })
  })

  it('omits env when not needed and never embeds an API key', () => {
    const registration = buildCursorMcpRegistration({
      nodePath: 'node',
      mcpScriptPath: 'bin/mcp.mjs',
    })
    expect(registration.server).toEqual({ command: 'node', args: ['bin/mcp.mjs'] })
    const json = formatCursorMcpJson(registration)
    expect(JSON.parse(json)).toEqual({ mcpServers: { gooftoken: { command: 'node', args: ['bin/mcp.mjs'] } } })
    expect(json).not.toMatch(/api[-_]?key|authorization|bearer/i)
  })

  it('merges into the mcpServers map shape used by .cursor/mcp.json', () => {
    const registration = buildCursorMcpRegistration({ nodePath: 'node', mcpScriptPath: 'mcp.mjs', serverName: 'gt' })
    expect(buildCursorMcpJson(registration)).toEqual({ mcpServers: { gt: { command: 'node', args: ['mcp.mjs'] } } })
  })

  it('detects the optional Cursor MCP API', () => {
    expect(cursorMcpApi(undefined)).toBeUndefined()
    expect(cursorMcpApi({})).toBeUndefined()
    expect(canRegisterCursorMcp({ cursor: { mcp: {} } })).toBe(false)
    const registerServer = (): void => undefined
    const api = { cursor: { mcp: { registerServer } } }
    expect(cursorMcpApi(api)?.registerServer).toBe(registerServer)
    expect(canRegisterCursorMcp(api)).toBe(true)
  })
})
