/** Narrow typings for Cursor's optional extension API, reached through `(vscode as any).cursor`. */
import type { CursorMcpRegistration } from './mcp-config.js'

export interface CursorMcpApi {
  registerServer?: (registration: CursorMcpRegistration) => void | Promise<void>
  unregisterServer?: (name: string) => void | Promise<void>
}

export interface CursorVscodeApi {
  cursor?: {
    mcp?: CursorMcpApi
    plugins?: {
      registerPath?: (path: string) => void | Promise<void>
      unregisterPath?: (path: string) => void | Promise<void>
    }
  }
}

export function cursorMcpApi(vscodeApi: unknown): CursorMcpApi | undefined {
  const cursor = (vscodeApi as CursorVscodeApi | undefined)?.cursor
  return cursor?.mcp && typeof cursor.mcp === 'object' ? cursor.mcp : undefined
}

export function canRegisterCursorMcp(vscodeApi: unknown): boolean {
  return typeof cursorMcpApi(vscodeApi)?.registerServer === 'function'
}
