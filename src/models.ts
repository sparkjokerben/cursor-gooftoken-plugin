/** Model catalog helpers for the Cursor QuickPick and copy actions. */
import { modelName, type GatewayModel } from '../../gooftoken-harness-core/src/models.js'
import type { ModelSelection } from '../../gooftoken-harness-core/src/types.js'

export interface ModelPickItem {
  id: string
  label: string
  description: string
  detail: string
  picked: boolean
}

export function buildModelPickItems(catalog: readonly GatewayModel[], selection?: ModelSelection): ModelPickItem[] {
  const selected = new Set(selection?.ids ?? [])
  return catalog.map(model => ({
    id: model.id,
    label: model.id,
    description: modelName(model),
    detail: [model.vendor, model.gradeSuffix].filter(Boolean).join(' · '),
    picked: selected.has(model.id),
  }))
}

export function parseModelIdList(input: string): string[] {
  return [...new Set(input.split(/[\s,;]+/).map(item => item.trim()).filter(Boolean))]
}

export function applyModelPick(pickedIds: readonly string[]): string[] {
  return [...new Set(pickedIds.map(id => id.trim()).filter(Boolean))]
}

/** Keep the previous default when it is still selected; otherwise fall back to the first id. */
export function resolveDefaultModel(previous: string | undefined, ids: readonly string[]): string {
  if (previous && ids.includes(previous)) return previous
  return ids[0] ?? ''
}

/** One callable id per line, ready to paste into Cursor's “+ Add Custom Model”. */
export function formatModelIdsForCursor(ids: readonly string[]): string {
  return [...new Set(ids.map(id => id.trim()).filter(Boolean))].join('\n')
}
