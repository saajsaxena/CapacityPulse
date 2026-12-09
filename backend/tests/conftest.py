import os

# Must be set BEFORE the app is imported so the in-memory SQLite engine is used (never touches MySQL).
os.environ["DATABASE_URL"] = "sqlite://"
os.environ["AI_MODE"] = "mock"
os.environ["OPENAI_API_KEY"] = ""

import pytest
from fastapi.testclient import TestClient

from app.database.base import Base
from app.database.connection import SessionLocal, engine
from app.main import app
from app.seed import seed


@pytest.fixture(autouse=True)
def fresh_database():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    yield


@pytest.fixture()
def client():
    return TestClient(app)


@pytest.fixture()
def seeded():
    with SessionLocal() as db:
        seed(db)


def auth_headers(client: TestClient, email: str, password: str = "Demo@12345") -> dict:
    res = client.post("/api/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.text
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


@pytest.fixture()
def manager_headers(client, seeded):
    return auth_headers(client, "manager@example.com")


@pytest.fixture()
def freelancer_headers(client, seeded):
    return auth_headers(client, "aarav.mehta@example.com")
