import { spawnSync } from 'node:child_process'
import { chmodSync, existsSync, readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

function findEsbuild() {
  const explicit = process.env.ESBUILD_BIN
  if (explicit && existsSync(explicit)) return explicit
  try {
    return createRequire(import.meta.url).resolve('esbuild/bin/esbuild')
  } catch {
    // Fall back to a parent checkout's pnpm store (worktrees without a local install).
  }
  let dir = root
  for (let depth = 0; depth < 8; depth += 1) {
    const pnpmDir = join(dir, 'node_modules', '.pnpm')
    if (existsSync(pnpmDir)) {
      for (const entry of readdirSync(pnpmDir)) {
        if (!entry.startsWith('esbuild@')) continue
        const candidate = join(pnpmDir, entry, 'node_modules', 'esbuild', 'bin', 'esbuild')
        if (existsSync(candidate)) return candidate
      }
    }
    const parent = dirname(dir)
    if (parent === dir) break
    dir = parent
  }
  throw new Error('找不到 esbuild，请先安装依赖或设置 ESBUILD_BIN')
}

const esbuild = findEsbuild()
const common = ['--bundle', '--platform=node', '--target=node20', '--log-level=warning']

function run(args) {
  const result = spawnSync(esbuild, args, { cwd: root, stdio: 'inherit' })
  if (result.error) throw result.error
  if (result.status !== 0) process.exit(result.status ?? 1)
}

run([...common, 'src/extension.ts', '--format=cjs', '--external:vscode', '--outfile=dist/extension.cjs'])
run([...common, 'src/cli-main.ts', '--format=esm', '--banner:js=#!/usr/bin/env node', '--outfile=bin/cli.mjs'])
run([...common, 'src/mcp-main.ts', '--format=esm', '--banner:js=#!/usr/bin/env node', '--outfile=bin/mcp.mjs'])
chmodSync(join(root, 'bin', 'cli.mjs'), 0o755)
chmodSync(join(root, 'bin', 'mcp.mjs'), 0o755)
