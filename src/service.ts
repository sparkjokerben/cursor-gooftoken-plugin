import { defaultStatePath } from '../../gooftoken-harness-core/src/config.js'
import { GoofTokenService } from '../../gooftoken-harness-core/src/service.js'
import type { Logger, StateStore } from '../../gooftoken-harness-core/src/types.js'
import { HARNESS } from './constants.js'

export interface CursorServiceOptions {
  statePath?: string
  issuerUrl?: string
  gatewayUrl?: string
  clientId?: string
  store?: StateStore
  fetch?: typeof fetch
  now?: () => number
  sleep?: (ms: number) => Promise<void>
  logger?: Logger
}

export function cursorStatePath(override?: string): string {
  return override?.trim() || defaultStatePath(HARNESS)
}

export function createCursorService(options: CursorServiceOptions = {}): GoofTokenService {
  return new GoofTokenService({
    harness: HARNESS,
    statePath: options.store ? undefined : cursorStatePath(options.statePath),
    store: options.store,
    config: {
      issuerUrl: options.issuerUrl,
      gatewayUrl: options.gatewayUrl,
      clientId: options.clientId,
    },
    fetch: options.fetch,
    now: options.now,
    sleep: options.sleep,
    logger: options.logger,
  })
}
