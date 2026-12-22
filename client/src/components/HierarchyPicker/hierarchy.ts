export type PathSegment = { code: string; name: string }

export type HierarchyItem = {
  id: string
  name: string
  paths: PathSegment[][]
  identifiers?: string[]
}

export type Branch = {
  key: string
  name: string
  ids: string[]
  children: Branch[]
  items: HierarchyItem[]
}

type Group = {
  name: string
  key: string
  groups: Map<string, Group>
  items: Map<string, HierarchyItem>
}

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name)

/** Keep full paths on items, but skip intermediate steps that offer no choice. */
export function buildHierarchy(items: HierarchyItem[]): Branch[] {
  const roots = new Map<string, Group>()
  for (const item of items) {
    for (const path of item.paths) {
      let groups = roots
      let key = ''
      path.forEach(({ code, name }, index) => {
        key += '/' + encodeURIComponent(code)
        let group = groups.get(code)
        if (!group) {
          group = { key, name, groups: new Map(), items: new Map() }
          groups.set(code, group)
        }
        if (index === path.length - 1) group.items.set(item.id, item)
        groups = group.groups
      })
    }
  }

  function compact(group: Group): Branch {
    const children: Branch[] = []
    const direct = new Map(group.items)
    for (const child of group.groups.values()) {
      const branch = compact(child)
      if (branch.ids.length === 1) {
        direct.set(branch.ids[0], branch.items[0])
      } else {
        children.push(branch)
      }
    }
    // Keep the outermost category when successive levels cover the same terms.
    if (!direct.size && children.length === 1) {
      return { ...children[0], name: group.name, key: group.key }
    }
    const ids = new Set([...direct.keys(), ...children.flatMap((child) => child.ids)])
    return {
      name: group.name,
      key: group.key,
      ids: [...ids],
      children: children.sort(byName),
      items: [...direct.values()].sort(byName),
    }
  }
  return [...roots.values()].map(compact).sort(byName)
}

export function searchHierarchy(items: HierarchyItem[], query: string) {
  const words = query.trim().toLowerCase().split(/\s+/)
  return items
    .flatMap((item) => {
      const fields = [item.name, item.id, ...(item.identifiers ?? [])]
      const path = item.paths.find((segments) => {
        const text = [...fields, ...segments.flatMap(({ name, code }) => [name, code])]
          .join(' ')
          .toLowerCase()
        return words.every((word) => text.includes(word))
      })
      return path ? [{ item, path }] : []
    })
    .sort((a, b) => byName(a.item, b.item))
}

/** Selection is by concept ID, even when a concept appears in several branches. */
export function toggleSelection(selected: string[], ids: string[], checked: boolean) {
  const next = new Set(selected)
  ids.forEach((id) => (checked ? next.add(id) : next.delete(id)))
  return [...next]
}

export function selectionState(selected: Set<string>, ids: string[]) {
  const count = ids.filter((id) => selected.has(id)).length
  return { checked: count === ids.length, indeterminate: count > 0 && count < ids.length }
}

/** The same result can belong to multiple terms. Count its row only once. */
export function createResultCounter(rows: string[][]) {
  const byId = new Map<string, Set<number>>()
  rows.forEach((ids, index) => {
    ids.forEach((id) => {
      if (!byId.has(id)) byId.set(id, new Set())
      byId.get(id)!.add(index)
    })
  })
  return (ids: string[]) => {
    if (ids.length === 0) return rows.length
    if (ids.length === 1) return byId.get(ids[0])?.size ?? 0
    const matches = new Set<number>()
    ids.forEach((id) => byId.get(id)?.forEach((index) => matches.add(index)))
    return matches.size
  }
}
