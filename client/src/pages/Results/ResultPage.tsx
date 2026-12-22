import * as React from 'react'
import { useEffect, useMemo, useState } from 'react'
import { Alert, Box, CircularProgress, Stack, Tab, Tabs, Typography } from '@mui/material'
import { useSearchParams } from 'react-router-dom'
import ResultTable from '../../components/ResultTable/ResultTable'
import {
  AssertionResult,
  buildCountMap,
  evidenceOrder,
  normalizeResults,
  applyFilters,
  buildEntityFilterOptions,
  TAB_LABELS,
} from '../../utils'
import { VariantDiseaseHeatmap } from '../../components/VariantDiseaseHeatmap/VariantDiseaseHeatmap'
import { StarRatingHistogram } from '../../components/StarRatingHistogram/StarRatingHistogram'
import GeneInfo from '../../components/EntityInfo/GeneInfo'
import VariationInfo from '../../components/EntityInfo/VariationInfo'
import { CategoricalVariant, MappableConcept } from '../../models/domain'
import ContentContainer from '../../components/common/ContentContainer'
import ChecklistFilter from '../../components/SearchFilters/ChecklistFilter'
import DiseaseFilter from '../../components/SearchFilters/DiseaseFilter'
import StarRatingFilter from '../../components/SearchFilters/StarRatingFilter'
import AgeOfOnsetFilter, {
  AgeOfOnsetSelection,
} from '../../components/SearchFilters/AgeOfOnsetFilter'
import ActiveFilters from '../../components/SearchFilters/ActiveFilters'
import { AGE_OF_ONSET_TERMS, getTermAndChildrenIds } from '../../utils/ageOfOnset'
import EvidenceLevelFilter from '../../components/SearchFilters/EvidenceLevelFilter'

type SearchType = 'gene' | 'variation'
const API_BASE = '/api/search/statements'

type EvidenceBuckets = {
  prognostic: AssertionResult[]
  diagnostic: AssertionResult[]
  therapeutic: AssertionResult[]
}

const CHART_MIN_WIDTH = 420

type EntityOption = { id: string; name?: string | null }

const getEntityLabel = (entity: EntityOption): string => entity.name ?? entity.id

type EntityState =
  { type: 'gene'; data: MappableConcept } | { type: 'variation'; data: CategoricalVariant } | null

const ResultPage = () => {
  const [params] = useSearchParams()
  return <SearchResults key={params.toString()} params={params} />
}

const SearchResults = ({ params }: { params: URLSearchParams }) => {
  const [results, setResults] = React.useState<EvidenceBuckets>({
    prognostic: [],
    diagnostic: [],
    therapeutic: [],
  })

  const [activeTab, setActiveTab] = React.useState<'prognostic' | 'diagnostic' | 'therapeutic'>(
    'therapeutic',
  )

  // Figure out which key exists in the URL: gene or variation
  const urlHasGene = params.has('gene')
  const urlHasVariation = params.has('variation')

  const typeFromUrl: SearchType | null = urlHasGene ? 'gene' : urlHasVariation ? 'variation' : null
  const queryFromUrl = typeFromUrl ? (params.get(typeFromUrl) ?? '') : ''

  const [loading, setLoading] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedVariants, setSelectedVariants] = useState<string[]>([])
  const [selectedDiseases, setSelectedDiseases] = useState<string[]>([])
  const [selectedAgesOfOnset, setSelectedAgesOfOnset] = useState<AgeOfOnsetSelection>({
    conceptIds: [],
    includeNotSpecified: false,
  })
  const [selectedTherapies, setSelectedTherapies] = useState<string[]>([])
  const [selectedEvidenceLevels, setSelectedEvidenceLevels] = useState<string[]>([])
  const [selectedStarRatings, setSelectedStarRatings] = useState<string[]>([])
  const [selectedSignificance, setSelectedSignificance] = useState<string[]>([])
  const [selectedSources, setSelectedSources] = useState<string[]>([])

  const selectedFilters = {
    variants: selectedVariants,
    diseases: selectedDiseases,
    agesOfOnset: selectedAgesOfOnset,
    therapies: selectedTherapies,
    evidenceLevels: selectedEvidenceLevels,
    starRatings: selectedStarRatings,
    significance: selectedSignificance,
    sources: selectedSources,
  }

  const filteredByTab: Record<'therapeutic' | 'diagnostic' | 'prognostic', AssertionResult[]> = {
    therapeutic: applyFilters(results.therapeutic, selectedFilters),
    diagnostic: applyFilters(results.diagnostic, selectedFilters),
    prognostic: applyFilters(results.prognostic, selectedFilters),
  }

  const filteredResults = filteredByTab[activeTab]
  // Keep every disease available while counting only rows that pass the other facets.
  const eligibleDiseaseRows = applyFilters(results[activeTab], { ...selectedFilters, diseases: [] })

  const sortedResults = useMemo(() => {
    const variantCounts = buildCountMap(filteredResults, 'variant_name')

    return [...filteredResults].sort((a, b) => {
      // star rating (desc)
      const starA = a.star_rating.starRating
      const starB = b.star_rating.starRating
      if (starA !== starB) {
        return starB - starA
      }

      // variant cluster by total count (desc)
      const countA = variantCounts[a.variant_name] ?? 0
      const countB = variantCounts[b.variant_name] ?? 0
      if (countA !== countB) return countB - countA

      // fallback: variant name alphabetical
      const variantCmp = a.variant_name.localeCompare(b.variant_name)
      if (variantCmp !== 0) return variantCmp

      // evidence level
      const levelA = evidenceOrder[a.evidence_level] ?? 999
      const levelB = evidenceOrder[b.evidence_level] ?? 999
      if (levelA !== levelB) return levelA - levelB

      // number of records per row
      const recordCountA = a.grouped_evidence?.length ?? 0
      const recordCountB = b.grouped_evidence?.length ?? 0
      if (recordCountA !== recordCountB) return recordCountB - recordCountA

      // disease alphabetical
      return a.disease[0].localeCompare(b.disease[0])
    })
  }, [filteredResults])

  const [entityState, setEntityState] = useState<EntityState>(null)

  // Fetch when URL params change (source of truth is the URL)
  useEffect(() => {
    if (!typeFromUrl || !queryFromUrl.trim()) {
      setResults({ prognostic: [], diagnostic: [], therapeutic: [] })
      return
    }
    setLoading(true)

    const controller = new AbortController()
    const run = async () => {
      try {
        setError(null)
        const url = `${API_BASE}?${typeFromUrl}=${encodeURIComponent(queryFromUrl.trim())}`
        const res = await fetch(url, {
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
        })
        if (!res.ok) throw new Error(`Request failed: ${res.status}`)
        const data = await res.json()

        if (typeFromUrl === 'gene') {
          const resolved = data.query.gene.resolved_object
          setEntityState(resolved ? { type: 'gene', data: resolved } : null)
        } else if (typeFromUrl === 'variation') {
          const resolved = data.query.variation.resolved_object
          setEntityState(resolved ? { type: 'variation', data: resolved } : null)
        } else {
          setEntityState(null)
        }
        const prognostic_data = data.prognostic_statements
        const diagnostic_data = data.diagnostic_statements
        const therapeutic_data = data.therapeutic_response_statements

        const norm_prog_data = normalizeResults(prognostic_data)
        const norm_diag_data = normalizeResults(diagnostic_data)
        const norm_ther_data = normalizeResults(therapeutic_data)

        setResults({
          prognostic: norm_prog_data,
          diagnostic: norm_diag_data,
          therapeutic: norm_ther_data,
        })

        // Pick the first non-empty tab in preferred order
        if (norm_ther_data.length > 0) {
          setActiveTab('therapeutic')
        } else if (norm_diag_data.length > 0) {
          setActiveTab('diagnostic')
        } else if (norm_prog_data.length > 0) {
          setActiveTab('prognostic')
        }
      } catch (e: unknown) {
        if (e instanceof Error) {
          if (e.name !== 'AbortError') {
            setError(e.message ?? 'Unknown error')
          }
        } else {
          // fallback if it's not an Error (rare, but possible)
          setError('Unknown error')
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }
    run()

    return () => controller.abort()
    // Only re-run when URL-derived values change:
  }, [typeFromUrl, queryFromUrl])

  useEffect(() => {
    if (queryFromUrl) {
      document.title = `${TAB_LABELS[activeTab]} results for "${queryFromUrl}" | MetaKB Jr.`
    } else {
      document.title = 'MetaKB Jr.'
    }
  }, [activeTab, queryFromUrl])

  const variantOptions = buildEntityFilterOptions(
    results[activeTab].flatMap((result) => (result.variant ? [result.variant] : [])),
  )
  const diseaseOptions = buildEntityFilterOptions(
    results[activeTab].flatMap((result) => result.diseases),
  )
  const ageOfOnsetOptions = Array.from(
    new Set(
      results[activeTab]
        .map((r) => r.ageOfOnset?.conceptId)
        .filter((id): id is string => id != null),
    ),
  )
  const therapyOptions = buildEntityFilterOptions(
    results[activeTab].flatMap((result) => result.therapy.therapies),
  )

  const evidenceLevelOptions = Array.from(
    new Set(results[activeTab].map((r) => r.evidence_level).filter(Boolean)),
  )
  const significanceOptions = Array.from(
    new Set(results[activeTab].map((r) => r.significance).filter(Boolean)),
  )
  const starRatingOptions = Array.from(
    new Set(results[activeTab].map((r) => String(r.star_rating.starRating)).filter(Boolean)),
  ).sort((a, b) => Number(b) - Number(a))

  const sourceOptions = Array.from(
    new Set(results[activeTab].flatMap((r) => r.sources).filter(Boolean)),
  )

  const entityLabels = useMemo(() => {
    const variants = new Map<string, string>()
    const diseases = new Map<string, string>()
    const therapies = new Map<string, string>()
    const addLabel = <T extends EntityOption>(labels: Map<string, string>, entity: T) => {
      if (!labels.has(entity.id)) labels.set(entity.id, getEntityLabel(entity))
    }

    Object.values(results)
      .flat()
      .forEach((result) => {
        if (result.variant?.id) addLabel(variants, result.variant as EntityOption)
        result.diseases.forEach((disease) => {
          if (disease.id) addLabel(diseases, disease as EntityOption)
        })
        result.therapy.therapies.forEach((therapy) => {
          if (therapy.id) addLabel(therapies, therapy as EntityOption)
        })
      })

    return { variants, diseases, therapies }
  }, [results])

  const clearAllFilters = () => {
    setSelectedVariants([])
    setSelectedDiseases([])
    setSelectedAgesOfOnset({ conceptIds: [], includeNotSpecified: false })
    setSelectedTherapies([])
    setSelectedEvidenceLevels([])
    setSelectedStarRatings([])
    setSelectedSignificance([])
    setSelectedSources([])
  }

  const activeFilters = [
    ...selectedVariants.map((v) => ({
      type: 'variant',
      value: v,
      label: entityLabels.variants.get(v) ?? v,
    })),
    ...selectedDiseases.map((id) => ({
      type: 'disease',
      value: id,
      label: entityLabels.diseases.get(id) ?? id,
    })),
    ...selectedAgesOfOnset.conceptIds.map((conceptId) => ({
      type: 'age_of_onset',
      value: conceptId,
      label: AGE_OF_ONSET_TERMS[conceptId]?.name ?? conceptId,
    })),
    ...(selectedAgesOfOnset.includeNotSpecified
      ? [
          {
            type: 'age_of_onset_not_specified',
            value: 'not_specified',
            label: 'Age of onset not specified',
          },
        ]
      : []),
    ...selectedTherapies.map((t) => ({
      type: 'therapy',
      value: t,
      label: entityLabels.therapies.get(t) ?? t,
    })),
    ...selectedEvidenceLevels.map((e) => ({
      type: 'evidence_level',
      value: e,
      label: 'Level ' + e,
    })),
    ...(selectedStarRatings.length
      ? [
          {
            type: 'star_rating',
            value: 'minimum',
            label: Math.min(...selectedStarRatings.map(Number)) + '★ & up',
          },
        ]
      : []),
    ...selectedSignificance.map((s) => ({ type: 'significance', value: s, label: s })),
    ...selectedSources.map((src) => ({ type: 'source', value: src, label: src })),
  ]
  const removeFilter = (filter: { type: string; value: string }) => {
    switch (filter.type) {
      case 'variant':
        setSelectedVariants((prev) => prev.filter((v) => v !== filter.value))
        break

      case 'disease':
        setSelectedDiseases((prev) => prev.filter((id) => id !== filter.value))
        break

      case 'age_of_onset': {
        const affectedIds = getTermAndChildrenIds(filter.value)

        setSelectedAgesOfOnset((prev) => ({
          ...prev,
          conceptIds: prev.conceptIds.filter((id) => !affectedIds.includes(id)),
        }))
        break
      }
      case 'age_of_onset_not_specified':
        setSelectedAgesOfOnset((prev) => ({
          ...prev,
          includeNotSpecified: false,
        }))
        break

      case 'therapy':
        setSelectedTherapies((prev) => prev.filter((t) => t !== filter.value))
        break

      case 'evidence_level':
        setSelectedEvidenceLevels((prev) => prev.filter((e) => e !== filter.value))
        break

      case 'star_rating':
        setSelectedStarRatings([])
        break

      case 'significance':
        setSelectedSignificance((prev) => prev.filter((s) => s !== filter.value))
        break

      case 'source':
        setSelectedSources((prev) => prev.filter((s) => s !== filter.value))
        break
    }
  }

  const hasInitialResults = results[activeTab].length > 0
  const hasFilteredResults = filteredResults.length > 0

  return (
    <ContentContainer sx={{ px: { xs: 1.5, md: 3 } }}>
      <Box id="result-page-container" my={{ xs: 2, md: 4 }}>
        {loading && <CircularProgress />}
        {error && <Alert severity="error">{error}</Alert>}
        {!loading && !error && (
          <Box>
            <Box
              id="results-info-container"
              sx={{ backgroundColor: 'white', p: { xs: 2, md: 4 }, borderRadius: 2 }}
            >
              {entityState?.type === 'gene' && (
                <GeneInfo data={entityState.data} searchTerm={queryFromUrl} />
              )}
              {entityState?.type === 'variation' && (
                <VariationInfo data={entityState.data} searchTerm={queryFromUrl} />
              )}{' '}
            </Box>
            <Box
              id="results-table-container"
              sx={{ backgroundColor: 'white', p: { xs: 2, md: 4 }, borderRadius: 2, marginTop: 2 }}
            >
              <Tabs
                variant="scrollable"
                scrollButtons="auto"
                allowScrollButtonsMobile
                onChange={(_, value) => setActiveTab(value)}
                value={activeTab}
                sx={{
                  mb: 2,
                  '& .MuiTab-root': {
                    textTransform: 'none',
                    minWidth: 0,
                    px: { xs: 1, sm: 2 },
                    fontSize: { xs: 12, sm: 14 },
                  },
                }}
              >
                <Tab
                  label={`Therapeutic Response (${filteredByTab.therapeutic.length})`}
                  value="therapeutic"
                  disabled={!filteredByTab.therapeutic.length}
                />
                <Tab
                  label={`Diagnostic (${filteredByTab.diagnostic.length})`}
                  value="diagnostic"
                  disabled={!filteredByTab.diagnostic.length}
                />
                <Tab
                  label={`Prognostic (${filteredByTab.prognostic.length})`}
                  value="prognostic"
                  disabled={!filteredByTab.prognostic.length}
                />
              </Tabs>
              <Box id="search-type-label">
                <Typography variant="h6" fontWeight="bold" mb={2}>
                  {TAB_LABELS[activeTab]} Search Results ({filteredResults?.length})
                </Typography>
              </Box>
              {hasInitialResults ? (
                <>
                  <Box
                    id="filter-container"
                    component="section"
                    aria-label="Filters"
                    sx={{ mb: 3, pb: 2, borderBottom: '1px solid', borderColor: 'divider' }}
                  >
                    <Stack
                      direction="row"
                      flexWrap="wrap"
                      gap={1}
                      alignItems="center"
                      sx={{
                        display: { xs: 'grid', sm: 'flex' },
                        gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                        '& > button': { height: { xs: '100%', sm: 'auto' } },
                      }}
                    >
                      <DiseaseFilter
                        diseases={diseaseOptions}
                        labels={entityLabels.diseases}
                        eligibleRows={eligibleDiseaseRows}
                        selected={selectedDiseases}
                        onChange={setSelectedDiseases}
                      />
                      <ChecklistFilter
                        title="Variant"
                        options={variantOptions}
                        getOptionId={(option) => option.id}
                        getOptionLabel={getEntityLabel}
                        selected={selectedVariants}
                        setSelected={setSelectedVariants}
                      />
                      {activeTab === 'therapeutic' && (
                        <ChecklistFilter
                          title="Therapy"
                          options={therapyOptions}
                          getOptionId={(option) => option.id}
                          getOptionLabel={getEntityLabel}
                          selected={selectedTherapies}
                          setSelected={setSelectedTherapies}
                        />
                      )}
                      <AgeOfOnsetFilter
                        options={ageOfOnsetOptions}
                        value={selectedAgesOfOnset}
                        onChange={setSelectedAgesOfOnset}
                      />
                      <EvidenceLevelFilter
                        options={evidenceLevelOptions}
                        selected={selectedEvidenceLevels}
                        setSelected={setSelectedEvidenceLevels}
                      />
                      <StarRatingFilter
                        options={starRatingOptions}
                        selected={selectedStarRatings}
                        setSelected={setSelectedStarRatings}
                      />
                      <ChecklistFilter
                        title="Significance"
                        options={significanceOptions}
                        getOptionId={(option) => option}
                        getOptionLabel={(option) => option}
                        selected={selectedSignificance}
                        setSelected={setSelectedSignificance}
                      />
                      <ChecklistFilter
                        title="Source"
                        options={sourceOptions}
                        getOptionId={(option) => option}
                        getOptionLabel={(option) => option}
                        selected={selectedSources}
                        setSelected={setSelectedSources}
                      />
                    </Stack>
                    {activeFilters.length > 0 && (
                      <ActiveFilters
                        filters={activeFilters}
                        onRemove={removeFilter}
                        onClear={clearAllFilters}
                      />
                    )}
                  </Box>
                  <Box id="results" width="100%">
                    {hasFilteredResults ? (
                      <>
                        <Box
                          sx={{
                            display: 'grid',
                            gridTemplateColumns: `repeat(auto-fit, minmax(min(100%, ${CHART_MIN_WIDTH}px), 1fr))`,
                            gap: 2,
                            alignItems: 'start',
                            mb: 2,
                          }}
                        >
                          <Box sx={{ minWidth: 0, overflow: 'hidden' }}>
                            <VariantDiseaseHeatmap
                              data={filteredResults}
                              limitCols={10}
                              limitRows={10}
                            />
                          </Box>
                          <Box sx={{ minWidth: 0 }}>
                            <StarRatingHistogram data={filteredResults} />
                          </Box>
                        </Box>
                        <Box sx={{ overflowX: 'auto' }}>
                          <ResultTable
                            key={JSON.stringify([activeTab, selectedFilters])}
                            results={sortedResults}
                            resultType={activeTab}
                          />
                        </Box>
                      </>
                    ) : (
                      <Alert severity="info">No results match your current filters.</Alert>
                    )}
                  </Box>
                </>
              ) : (
                <Alert severity="info">No results were found for your query.</Alert>
              )}
            </Box>
          </Box>
        )}
      </Box>
    </ContentContainer>
  )
}

export default ResultPage
