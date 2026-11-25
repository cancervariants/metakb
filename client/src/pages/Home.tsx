import * as React from 'react'
import {
  Autocomplete,
  Box,
  Button,
  Chip,
  Link,
  MenuItem,
  Select,
  TextField,
  Typography,
} from '@mui/material'
import RocketLaunchIcon from '@mui/icons-material/RocketLaunch'
import SearchIcon from '@mui/icons-material/Search'
import { useNavigate } from 'react-router-dom'
import { useEffect, useState } from 'react'
import AutoStoriesIcon from '@mui/icons-material/AutoStories'
import ContentContainer from '../components/common/ContentContainer'

type GeneSuggestion = {
  completion: string
  completion_type: 'canonical' | 'alias'
  canonical_name: string
  concept_id: string
  entity_type: 'gene'
}

const searchFieldSize = { width: 384, maxWidth: '100%' }

const suggestionContext = (suggestion: GeneSuggestion) => {
  const { completion_type, canonical_name, concept_id } = suggestion
  switch (completion_type) {
    case 'alias':
      return `Alias for ${canonical_name} · ${concept_id}`
    case 'canonical':
      return concept_id
  }
}

const HomePage = () => {
  const navigate = useNavigate()

  const [searchType, setSearchType] = useState('gene')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedGene, setSelectedGene] = useState<GeneSuggestion | null>(null)
  const [suggestionResult, setSuggestionResult] = useState<{
    query: string
    suggestions: GeneSuggestion[]
  } | null>(null)
  const prefix = searchQuery.trim()
  const geneSuggestions =
    !selectedGene && suggestionResult?.query === prefix ? suggestionResult.suggestions : []

  const [stats, setStats] = useState<{
    num_diseases: number
    num_metakb_assertions: number
    num_genes: number
    num_source_statements: number
    num_drugs: number
    num_variations: number
  } | null>(null)

  const doSearch = (event: React.FormEvent) => {
    event.preventDefault()
    const query = selectedGene?.concept_id ?? searchQuery.trim()
    if (!query) return
    navigate(`/search?${searchType}=${encodeURIComponent(query)}`)
  }

  useEffect(() => {
    if (searchType !== 'gene' || !prefix || selectedGene) return

    const controller = new AbortController()
    const params = new URLSearchParams({ q: prefix, entity_type: 'gene' })
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/search/autocomplete?${params}`, {
          signal: controller.signal,
        })
        if (!response.ok) return
        const { suggestions }: { suggestions: GeneSuggestion[] } = await response.json()
        if (!controller.signal.aborted) setSuggestionResult({ query: prefix, suggestions })
      } catch {
        // Keep free-text search available if autocomplete is unavailable.
      }
    }, 200)

    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [prefix, searchType, selectedGene])

  useEffect(() => {
    const controller = new AbortController()

    const fetchStats = async () => {
      try {
        const res = await fetch(`/api/stats`, {
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
        })
        if (!res.ok) throw new Error('Failed to fetch stats')
        const data = await res.json()
        setStats(data)
      } catch {
        setStats(null)
      }
    }

    fetchStats()
    return () => controller.abort()
  }, [])

  useEffect(() => {
    document.title = 'MetaKB Jr.'
  }, [])

  return (
    <ContentContainer>
      <Box component="main">
        <Box
          id="main-page-container"
          my={5}
          sx={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            backgroundColor: 'white',
            borderRadius: '5px',
          }}
        >
          <Typography
            variant="h5"
            color="primary"
            fontWeight="bold"
            mb={4}
            sx={{
              width: '50%',
              justifyContent: 'center',
              textAlign: 'center',
              mt: '50px',
              mb: '75px',
            }}
          >
            Search harmonized data across multiple genomic knowledgebases.
          </Typography>
          {stats && (
            <Box
              id="stats-container"
              display="flex"
              justifyContent="center"
              alignItems="center"
              flexWrap="wrap"
              gap={6}
              mb={10}
            >
              <Box textAlign="center">
                <Typography variant="h4" color="primary" fontWeight="bold">
                  {stats.num_genes?.toLocaleString()}
                </Typography>
                <Typography variant="body1">Genes</Typography>
              </Box>
              <Box textAlign="center">
                <Typography variant="h4" color="primary" fontWeight="bold">
                  {stats.num_variations?.toLocaleString()}
                </Typography>
                <Typography variant="body1">Variations</Typography>
              </Box>
              <Box textAlign="center">
                <Typography variant="h4" color="primary" fontWeight="bold">
                  {stats.num_diseases?.toLocaleString()}
                </Typography>
                <Typography variant="body1">Tumor Types</Typography>
              </Box>
              <Box textAlign="center">
                <Typography variant="h4" color="primary" fontWeight="bold">
                  {stats.num_metakb_assertions?.toLocaleString()}
                </Typography>
                <Typography variant="body1">Assertions</Typography>
              </Box>
              <Box textAlign="center">
                <Typography variant="h4" color="primary" fontWeight="bold">
                  {stats.num_source_statements?.toLocaleString()}
                </Typography>
                <Typography variant="body1">Evidence Records</Typography>
              </Box>
              <Box textAlign="center">
                <Typography variant="h4" color="primary" fontWeight="bold">
                  {stats.num_drugs?.toLocaleString()}
                </Typography>
                <Typography variant="body1">Drugs</Typography>
              </Box>
            </Box>
          )}

          <Box id="search-container" mb={10}>
            <Box
              component="form"
              onSubmit={doSearch}
              sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}
            >
              <Select
                value={searchType}
                onChange={(e) => {
                  setSearchType(e.target.value)
                  setSuggestionResult(null)
                  setSelectedGene(null)
                }}
                label="Search Type"
              >
                <MenuItem value="gene">Gene</MenuItem>
                <MenuItem value="variation">Variant</MenuItem>
              </Select>
              {searchType === 'gene' ? (
                <Autocomplete
                  freeSolo
                  sx={searchFieldSize}
                  options={geneSuggestions}
                  value={selectedGene}
                  inputValue={searchQuery}
                  getOptionLabel={(option) =>
                    typeof option === 'string' ? option : option.completion
                  }
                  filterOptions={(options) => options}
                  onInputChange={(_, value, reason) => {
                    if (reason === 'input' || reason === 'clear') {
                      if (value.trim() !== prefix) setSuggestionResult(null)
                      setSearchQuery(value)
                      setSelectedGene(null)
                    }
                  }}
                  onChange={(_, option) => {
                    if (option && typeof option !== 'string') {
                      setSelectedGene(option)
                      setSearchQuery(option.completion)
                    }
                  }}
                  renderOption={({ key, ...props }, option) => (
                    <Box component="li" key={key} {...props} sx={{ gap: 1 }}>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography>{option.completion}</Typography>
                        <Typography variant="body2" color="text.secondary">
                          {suggestionContext(option)}
                        </Typography>
                      </Box>
                      <Chip
                        label={option.entity_type.replace(/^./, (letter) => letter.toUpperCase())}
                        size="small"
                        variant="outlined"
                        sx={{ flexShrink: 0 }}
                      />
                    </Box>
                  )}
                  renderInput={(params) => <TextField {...params} label="Gene search" />}
                />
              ) : (
                <TextField
                  label="Variant search"
                  sx={searchFieldSize}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              )}
              <Button type="submit" variant="contained" color="secondary">
                <SearchIcon />
                Search
              </Button>
            </Box>
            <Box id="example-searches" display="flex" mt={1} gap={1}>
              <Typography>Examples: </Typography>
              {searchType === 'gene' && (
                <Box id="gene-example-searches" gap={1} display="flex">
                  <Link href="/search?gene=BRAF" rel="noreferrer">
                    <span>BRAF</span>
                  </Link>
                  <Link href="/search?gene=hgnc:427" rel="noreferrer">
                    <span>hgnc:427</span>
                  </Link>
                  <Link href="/search?gene=ncbigene:5290" rel="noreferrer">
                    <span>ncbigene:5290</span>
                  </Link>
                </Box>
              )}
              {searchType === 'variation' && (
                <Box id="gene-example-searches" gap={1} display="flex">
                  <Link href="/search?variation=BRAF%20V600E" rel="noreferrer">
                    <span>BRAF V600E</span>
                  </Link>
                  <Link href="/search?variation=NP_005219.2:p.Leu858Arg" rel="noreferrer">
                    <span>{'NP_005219.2:p.Leu858Arg'}</span>
                  </Link>
                </Box>
              )}
            </Box>
          </Box>
          <Box id="latest-updates-section" my={8} width="100%" maxWidth={800}>
            <Typography variant="h6" color="primary" mb={2}>
              Latest Updates
            </Typography>
            <Box sx={{ bgcolor: 'grey.100', borderRadius: 1, p: 2 }}>
              <Box display="flex" alignItems="center" mb={1}>
                <RocketLaunchIcon color="secondary" sx={{ mr: 1 }} />
                <Typography variant="body2" color="text.secondary">
                  Version 2.0 is now in early development, bringing a refined knowledge model and
                  higher-quality harmonized data.
                </Typography>
              </Box>

              <Box display="flex" alignItems="center">
                <AutoStoriesIcon color="primary" sx={{ mr: 1 }} />
                <Typography variant="body2" color="text.secondary">
                  More data sources coming soon!
                </Typography>
              </Box>
            </Box>
          </Box>
        </Box>
      </Box>
    </ContentContainer>
  )
}

export default HomePage
