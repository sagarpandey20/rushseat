def test_signup_login_and_me(client):
    details = {"name": "Riya", "email": "Riya@example.com", "password": "test-pass-1"}
    created = client.post("/auth/signup", json=details)
    assert created.status_code == 201
    assert created.json()["role"] == "attendee"
    assert "password" not in created.text

    login = client.post(
        "/auth/login",
        data={"username": "riya@example.com", "password": "test-pass-1"},
    )
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}
    assert client.get("/auth/me", headers=headers).json()["name"] == "Riya"


def test_email_can_only_be_used_once(client):
    details = {"name": "Riya", "email": "riya@example.com", "password": "test-pass-1"}
    client.post("/auth/signup", json=details)
    assert client.post("/auth/signup", json=details).status_code == 409


def test_wrong_password_is_refused(client):
    details = {"name": "Riya", "email": "riya@example.com", "password": "test-pass-1"}
    client.post("/auth/signup", json=details)
    login = client.post(
        "/auth/login", data={"username": "riya@example.com", "password": "wrong"}
    )
    assert login.status_code == 401


def test_only_organisers_can_create_events(client, make_user):
    event = {
        "title": "Show",
        "venue": "Hall",
        "starts_at": "2099-01-01T18:00:00Z",
        "rows": 1,
        "seats_per_row": 1,
    }
    assert client.post("/events", json=event).status_code == 401
    attendee = make_user("riya")
    assert client.post("/events", headers=attendee, json=event).status_code == 403
