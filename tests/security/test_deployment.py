import pytest
from nx.db import Settings
from pydantic import ValidationError


def test_production_fails_closed_without_tls_or_delivery():
    with pytest.raises(ValidationError):
        Settings(app_env="production", public_origin="http://localhost:3000")
    with pytest.raises(ValidationError):
        Settings(app_env="production", public_origin="https://academy.example.org", smtp_host="")


def test_local_origin_cannot_be_a_remote_domain():
    with pytest.raises(ValidationError):
        Settings(app_env="development", public_origin="https://untrusted.example.org")


def test_no_exec_or_management_routes():
    from nx.main import app

    spec = app.openapi()
    assert "APIKeyCookie" in spec["components"]["securitySchemes"]
    assert all(path.startswith("/api/v1/") for path in spec["paths"])
    assert all(
        s not in "".join(spec["paths"])
        for s in ("terminal", "shell", "hypervisor", "lab-sessions")
    )
