def test_register_login_and_me(client):
    res = client.post("/api/auth/register", json={"email": "New.User@Example.com", "password": "Passw0rd!!", "full_name": "New User", "role": "manager"})
    assert res.status_code == 201
    body = res.json()
    assert body["user"]["email"] == "new.user@example.com"
    assert "password" not in str(body).lower().replace("password_", "")
    assert "password_hash" not in body["user"]

    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {body['access_token']}"})
    assert me.status_code == 200 and me.json()["role"] == "manager"


def test_duplicate_email_rejected(client):
    payload = {"email": "dup@example.com", "password": "Passw0rd!!", "full_name": "Dup User", "role": "freelancer"}
    assert client.post("/api/auth/register", json=payload).status_code == 201
    assert client.post("/api/auth/register", json=payload).status_code == 409


def test_wrong_password_and_validation(client, seeded):
    assert client.post("/api/auth/login", json={"email": "manager@example.com", "password": "nope"}).status_code == 401
    short = client.post("/api/auth/register", json={"email": "a@example.com", "password": "short", "full_name": "Abc", "role": "manager"})
    assert short.status_code == 422 and "detail" in short.json()


def test_freelancer_registration_creates_profile(client):
    res = client.post("/api/auth/register", json={"email": "f@example.com", "password": "Passw0rd!!", "full_name": "Fran Lancer", "role": "freelancer"})
    headers = {"Authorization": f"Bearer {res.json()['access_token']}"}
    assert client.get("/api/freelancer/me/profile", headers=headers).status_code == 200


def test_role_based_access(client, manager_headers, freelancer_headers):
    assert client.get("/api/projects").status_code == 401
    assert client.get("/api/projects", headers=freelancer_headers).status_code == 403
    assert client.get("/api/freelancers", headers=freelancer_headers).status_code == 403
    assert client.get("/api/freelancer/me/profile", headers=manager_headers).status_code == 403
    assert client.post("/api/planner/analyze", json={"text": "I need two Python developers"}, headers=freelancer_headers).status_code == 403
    assert client.get("/api/projects", headers=manager_headers).status_code == 200


def test_invalid_token_rejected(client):
    assert client.get("/api/auth/me", headers={"Authorization": "Bearer not-a-token"}).status_code == 401
