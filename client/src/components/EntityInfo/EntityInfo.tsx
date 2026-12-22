import { Box, Typography } from '@mui/material'
import { CategoricalVariant, MappableConcept } from '../../models/domain'
import GeneInfo from './GeneInfo'
import VariationInfo from './VariationInfo'

type InfoRowProps = {
  label: string
  children: React.ReactNode
  show?: boolean
}

export const InfoRow = ({ label, children, show = true }: InfoRowProps) => {
  if (!show) return null

  return (
    <Box display="flex" flexDirection={{ xs: 'column', sm: 'row' }}>
      <Box sx={{ width: 170, flexShrink: 0 }}>
        <Typography fontWeight="bold">{label}</Typography>
      </Box>
      <Box flex={1} sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
        {children}
      </Box>
    </Box>
  )
}

type EntityInfoProps =
  | { type: 'gene'; data: MappableConcept; searchTerm: string }
  | { type: 'variant'; data: CategoricalVariant; searchTerm: string }

export const EntityInfo = (props: EntityInfoProps) => {
  switch (props.type) {
    case 'gene':
      return <GeneInfo data={props.data} searchTerm={props.searchTerm} />
    case 'variant':
      return <VariationInfo data={props.data} searchTerm={props.searchTerm} />
  }
}
