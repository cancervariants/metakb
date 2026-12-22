import { useMemo, useState } from 'react'
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogTitle,
  IconButton,
  useMediaQuery,
} from '@mui/material'
import AccountTreeOutlined from '@mui/icons-material/AccountTreeOutlined'
import Close from '@mui/icons-material/Close'
import ExpandMore from '@mui/icons-material/ExpandMore'
import type { MappableConcept } from '../../models/domain'
import { getDiseasePaths, UNCATEGORIZED_TISSUE } from '../../utils/oncotree'
import type { AssertionResult } from '../../utils/results'
import HierarchyPicker from '../HierarchyPicker/HierarchyPicker'
import { createResultCounter, type HierarchyItem } from '../HierarchyPicker/hierarchy'

export interface DiseaseFilterProps {
  diseases: (MappableConcept & { id: string })[]
  labels: Map<string, string>
  eligibleRows: AssertionResult[]
  selected: string[]
  onChange: (selected: string[]) => void
}

function toItem(disease: MappableConcept & { id: string }): HierarchyItem {
  const paths = getDiseasePaths(disease)
  const codings = [disease.primaryCoding, ...(disease.mappings ?? []).map((m) => m.coding)]
  return {
    id: disease.id,
    name: disease.name || disease.id,
    paths: paths.length ? paths : [[UNCATEGORIZED_TISSUE]],
    identifiers: codings.flatMap((coding) =>
      coding ? [coding.id ?? coding.code, coding.code] : [],
    ),
  }
}

export default function DiseaseFilter({
  diseases,
  labels,
  eligibleRows,
  selected,
  onChange,
}: DiseaseFilterProps) {
  // Closing drops all draft edits. An empty draft previews the unfiltered disease facet.
  const [draft, setDraft] = useState<string[] | null>(null)
  const compact = useMediaQuery('(max-width:720px)')
  const items = useMemo(() => diseases.map(toItem), [diseases])
  const countResults = useMemo(
    () =>
      createResultCounter(
        eligibleRows.map((row) => row.diseases.flatMap((term) => (term.id ? [term.id] : []))),
      ),
    [eligibleRows],
  )
  const count = countResults(draft ?? selected)
  const close = () => setDraft(null)

  return (
    <>
      <Button
        variant="contained"
        size="small"
        disableElevation
        startIcon={<AccountTreeOutlined />}
        endIcon={<ExpandMore />}
        sx={{
          minHeight: 36,
          px: 1.75,
          borderRadius: 2,
          textTransform: 'none',
          fontWeight: 600,
          bgcolor: '#20785d',
        }}
        onClick={() => setDraft(selected)}
        aria-haspopup="dialog"
        aria-expanded={draft !== null}
      >
        Disease{selected.length > 0 && ' (' + selected.length + ')'}
      </Button>
      <Dialog
        open={draft !== null}
        onClose={close}
        fullWidth
        fullScreen={compact}
        maxWidth={false}
        aria-labelledby="disease-dialog-title"
        slotProps={{
          transition: {
            onEntered: (node) => {
              if (!node.querySelector('button:focus, input:focus')) {
                node.querySelector('input')?.focus()
              }
            },
          },
          paper: {
            sx: compact ? {} : { maxWidth: 940, height: 'min(720px, 88dvh)', borderRadius: 3 },
          },
        }}
      >
        <DialogTitle
          id="disease-dialog-title"
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontWeight: 700,
            px: { xs: 2, sm: 3 },
            py: 1.75,
          }}
        >
          Select diseases
          <IconButton aria-label="Close disease picker" onClick={close}>
            <Close />
          </IconButton>
        </DialogTitle>
        <HierarchyPicker
          items={items}
          noun="diseases"
          labels={labels}
          selected={draft ?? selected}
          onChange={setDraft}
          countResults={countResults}
        />
        <DialogActions
          disableSpacing
          sx={{
            gap: 1,
            flexWrap: 'wrap',
            px: { xs: 1, sm: 3 },
            py: 1.75,
            '& .MuiButton-root': { textTransform: 'none', borderRadius: 2 },
          }}
        >
          <Button disabled={!draft?.length} onClick={() => setDraft([])} size="small">
            {compact ? 'Clear' : 'Clear selection'}
          </Button>
          <Box flex={1} />
          <Button color="inherit" onClick={close}>
            Cancel
          </Button>
          <Button
            variant="contained"
            disableElevation
            onClick={() => {
              if (draft) onChange(draft)
              close()
            }}
            sx={{ bgcolor: '#20785d', fontWeight: 600 }}
          >
            <span aria-live="polite">
              Show {count.toLocaleString()} {count === 1 ? 'result' : 'results'}
            </span>
          </Button>
        </DialogActions>
      </Dialog>
    </>
  )
}
