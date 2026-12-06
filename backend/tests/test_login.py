import pytest


LOGIN = "/api/v1/auth/login"


def test_password_login_uses_the_accounts_role(api):
    client, store, _ = api

    def add_accounts(data):
        for role in ("admin", "nurse"):
            data["users"].append(dict(data["users"][0], id=role, username=role, role=role))

    store.mutate(add_accounts)
    for username, role in (("staff", "caregiver"), ("manager", "supervisor"), ("family", "family"),
                           ("nurse", "nurse"), ("admin", "admin")):
        response = client.post(LOGIN, json={"username": username, "password": "test-password"})
        assert response.status_code == 200
        session = response.json()
        assert (session["user_id"], session["role"]) == (username, role)
        path = "/api/v1/family/me/bindings" if role == "family" else "/api/v1/elders"
        assert client.get(path, headers={"Authorization": "Bearer " + session["access_token"]}).status_code == 200


@pytest.mark.parametrize("username", ["staff", "unknown"])
def test_incorrect_credentials_never_issue_a_session(api, username):
    client, _, _ = api
    response = client.post(LOGIN, json={"username": username, "password": "incorrect"})
    assert response.status_code == 401
    assert response.json()["error_code"] == "invalid_credentials"
    assert "access_token" not in response.json()


def test_role_selection_cannot_issue_a_session(api):
    client, _, _ = api
    payload = {"role": "supervisor"}
    for path, status in (("/api/v1/auth/demo-login", 404), (LOGIN, 422)):
        response = client.post(path, json=payload)
        assert response.status_code == status
        assert "access_token" not in response.json()


def test_disabled_account_cannot_sign_in_with_its_existing_password(api):
    client, store, _ = api

    def disable_staff(data):
        next(user for user in data["users"] if user["username"] == "staff")["active"] = False

    store.mutate(disable_staff)
    response = client.post(LOGIN, json={"username": "staff", "password": "test-password"})
    assert response.status_code == 401
    assert response.json()["error_code"] == "invalid_credentials"
    assert "access_token" not in response.json()
