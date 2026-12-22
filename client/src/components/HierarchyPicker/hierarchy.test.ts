import { describe, expect, it } from 'vitest'
import {
  buildHierarchy,
  createResultCounter,
  searchHierarchy,
  selectionState,
  toggleSelection,
  type HierarchyItem,
} from './hierarchy'

const lung = { code: 'LUNG', name: 'Lung' }
const nsclc = { code: 'NSCLC', name: 'Non-Small Cell Lung Cancer' }
const adeno = { code: 'LUAD', name: 'Lung Adenocarcinoma' }
const bowel = { code: 'BOWEL', name: 'Bowel' }
const shared: HierarchyItem = {
  id: 'shared',
  name: 'Shared term',
  paths: [[lung, nsclc, adeno], [bowel]],
  identifiers: ['ncit:C123'],
}
const exact = { id: 'exact', name: 'Exact term', paths: [[lung, nsclc]] }
const other = { id: 'other', name: 'Other term', paths: [[lung]] }
const items = [shared, exact, other]

describe('result-backed hierarchy', () => {
  it('preserves a direct term separately from narrower terms and hides redundant steps', () => {
    const [, root] = buildHierarchy(items)
    expect(root.items).toEqual([other])
    expect(root.children).toHaveLength(1)
    expect(root.children[0].name).toBe(nsclc.name)
    expect(root.children[0].items).toEqual([exact, shared])
    expect(root.children[0].children).toHaveLength(0)
    expect(buildHierarchy([shared])[1].items).toEqual([shared])
    expect(shared.paths[0]).toEqual([lung, nsclc, adeno])
  })

  it('deduplicates IDs inside a branch while preserving alternative paths', () => {
    const item = { ...shared, paths: [...shared.paths, [lung, nsclc]] }
    const [first, second] = buildHierarchy([item])
    expect(first.ids).toEqual(['shared'])
    expect(second.ids).toEqual(['shared'])
    expect(second.items).toEqual([item])
  })

  it('skips a chain of single choices while retaining the top category and full path', () => {
    const [, root] = buildHierarchy([shared, exact])
    expect(root.name).toBe(lung.name)
    expect(root.children).toEqual([])
    expect(root.items).toEqual([exact, shared])
    expect(root.items[1].paths[0]).toEqual([lung, nsclc, adeno])
  })

  it('checks a branch, synchronizes shared terms and supports exceptions', () => {
    const [first, second] = buildHierarchy(items)
    const selected = toggleSelection(['shared'], second.ids, true)
    expect(selected).toHaveLength(3)
    expect(selectionState(new Set(selected), first.ids).checked).toBe(true)
    const refined = toggleSelection(selected, first.ids, false)
    expect(selectionState(new Set(refined), second.ids)).toEqual({
      checked: false,
      indeterminate: true,
    })
    expect(selectionState(new Set(refined), first.ids)).toEqual({
      checked: false,
      indeterminate: false,
    })
    expect(toggleSelection(refined, second.ids, false)).toEqual([])
    expect(selected).toHaveLength(3)
  })

  it('searches names, identifiers and hidden path segments and returns one match per item', () => {
    expect(searchHierarchy(items, '  SHARED  ')).toEqual([{ item: shared, path: shared.paths[0] }])
    expect(searchHierarchy(items, 'ncit:c123')[0].item).toBe(shared)
    expect(searchHierarchy(items, 'lung LUAD')[0].item).toBe(shared)
    expect(searchHierarchy(items, 'bowel')[0].path).toEqual([bowel])
    expect(searchHierarchy(items, 'NSCLC').map(({ item }) => item.id)).toEqual(['exact', 'shared'])
    expect(searchHierarchy(items, 'unknown')).toEqual([])
  })

  it('counts distinct rows, including repeated and overlapping disease IDs', () => {
    const count = createResultCounter([['shared', 'exact', 'exact'], ['exact'], ['other'], []])
    expect(count([])).toBe(4)
    expect(count(['shared'])).toBe(1)
    expect(count(['exact'])).toBe(2)
    expect(count(['shared', 'exact'])).toBe(2)
    expect(count(['shared', 'exact', 'other'])).toBe(3)
    expect(count(['missing'])).toBe(0)
    expect(createResultCounter([])(['shared'])).toBe(0)
  })
})
