/** CLI entry bundled to bin/cli.mjs. */
import { fileURLToPath } from 'node:url'

import { runCursorCli } from './cli.js'

const mcpScriptPath = fileURLToPath(new URL('./mcp.mjs', import.meta.url))
process.exitCode = await runCursorCli(process.argv.slice(2), { mcpScriptPath })
