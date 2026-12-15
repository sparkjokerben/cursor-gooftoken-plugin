/** Tiny argv parser for the Cursor CLI; kept pure so tests do not spawn a process. */
export interface ParsedArgs {
  command: string
  args: string[]
  flags: Record<string, string | boolean>
}

export function parseCliArgs(argv: readonly string[]): ParsedArgs {
  const first = argv[0]
  const command = first && !first.startsWith('-') ? first : 'help'
  const args: string[] = []
  const flags: Record<string, string | boolean> = {}
  const start = command === 'help' && first?.startsWith('-') ? 0 : 1
  for (let index = start; index < argv.length; index += 1) {
    const token = argv[index]!
    if (!token.startsWith('--')) {
      args.push(token)
      continue
    }
    const [rawKey, rawValue] = token.slice(2).split('=', 2)
    if (!rawKey) continue
    if (rawValue !== undefined) {
      flags[rawKey] = rawValue
      continue
    }
    const next = argv[index + 1]
    if (next !== undefined && !next.startsWith('-')) {
      flags[rawKey] = next
      index += 1
    } else {
      flags[rawKey] = true
    }
  }
  return { command, args, flags }
}

export function boolFlag(flags: Record<string, string | boolean>, name: string, fallback = false): boolean {
  const value = flags[name]
  if (value === undefined) return fallback
  if (value === true) return true
  if (value === false) return false
  return value !== '0' && value !== 'false' && value !== 'no'
}

export function stringFlag(flags: Record<string, string | boolean>, name: string): string | undefined {
  const value = flags[name]
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

export function listFlag(flags: Record<string, string | boolean>, name: string): string[] {
  const value = stringFlag(flags, name)
  if (!value) return []
  return [...new Set(value.split(',').map(item => item.trim()).filter(Boolean))]
}
