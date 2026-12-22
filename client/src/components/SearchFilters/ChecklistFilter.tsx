import { useState } from 'react'
import { FormGroup, FormControlLabel, Checkbox, Typography, TextField } from '@mui/material'
import FilterPopover from './FilterPopover'

export interface ChecklistFilterProps<T> {
  // title of filter section
  title: string
  // complete options to select from
  options: T[]
  // stable key stored in selection state
  getOptionId: (option: T) => string
  // user-facing text for an option
  getOptionLabel: (option: T) => string
  // subset of options indicating what's selected by the user
  selected: string[]
  // setter to set selections
  setSelected: (values: string[]) => void
}

const ChecklistFilter = <T,>(props: ChecklistFilterProps<T>) => (
  <FilterPopover
    title={props.title}
    count={props.selected.length}
    onClear={() => props.setSelected([])}
  >
    <ChecklistOptions {...props} />
  </FilterPopover>
)

// Mount the search field with the popover so reopening starts with the full list.
const ChecklistOptions = <T,>({
  title,
  options,
  getOptionId,
  getOptionLabel,
  selected,
  setSelected,
}: ChecklistFilterProps<T>) => {
  const [search, setSearch] = useState('')

  const showSearch = options.length > 5

  const filteredOptions = options.filter((opt) =>
    getOptionLabel(opt).toLowerCase().includes(search.trim().toLowerCase()),
  )

  const toggleOption = (option: T, checked: boolean) => {
    const id = getOptionId(option)
    if (checked) setSelected([...selected, id])
    else setSelected(selected.filter((selectedId) => selectedId !== id))
  }

  return (
    <>
      {showSearch && (
        <TextField
          size="small"
          type="search"
          autoFocus
          slotProps={{ htmlInput: { 'aria-label': 'Search ' + title.toLowerCase() } }}
          placeholder={`Search ${title.toLowerCase()}...`}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          fullWidth
          sx={{ mb: 1, position: 'sticky', top: 0, bgcolor: 'background.paper', zIndex: 1 }}
        />
      )}

      <FormGroup>
        {filteredOptions.map((opt) => (
          <FormControlLabel
            key={getOptionId(opt)}
            control={
              <Checkbox
                checked={selected.includes(getOptionId(opt))}
                onChange={(e) => toggleOption(opt, e.target.checked)}
              />
            }
            label={getOptionLabel(opt)}
          />
        ))}
      </FormGroup>

      {filteredOptions.length === 0 && (
        <Typography variant="body2" color="text.secondary">
          No matching options
        </Typography>
      )}
    </>
  )
}

export default ChecklistFilter
