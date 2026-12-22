import { useId, useMemo, useRef, useState } from 'react'
import {
  Box,
  Button,
  Checkbox,
  IconButton,
  InputAdornment,
  TextField,
  Tooltip,
} from '@mui/material'
import AccountTreeOutlined from '@mui/icons-material/AccountTreeOutlined'
import ChevronRight from '@mui/icons-material/ChevronRight'
import Close from '@mui/icons-material/Close'
import Search from '@mui/icons-material/Search'
import {
  buildHierarchy,
  searchHierarchy,
  selectionState,
  toggleSelection,
  type Branch,
  type HierarchyItem,
  type PathSegment,
} from './hierarchy'
import styles from './HierarchyPicker.module.css'

interface HierarchyPickerProps {
  items: HierarchyItem[]
  selected: string[]
  onChange: (ids: string[]) => void
  countResults: (ids: string[]) => number
  noun: string
  labels?: Map<string, string>
}

function PathDetails({
  item,
  reveal,
}: {
  item: HierarchyItem
  reveal: (item: HierarchyItem, path: PathSegment[]) => void
}) {
  const [showAll, setShowAll] = useState(false)
  return (
    <div className={styles.details}>
      <strong>{item.name}</strong>
      <div className={styles.identifier}>{item.identifiers?.[0] ?? item.id}</div>
      {(showAll ? item.paths : item.paths.slice(0, 2)).map((path) => (
        <button
          type="button"
          key={path.map((segment) => segment.code).join('/')}
          className={styles.path}
          onClick={() => reveal(item, path)}
          title="Show in tree"
        >
          {path.map(({ name, code }, index) => (
            <span key={code} title={code} style={{ paddingInlineStart: index * 10 }}>
              {index > 0 && <ChevronRight fontSize="small" />}
              {name}
            </span>
          ))}
        </button>
      ))}
      {item.paths.length > 2 && (
        <Button size="small" onClick={() => setShowAll(!showAll)}>
          {showAll ? 'Show fewer paths' : 'Show all ' + item.paths.length + ' paths'}
        </Button>
      )}
    </div>
  )
}

/** Controlled, ontology-independent picker. Row focus and expansion never change selection. */
export default function HierarchyPicker({
  items,
  selected,
  onChange,
  countResults,
  noun,
  labels,
}: HierarchyPickerProps) {
  const [query, setQuery] = useState('')
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const [focusId, setFocusId] = useState<string>()
  const [review, setReview] = useState(false)
  const tree = useMemo(() => buildHierarchy(items), [items])
  const byId = useMemo(() => new Map(items.map((item) => [item.id, item])), [items])
  const chosen = new Set(selected)
  const focused = focusId ? byId.get(focusId) : undefined
  const matches = useMemo(
    () => (query.trim() ? searchHierarchy(items, query) : null),
    [items, query],
  )
  const treeId = useId()
  const searchRef = useRef<HTMLInputElement>(null)
  const browseRef = useRef<HTMLDivElement>(null)

  const reveal = (item: HierarchyItem, path: PathSegment[]) => {
    let key = ''
    const open = new Set(expanded)
    for (const segment of path) {
      key += '/' + encodeURIComponent(segment.code)
      open.add(key)
    }
    setExpanded(open)
    setQuery('')
    setReview(false)
    setFocusId(item.id)
    requestAnimationFrame(() => {
      // Compressed paths may terminate at any visible ancestor.
      const target = Array.from(
        browseRef.current?.querySelectorAll<HTMLButtonElement>('[data-item]') ?? [],
      )
        .filter((el) => el.dataset.item === item.id && open.has(el.dataset.branch ?? ''))
        .find((el) => (key + '/').startsWith(el.dataset.branch + '/'))
      target?.focus({ preventScroll: true })
      target?.scrollIntoView({ block: 'nearest' })
    })
  }

  const toggleBranch = (key: string) => {
    const next = new Set(expanded)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    setExpanded(next)
  }

  const checkbox = (ids: string[], label: string, item?: HierarchyItem) => {
    const state = selectionState(chosen, ids)
    return (
      <Checkbox
        size="small"
        sx={{ p: 0.75 }}
        {...state}
        slotProps={{
          input: {
            'aria-label': label,
            'aria-checked': state.indeterminate ? 'mixed' : state.checked,
          },
        }}
        onChange={(event) => {
          onChange(toggleSelection(selected, ids, event.target.checked))
          if (item) setFocusId(item.id)
        }}
      />
    )
  }

  const renderItem = (item: HierarchyItem, branch: string, path?: PathSegment[]) => (
    <div key={item.id} className={styles.row} data-focused={item.id === focusId}>
      {checkbox([item.id], item.name, item)}
      <button
        type="button"
        className={styles.label}
        data-item={item.id}
        data-branch={branch}
        aria-label={'View details for ' + item.name}
        onClick={() => {
          setFocusId(item.id)
          setReview(true)
        }}
      >
        {item.name}
        {path && <small>{path.map((segment) => segment.name).join(' › ')}</small>}
        {item.paths.length > 1 && <small>{item.paths.length} paths</small>}
      </button>
      {path && (
        <Tooltip title="Show in tree">
          <IconButton
            size="small"
            aria-label={'Show ' + item.name + ' in tree'}
            onClick={() => reveal(item, path)}
          >
            <AccountTreeOutlined fontSize="small" />
          </IconButton>
        </Tooltip>
      )}
      <span className={styles.count}>{countResults([item.id])}</span>
    </div>
  )

  const renderBranch = (branch: Branch) => {
    const open = expanded.has(branch.key)
    const id = treeId + branch.key
    return (
      <div key={branch.key}>
        <div className={styles.row}>
          <IconButton
            size="small"
            aria-label={(open ? 'Collapse ' : 'Expand ') + branch.name}
            aria-expanded={open}
            aria-controls={open ? id : undefined}
            onClick={() => toggleBranch(branch.key)}
          >
            <ChevronRight fontSize="small" sx={{ transform: open ? 'rotate(90deg)' : 'none' }} />
          </IconButton>
          {checkbox(branch.ids, 'Select all in ' + branch.name)}
          <button
            type="button"
            className={styles.label}
            aria-expanded={open}
            onClick={() => toggleBranch(branch.key)}
          >
            <strong>{branch.name}</strong>
          </button>
          <span className={styles.count}>{countResults(branch.ids)}</span>
        </div>
        {open && (
          <div id={id} className={styles.children}>
            {branch.children.map(renderBranch)}
            {branch.items.map((item) => renderItem(item, branch.key))}
          </div>
        )}
      </div>
    )
  }

  return (
    <Box className={styles.root}>
      <div className={styles.search}>
        <TextField
          autoFocus
          inputRef={searchRef}
          fullWidth
          size="small"
          placeholder={'Search ' + noun + ', categories or IDs'}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setReview(false)
          }}
          slotProps={{
            htmlInput: { 'aria-label': 'Search ' + noun },
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <Search fontSize="small" />
                </InputAdornment>
              ),
              endAdornment: query && (
                <IconButton
                  size="small"
                  aria-label="Clear search"
                  onClick={() => {
                    setQuery('')
                    searchRef.current?.focus()
                  }}
                >
                  <Close fontSize="small" />
                </IconButton>
              ),
              sx: { borderRadius: 2, minHeight: 44 },
            },
          }}
        />
      </div>
      <div className={styles.mobileTabs}>
        <Button aria-pressed={!review} onClick={() => setReview(false)}>
          Browse
        </Button>
        <Button aria-pressed={review} onClick={() => setReview(true)}>
          Selection ({selected.length}) & details
        </Button>
      </div>
      <div className={styles.columns} data-review={review}>
        <div className={styles.browser}>
          <div className={styles.heading}>
            <span aria-live="polite">
              {matches ? 'Matches (' + matches.length + ')' : 'Browse ' + noun}
            </span>
            {!matches && expanded.size > 0 && (
              <Button size="small" onClick={() => setExpanded(new Set())}>
                Collapse all
              </Button>
            )}
            <span className={styles.resultsLabel}>Results</span>
          </div>
          <div ref={browseRef} className={styles.list} key={matches ? 'matches' : 'tree'}>
            {matches ? (
              <>
                {matches.length > 1 && (
                  <div className={styles.row}>
                    {checkbox(
                      matches.map(({ item }) => item.id),
                      'Select all matches',
                    )}
                    <strong>Select all matches</strong>
                  </div>
                )}
                {matches.map(({ item, path }) => renderItem(item, '', path))}
                {!matches.length && (
                  <div className={styles.empty}>No matches found. Try a different name or ID.</div>
                )}
              </>
            ) : tree.length ? (
              tree.map(renderBranch)
            ) : (
              <div className={styles.empty}>No {noun} available.</div>
            )}
          </div>
        </div>
        <aside className={styles.aside}>
          <div className={styles.heading}>Selected ({selected.length})</div>
          <div className={styles.selection}>
            {selected.length === 0 && <p>Check a category or an individual term to add it here.</p>}
            {selected.map((id) => {
              const item = byId.get(id)
              const name = item?.name ?? labels?.get(id) ?? id
              return (
                <div key={id} className={styles.selectedItem}>
                  <button
                    type="button"
                    className={styles.label}
                    disabled={!item}
                    onClick={() => setFocusId(id)}
                  >
                    {name}
                  </button>
                  <IconButton
                    size="small"
                    aria-label={'Remove ' + name}
                    onClick={() => onChange(toggleSelection(selected, [id], false))}
                  >
                    <Close sx={{ fontSize: 16 }} />
                  </IconButton>
                </div>
              )
            })}
          </div>
          <div className={styles.heading}>
            <AccountTreeOutlined fontSize="small" />
            Hierarchy paths
          </div>
          {focused ? (
            <PathDetails key={focused.id} item={focused} reveal={reveal} />
          ) : (
            <p className={styles.hint}>
              Choose a term name to explore its paths without selecting it.
            </p>
          )}
        </aside>
      </div>
    </Box>
  )
}
