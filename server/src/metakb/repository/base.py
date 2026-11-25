"""Declare base repository interface + associated helper functions."""

import abc

from ga4gh.va_spec.base import Statement
from pydantic import BaseModel

from metakb.schemas.api import AutocompleteEntityType, EntitySuggestion


class RepositoryStats(BaseModel):
    """Define structure for reporting entity counts from the DB"""

    num_genes: int
    num_drugs: int
    num_diseases: int
    num_variations: int
    num_source_statements: int
    num_documents: int
    num_metakb_assertions: int


class AbstractRepository(abc.ABC):
    """Abstract definition of a repository class.

    Used to access and store core MetaKB data.
    """

    @abc.abstractmethod
    async def initialize(self) -> None:
        """Set up DB schema"""

    @abc.abstractmethod
    async def get_statement(self, statement_id: str) -> Statement | None:
        """Retrieve a statement

        :param statement_id: ID of the statement minted by the source
        :return: complete statement if available
        """

    @abc.abstractmethod
    async def autocomplete(
        self, q: str, entity_type: AutocompleteEntityType | None = None, limit: int = 10
    ) -> list[EntitySuggestion]:
        """Return ranked canonical names and aliases matching the given prefix."""

    @abc.abstractmethod
    async def search_statements(
        self,
        variation_ids: list[str] | None = None,
        gene_ids: list[str] | None = None,
        therapy_ids: list[str] | None = None,
        disease_ids: list[str] | None = None,
        statement_ids: list[str] | None = None,
        start: int = 0,
        limit: int | None = None,
    ) -> list[Statement]:
        """Perform entity-based search over all statements.

        Return all statements matching any item within a given list of entity IDs.

        IE: Given a list for [DrugA, DrugB] and [GeneA, GeneB], return all statements
        that involve both one of the two given drugs AND one of the two given genes.

        Probable future changes
        * Combo-therapy specific search
        * Specific logic for searching diseases/conditionsets
        * Search on source values rather than normalized values
        * Searching non-allele catvars (e.g. feature context catvars)

        :param variation_ids: list of normalized variation IDs
        :param gene_ids: list of normalized gene IDs
        :param therapy_ids: list of normalized therapy IDs
        :param disease_ids: list of normalized disease IDs
        :param statement_ids: list of source statement IDs
        :param start: pagination start point
        :param limit: page size
        :return: list of statements matching provided criteria
        """

    @abc.abstractmethod
    async def get_stats(self) -> RepositoryStats:
        """Fetch counts for entities

        :return: structured stats data class
        """

    @abc.abstractmethod
    async def load_assertion(self, assertion: Statement) -> None:
        """Add or update a complete assertion object to the DB

        :param assertion: metakb assertion
        """

    @abc.abstractmethod
    async def teardown_db(self) -> None:
        """Reset repository storage."""

    @abc.abstractmethod
    async def get_all_assertion_ids(self) -> list[str]:
        """Return all assertion IDs"""
