"""Test gene enrichment from source evidence in search results."""

import json
from pathlib import Path

import pytest
from ga4gh.core.models import (
    Coding,
    ConceptMapping,
    Extension,
    MappableConcept,
    Relation,
)
from ga4gh.va_spec.base import Statement

from metakb.services.fetch_entities import (
    _update_gene_from_civic_gid,
    extract_gene_from_assertions,
)

pytestmark = pytest.mark.ci_ok

_CIVIC_ASSERTION_ID = "metakb.assertion:UYyEPTPQPtrMEQjTbat9Ka396w5YKrCi_civic"
_MOA_ASSERTION_ID = "metakb.assertion:UYyEPTPQPtrMEQjTbat9Ka396w5YKrCi_moa"
_MAPPING = ConceptMapping(
    relation=Relation.EXACT_MATCH,
    coding=Coding(id="example:1", system="https://example.org/", code="1"),
)
_ALIAS = Extension(name="aliases", value=["sample"])


def _load_assertion(test_data_dir: Path, assertion_id: str) -> Statement:
    with (test_data_dir / "repository" / "assertions.json").open() as f:
        data = json.load(f)
    return Statement(**data[assertion_id])


def test_extract_gene_from_assertions(test_data_dir: Path):
    assertion = _load_assertion(test_data_dir, _CIVIC_ASSERTION_ID)
    gene = assertion.proposition.geneContextQualifier
    gene.mappings = None
    gene.extensions = None
    source = (
        assertion.hasEvidenceLines[0]
        .hasEvidenceItems[0]
        .proposition.geneContextQualifier
    )
    description = next(e.value for e in source.extensions if e.name == "description")
    expected_code = source.id.split(":")[1]

    result = extract_gene_from_assertions([assertion])

    assert result.mappings == [
        ConceptMapping(
            relation=Relation.EXACT_MATCH,
            coding=Coding(
                id=source.id,
                system="https://civicdb.org/features/",
                code=expected_code,
            ),
        )
    ]
    assert result.extensions == [
        Extension(
            name="gene_description",
            value={"source": source.id, "description": description},
        )
    ]


def test_extract_gene_without_civic_evidence(test_data_dir: Path):
    assertion = _load_assertion(test_data_dir, _MOA_ASSERTION_ID)
    expected = assertion.proposition.geneContextQualifier.model_copy(deep=True)

    assert extract_gene_from_assertions([assertion]) == expected


def test_extract_gene_with_multiple_civic_sources(test_data_dir: Path):
    assertion = _load_assertion(test_data_dir, _CIVIC_ASSERTION_ID)
    assertion.proposition.geneContextQualifier.extensions = [_ALIAS]
    items = assertion.hasEvidenceLines[0].hasEvidenceItems
    first_source = items[0].proposition.geneContextQualifier
    first_desc = next(
        e.value for e in first_source.extensions if e.name == "description"
    )
    second = items[0].model_copy(deep=True)
    second.id = f"{items[0].id}_second"
    second.proposition.geneContextQualifier = MappableConcept(
        id="civic.gid:20",
        name="BRAF",
        conceptType="Gene",
        extensions=[Extension(name="description", value="other")],
    )
    items.append(second)

    result = extract_gene_from_assertions([assertion])

    assert [m.coding.id for m in result.mappings] == [first_source.id, "civic.gid:20"]
    assert result.extensions == [
        _ALIAS,
        Extension(
            name="gene_description",
            value={"source": first_source.id, "description": first_desc},
        ),
    ]


@pytest.mark.parametrize(
    ("mappings", "extensions"),
    [([], []), ([_MAPPING], None), ([_MAPPING], [_ALIAS])],
)
def test_append_to_existing_mappings_and_extensions(mappings, extensions):
    gene = MappableConcept(
        name="sample", conceptType="Gene", mappings=mappings, extensions=extensions
    )
    source = MappableConcept(
        id="civic.gid:19",
        name="sample",
        conceptType="Gene",
        extensions=[_ALIAS, Extension(name="description", value="text")],
    )

    assert _update_gene_from_civic_gid(gene, source) is gene

    assert gene.mappings[:-1] == mappings
    assert gene.mappings[-1].coding.id == source.id
    expected = Extension(
        name="gene_description", value={"source": source.id, "description": "text"}
    )
    assert gene.extensions == [*(extensions or []), expected]


def test_selects_first_valid_string_description():
    gene = MappableConcept(
        name="sample", conceptType="Gene", mappings=[], extensions=[]
    )
    source = MappableConcept(
        id="civic.gid:19",
        name="sample",
        conceptType="Gene",
        extensions=[
            Extension(name="description", value=""),
            Extension(name="description", value={"nested": "ignored"}),
            Extension(name="description", value="first text"),
            Extension(name="description", value="second text"),
        ],
    )

    _update_gene_from_civic_gid(gene, source)

    assert gene.extensions == [
        Extension(
            name="gene_description",
            value={"source": source.id, "description": "first text"},
        )
    ]


@pytest.mark.parametrize(
    "extensions",
    [
        None,
        [_ALIAS],
        [Extension(name="description", value="")],
        [Extension(name="description", value={"nested": "ignored"})],
    ],
)
def test_mapping_without_valid_description(extensions):
    gene = MappableConcept(name="sample", conceptType="Gene", mappings=[])
    source = MappableConcept(
        id="civic.gid:19", name="sample", conceptType="Gene", extensions=extensions
    )

    _update_gene_from_civic_gid(gene, source)

    assert [m.coding.id for m in gene.mappings] == [source.id]
    assert not any(e.name == "gene_description" for e in (gene.extensions or []))
