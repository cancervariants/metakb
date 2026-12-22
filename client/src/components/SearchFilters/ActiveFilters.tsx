import { Button, Chip, Stack } from '@mui/material'
import { useState } from 'react'

type Filter = { type: string; label: string; value: string }

interface ActiveFiltersProps {
  filters: Filter[]
  onRemove: (filter: Filter) => void
  onClear: () => void
}

export default function ActiveFilters({ filters, onRemove, onClear }: ActiveFiltersProps) {
  const [expanded, setExpanded] = useState(false)
  const limit = 4
  return (
    <Stack
      id="active-filters"
      direction="row"
      flexWrap="wrap"
      alignItems="center"
      gap={0.75}
      mt={1.5}
      sx={{ '& .MuiButton-root': { textTransform: 'none', color: 'primary.dark' } }}
    >
      {(expanded ? filters : filters.slice(0, limit)).map((filter) => (
        <Chip
          key={filter.type + '-' + filter.value}
          label={filter.label}
          title={filter.label}
          size="small"
          onDelete={() => onRemove(filter)}
          sx={{
            maxWidth: 'min(250px, 100%)',
            bgcolor: '#e1f2ec',
            color: '#185b47',
            '& .MuiChip-deleteIcon': { color: '#427a6c' },
          }}
        />
      ))}
      {filters.length > limit && (
        <Button size="small" onClick={() => setExpanded(!expanded)} aria-expanded={expanded}>
          {expanded ? 'Show less' : '+' + (filters.length - limit) + ' more'}
        </Button>
      )}
      <Button size="small" onClick={onClear}>
        Clear all
      </Button>
    </Stack>
  )
}
