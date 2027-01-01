import { runMcpServer } from '../../gooftoken-harness-core/src/mcp.js'
import { MCP_SERVER_NAME, PLUGIN_VERSION } from './constants.js'
import { createCursorService } from './service.js'

const service = createCursorService()
await runMcpServer({ service, name: MCP_SERVER_NAME, version: PLUGIN_VERSION })
