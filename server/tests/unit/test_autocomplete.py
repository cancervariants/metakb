"""HTTP contract tests for fixture-backed autocomplete."""

from unittest.mock import AsyncMock, Mock

from fastapi import FastAPI
from fastapi.testclient import TestClient

from metakb.restapi.search import api_router


def test_autocomplete() -> None:
    """Match fixture terms and validate the optional filters."""
    app = FastAPI()
    app.include_router(api_router, prefix="/api")
    session = AsyncMock()
    app.state.driver = Mock()
    app.state.driver.session.return_value = session
    path = "/api/search/autocomplete"

    with TestClient(app) as client:
        alias = client.get(path, params={"q": "  b-RAF ", "entity_type": "gene"})
        assert alias.status_code == 200
        assert alias.json() == {
            "suggestions": [
                {
                    "completion": "B-RAF1",
                    "completion_type": "alias",
                    "canonical_name": "BRAF",
                    "concept_id": "hgnc:1097",
                    "entity_type": "gene",
                }
            ]
        }
        assert client.get(path, params={"q": "b-raf"}).json() == alias.json()
        assert [
            row["completion"]
            for row in client.get(path, params={"q": "b"}).json()["suggestions"]
        ] == ["BRAF", "B-RAF1"]
        assert (
            len(client.get(path, params={"q": "b", "limit": 1}).json()["suggestions"])
            == 1
        )
        for query in ("", "   ", "missing", "hgnc", "hgnc:109", "HGNC:1097"):
            assert client.get(path, params={"q": query}).json() == {"suggestions": []}
        for params in (
            {},
            {"q": "b", "entity_type": "variation"},
            {"q": "b", "limit": 0},
            {"q": "b", "limit": 26},
        ):
            assert client.get(path, params=params).status_code == 422

    session.close.assert_awaited()
    session.run.assert_not_called()
