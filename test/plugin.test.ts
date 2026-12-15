import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import { MCP_SERVER_NAME, PLUGIN_VERSION, STATE_PATH_SETTING } from '../src/constants.js'

function read(relative: string): string {
  return readFileSync(new URL(`../${relative}`, import.meta.url), 'utf8')
}

describe('Cursor plugin and extension manifests', () => {
  const pkg = JSON.parse(read('package.json')) as {
    name: string
    version: string
    main: string
    bin: Record<string, string>
    contributes: {
      commands: Array<{ command: string }>
      configuration: { properties: Record<string, unknown> }
    }
  }
  const plugin = JSON.parse(read('.cursor-plugin/plugin.json')) as Record<string, unknown>
  const mcp = JSON.parse(read('mcp.json')) as { mcpServers: Record<string, { command: string; args: string[]; env?: Record<string, string> }> }

  it('keeps versions aligned across package, plugin and constants', () => {
    expect(pkg.version).toBe(PLUGIN_VERSION)
    expect(plugin.version).toBe(PLUGIN_VERSION)
  })

  it('declares a valid Cursor plugin manifest', () => {
    expect(plugin.name).toBe('cursor-gooftoken-plugin')
    expect(String(plugin.name)).toMatch(/^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/)
    expect(plugin.skills).toBe('skills/')
    expect(plugin.commands).toBe('commands/')
    expect(plugin.mcpServers).toBe('mcp.json')
    expect(Object.keys(plugin).sort()).toEqual([
      'author',
      'commands',
      'description',
      'homepage',
      'keywords',
      'license',
      'mcpServers',
      'name',
      'repository',
      'skills',
      'version',
    ])
  })

  it('ships an MCP config that uses CURSOR_PLUGIN_ROOT and carries no key', () => {
    const server = mcp.mcpServers[MCP_SERVER_NAME]
    expect(server).toEqual({ command: 'node', args: ['${CURSOR_PLUGIN_ROOT}/bin/mcp.mjs'] })
    expect(read('mcp.json')).not.toMatch(/api[-_]?key|authorization|bearer/i)
    expect(mcp.mcpServers[MCP_SERVER_NAME]?.env).toBeUndefined()
  })

  it('exposes the extension entry, CLI and all contributed commands', () => {
    expect(pkg.main).toBe('./dist/extension.cjs')
    expect(pkg.bin['gooftoken-cursor']).toBe('./bin/cli.mjs')
    const source = read('src/extension.ts')
    for (const entry of pkg.contributes.commands) {
      expect(source).toContain(`register('${entry.command}'`)
    }
    expect(Object.keys(pkg.contributes.configuration.properties)).toContain(STATE_PATH_SETTING)
  })

  it('ships a skill with a bounded description and a command file', () => {
    const skill = read('skills/gooftoken/SKILL.md')
    const frontmatter = skill.split('---')[1] ?? ''
    expect(frontmatter).toContain('name: gooftoken')
    const description = /description:\s*(.+)/.exec(frontmatter)?.[1]?.trim() ?? ''
    expect(description.length).toBeGreaterThan(0)
    expect(description.length).toBeLessThanOrEqual(1024)
    expect(skill).toContain('gooftoken_web_search')
    const command = read('commands/gooftoken.md')
    expect(command).toContain('description:')
  })
})
