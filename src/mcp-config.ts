/** Cursor MCP registration parameters and `.cursor/mcp.json` snippets (never carry the API key). */
import { MCP_SERVER_NAME } from './constants.js'

export interface CursorMcpServerEntry {
  command: string
  args: string[]
  env?: Record<string, string>
}

export interface CursorMcpRegistration {
  name: string
  server: CursorMcpServerEntry
}

export interface CursorMcpJson {
  mcpServers: Record<string, CursorMcpServerEntry>
}

export interface CursorMcpOptions {
  nodePath: string
  mcpScriptPath: string
  statePath?: string
  /** The VS Code extension host runs inside Electron; run it as Node via ELECTRON_RUN_AS_NODE. */
  electron?: boolean
  serverName?: string
}

export function buildCursorMcpRegistration(options: CursorMcpOptions): CursorMcpRegistration {
  const env: Record<string, string> = {}
  if (options.electron) env.ELECTRON_RUN_AS_NODE = '1'
  if (options.statePath?.trim()) env.GOOFTOKEN_STATE = options.statePath.trim()
  const server: CursorMcpServerEntry = {
    command: options.nodePath,
    args: [options.mcpScriptPath],
  }
  if (Object.keys(env).length > 0) server.env = env
  return { name: options.serverName ?? MCP_SERVER_NAME, server }
}

export function buildCursorMcpJson(registration: CursorMcpRegistration): CursorMcpJson {
  return { mcpServers: { [registration.name]: registration.server } }
}

export function formatCursorMcpJson(registration: CursorMcpRegistration): string {
  return JSON.stringify(buildCursorMcpJson(registration), null, 2)
}

export const MCP_CONFIG_LOCATIONS = [
  '项目：.cursor/mcp.json（顶层 mcpServers）',
  '全局：~/.cursor/mcp.json（顶层 mcpServers）',
  'Cursor 插件：插件根目录 mcp.json 自动发现',
] as const
