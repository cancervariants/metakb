import { describe, expect, it } from 'vitest'
import type { MappableConcept } from '../models/domain'
import {
  diseaseMatchesTissues,
  getAvailableDiseaseTissues,
  getDiseaseTissueGroups,
  getDiseasePaths,
  getDiseaseTissues,
} from './oncotree'

const disease = (overrides: Partial<MappableConcept>): MappableConcept => ({
  conceptType: 'Disease',
  ...overrides,
})

describe('OncoTree disease resolution', () => {
  it('retains all intermediate labels and codes behind a disease', () => {
    expect(getDiseasePaths(disease({ id: 'metakb.disease:oncotree_LUAD' }))).toEqual([
      [
        { code: 'LUNG', name: 'Lung' },
        { code: 'NSCLC', name: 'Non-Small Cell Lung Cancer' },
        { code: 'LUAD', name: 'Lung Adenocarcinoma' },
      ],
    ])
  })

  it('keeps different paths for a shared term and deduplicates equivalent codings', () => {
    const mapped = disease({
      id: 'metakb.disease:oncotree_LUAD',
      primaryCoding: { code: 'luad', system: 'https://oncotree.mskcc.org/' },
      mappings: [
        { relation: 'broadMatch', coding: { code: 'LUNG', system: 'https://oncotree.mskcc.org/' } },
        { relation: 'exactMatch', coding: { code: 'MEL', system: 'https://oncotree.mskcc.org/' } },
      ],
    })
    expect(getDiseasePaths(mapped).map((path) => path.map((node) => node.code))).toEqual([
      ['LUNG', 'NSCLC', 'LUAD'],
      ['LUNG'],
      ['SKIN', 'MEL'],
    ])
    expect(getDiseaseTissues(mapped).map((group) => group.code)).toEqual(['LUNG', 'SKIN'])
  })

  it('resolves a direct MetaKB OncoTree disease ID to its root tissue', () => {
    expect(getDiseaseTissues(disease({ id: 'metakb.disease:oncotree_HGNEC' }))).toEqual([
      { code: 'BOWEL', name: 'Bowel' },
    ])
  })

  it('resolves a case-insensitive OncoTree mapping regardless of relation', () => {
    expect(
      getDiseaseTissues(
        disease({
          mappings: [
            {
              relation: 'broadMatch',
              coding: {
                id: 'ONCOTREE:PRNET',
                code: 'prnet',
                system: 'https://oncotree.mskcc.org/',
              },
            },
          ],
        }),
      ),
    ).toEqual([{ code: 'BRAIN', name: 'CNS/Brain' }])
  })

  it('deduplicates tissues from primary and mapped OncoTree terms', () => {
    expect(
      getDiseaseTissues(
        disease({
          primaryCoding: {
            code: 'COADREAD',
            system: 'https://oncotree.mskcc.org/',
          },
          mappings: [
            {
              relation: 'exactMatch',
              coding: {
                code: 'HGNEC',
                system: 'https://oncotree.mskcc.org/',
              },
            },
          ],
        }),
      ),
    ).toEqual([{ code: 'BOWEL', name: 'Bowel' }])
  })

  it('omits unknown and non-OncoTree terms', () => {
    expect(
      getDiseaseTissues(
        disease({
          id: 'metakb.disease:ncit_C5105',
          mappings: [
            {
              relation: 'exactMatch',
              coding: { code: 'UNKNOWN', system: 'https://oncotree.mskcc.org/' },
            },
          ],
        }),
      ),
    ).toEqual([])
  })

  it('lists distinct tissues and matches any selected tissue', () => {
    const bowelDisease = disease({ id: 'metakb.disease:oncotree_HGNEC' })
    const brainDisease = disease({
      primaryCoding: { code: 'PRNET', system: 'https://oncotree.mskcc.org/' },
    })

    expect(getAvailableDiseaseTissues([brainDisease, bowelDisease])).toEqual([
      { code: 'BOWEL', name: 'Bowel' },
      { code: 'BRAIN', name: 'CNS/Brain' },
    ])
    expect(diseaseMatchesTissues(bowelDisease, ['BRAIN', 'BOWEL'])).toBe(true)
    expect(diseaseMatchesTissues(bowelDisease, ['BRAIN'])).toBe(false)
  })

  it('groups selectable diseases under their resolved tissues', () => {
    const bowelDisease = disease({
      id: 'metakb.disease:oncotree_HGNEC',
      name: 'High-Grade Neuroendocrine Carcinoma',
    })
    const brainDisease = disease({
      id: 'metakb.disease:oncotree_PRNET',
      name: 'Primary Nervous System Tumor',
    })

    expect(getDiseaseTissueGroups([brainDisease, bowelDisease])).toEqual([
      {
        code: 'BOWEL',
        name: 'Bowel',
        diseases: [bowelDisease],
      },
      {
        code: 'BRAIN',
        name: 'CNS/Brain',
        diseases: [brainDisease],
      },
    ])
  })

  it('places diseases without a resolvable OncoTree term in Uncategorized', () => {
    const unmappedDisease = disease({
      id: 'metakb.disease:ncit_C5105',
      name: 'Colorectal Adenocarcinoma',
    })

    expect(getDiseaseTissueGroups([unmappedDisease])).toEqual([
      {
        code: 'UNCATEGORIZED',
        name: 'Uncategorized',
        diseases: [unmappedDisease],
      },
    ])
  })
})
