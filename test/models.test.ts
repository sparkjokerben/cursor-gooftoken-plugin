import { describe, expect, it } from 'vitest'

import {
  applyModelPick,
  buildModelPickItems,
  formatModelIdsForCursor,
  parseModelIdList,
  resolveDefaultModel,
} from '../src/models.js'
import { catalog } from './helpers.js'

describe('Cursor model selection helpers', () => {
  it('marks previously selected models in QuickPick items', () => {
    const items = buildModelPickItems(catalog, {
      ids: ['deepseek-v4.1-pro-standard'],
      defaultModel: 'deepseek-v4.1-pro-standard',
    })
    expect(items.map(item => item.id)).toEqual(catalog.map(model => model.id))
    expect(items.find(item => item.picked)?.id).toBe('deepseek-v4.1-pro-standard')
    expect(items[0]?.label).toBe('deepseek-v4.1-pro-standard')
    expect(items[0]?.description).toBe('DeepSeek V4.1 Pro -standard')
  })

  it('parses comma or whitespace separated model ids', () => {
    expect(parseModelIdList('a, b\n a ;c')).toEqual(['a', 'b', 'c'])
    expect(parseModelIdList('  ')).toEqual([])
  })

  it('dedupes picked ids and keeps the default when possible', () => {
    expect(applyModelPick(['a', ' b ', 'a', ''])).toEqual(['a', 'b'])
    expect(resolveDefaultModel('b', ['a', 'b'])).toBe('b')
    expect(resolveDefaultModel('gone', ['a', 'b'])).toBe('a')
    expect(resolveDefaultModel(undefined, [])).toBe('')
  })

  it('formats one callable id per line for Cursor custom models', () => {
    expect(formatModelIdsForCursor(['a', 'b', 'a', ' '])).toBe('a\nb')
  })
})
