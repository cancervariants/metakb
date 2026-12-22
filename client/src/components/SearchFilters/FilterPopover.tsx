import { useId, useState, type ReactNode } from 'react'
import { Box, Button, Popover, Typography } from '@mui/material'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'

interface FilterPopoverProps {
  title: string
  count: number
  onClear: () => void
  children: ReactNode
}

export default function FilterPopover({ title, count, onClear, children }: FilterPopoverProps) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const id = useId()
  const active = count > 0
  return (
    <>
      <Button
        size="small"
        variant="outlined"
        endIcon={<ExpandMoreIcon />}
        aria-haspopup="dialog"
        aria-expanded={!!anchor}
        aria-controls={anchor ? id : undefined}
        onClick={(event) => setAnchor(event.currentTarget)}
        sx={{
          textTransform: 'none',
          fontWeight: 600,
          borderRadius: 2,
          px: 1.5,
          minHeight: 36,
          color: active || anchor ? 'primary.dark' : 'text.primary',
          borderColor: active || anchor ? 'primary.main' : 'divider',
          bgcolor: active || anchor ? '#eef8f4' : 'background.paper',
          '&:hover': { borderColor: 'primary.main' },
        }}
      >
        {title}
        {active && (
          <Box component="span" sx={{ ml: 0.75, fontWeight: 700 }}>
            {count}
          </Box>
        )}
      </Button>
      <Popover
        open={!!anchor}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        slotProps={{
          paper: {
            role: 'dialog',
            id,
            'aria-label': title,
            sx: {
              mt: 0.75,
              width: 310,
              borderRadius: 2.5,
              boxShadow: '0 6px 32px #18252b26',
              border: '1px solid',
              borderColor: 'divider',
            },
          },
        }}
      >
        <Box display="flex" alignItems="center" justifyContent="space-between" px={2} pt={1.25}>
          <Typography variant="subtitle2" fontWeight={700}>
            {title}
          </Typography>
          <Button
            size="small"
            disabled={!active}
            onClick={() => {
              onClear()
              setAnchor(null)
            }}
            sx={{ textTransform: 'none' }}
          >
            Clear
          </Button>
        </Box>
        <Box
          sx={{
            px: 2,
            py: 1.5,
            maxHeight: 'min(380px, 55dvh)',
            overflowY: 'auto',
            '& .MuiFormControlLabel-label': { fontSize: 14, overflowWrap: 'anywhere' },
            '& .MuiCheckbox-root': { py: 0.75 },
          }}
        >
          {children}
        </Box>
      </Popover>
    </>
  )
}
