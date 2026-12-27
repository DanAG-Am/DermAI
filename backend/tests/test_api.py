from fastapi.testclient import TestClient

from app.main import app
import uuid


client = TestClient(app)


def test_health():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["diagnosis"] is False


def test_capabilities_do_not_claim_diagnosis():
    response = client.get("/capabilities")
    assert response.status_code == 200
    data = response.json()
    assert data["medical_diagnosis"] is False
    assert data["personal_formula"] == "concept_only"


def test_reaction_blocks_retinol():
    response = client.post(
        "/evaluate",
        json={
            "profile": {
                "skinType": "sensible",
                "sensitivity": "alta",
                "reactions": True,
                "reactionDetail": "picazón",
                "products": [],
                "sunExposure": "media",
            },
            "card": {
                "id": "retinol-1",
                "type": "retinol",
                "name": "Retinol",
                "score": 76,
                "source": "Revisión educativa",
                "version": "1.0",
            },
        },
    )
    assert response.status_code == 200
    assert response.json()["allowed"] is False
    assert response.json()["referral"] is True


def test_sunscreen_is_allowed():
    response = client.post(
        "/evaluate",
        json={
            "profile": {
                "skinType": "mixta",
                "sensitivity": "media",
                "reactions": False,
                "reactionDetail": "",
                "products": [],
                "sunExposure": "media",
            },
            "card": {
                "id": "spf-1",
                "type": "protector",
                "name": "Protector solar",
                "score": 92,
                "source": "Guía revisada",
                "version": "1.0",
            },
        },
    )
    assert response.status_code == 200
    assert response.json()["allowed"] is True


def test_genetic_upload_rejects_identifiable_fields():
    response = client.post(
        "/genetic/upload",
        json={
            "format": "csv",
            "content": "nombre,gen,alelo_o_genotipo\nAna,HLA-B,*58:01",
            "pseudonym": "DERM-TEST-1",
        },
    )
    assert response.status_code == 422


def test_genetic_upload_accepts_structured_csv():
    response = client.post(
        "/genetic/upload",
        json={
            "format": "csv",
            "content": "gen,alelo_o_genotipo\nHLA-B,*58:01",
            "pseudonym": "DERM-TEST-2",
        },
    )
    assert response.status_code == 200
    assert response.json()["status"] == "resultados_cargados"
    assert response.json()["source"]


def test_genetic_upload_rejects_invalid_pdf():
    response = client.post(
        "/genetic/upload",
        json={
            "format": "pdf",
            "content": "aGVsbG8=",
            "pseudonym": "DERM-TEST-PDF",
        },
    )
    assert response.status_code == 422


def test_test_csv_upload_then_interpretation():
    content = "pseudonimo,gen,alelo_o_genotipo\nDERM-TEST-001,HLA-B,*58:01\n"
    upload = client.post(
        "/genetic/upload",
        json={
            "format": "csv",
            "content": content,
            "pseudonym": "DERM-TEST-001",
        },
    )
    assert upload.status_code == 200

    interpretation = client.post(
        "/pharmacogen/interpret",
        json={
            "variants": upload.json()["variants"],
            "population": "no_informada",
        },
    )
    assert interpretation.status_code == 200
    assert interpretation.json()["matches"][0]["farmaco"] == "alopurinol"


def test_pharmacogen_match_includes_source():
    response = client.post(
        "/pharmacogen/interpret",
        json={
            "variants": [{"gen": "HLA-B", "alelo_o_genotipo": "*58:01"}],
            "population": "Asia",
        },
    )
    assert response.status_code == 200
    match = response.json()["matches"][0]
    assert match["url"]
    assert match["fuente"]
    assert match["es_ejemplo"] is True


def test_pharmacogen_no_match_has_educational_message():
    response = client.post(
        "/pharmacogen/interpret",
        json={"variants": [{"gen": "HLA-A", "alelo_o_genotipo": "*01:01"}]},
    )
    assert response.status_code == 200
    assert response.json()["matches"] == []
    assert "Sin regla validada" in response.json()["message"]


def test_formula_filter_uses_catalog_sources():
    response = client.post(
        "/formula/filter",
        json={"allergies": ["fragancia"], "excluded_ingredients": [], "variants": []},
    )
    assert response.status_code == 200
    assert any(item["ingredient"]["nombre"] == "Fragancia" for item in response.json()["excluded"])


def test_hormone_context_is_informative_only():
    response = client.post(
        "/hormones/context?pseudonym=TEST",
        json={"cycle_context": "variaciones", "symptoms": []},
    )
    assert response.status_code == 200
    assert response.json()["referral"] is False
    assert response.json()["note"]["url"]


def test_peptide_entries_are_not_recommended():
    response = client.get("/peptides")
    assert response.status_code == 200
    assert all(item["estado_de_validacion"] == "no_validado" for item in response.json()["items"])


def test_directory_is_empty():
    response = client.post(
        "/professionals/directory",
        json={"latitude": 19.43, "longitude": -99.13},
    )
    assert response.status_code == 200
    assert response.json()["professionals"] == []


def test_comparison_has_warning_and_example_label():
    response = client.get("/comparison")
    assert response.status_code == 200
    data = response.json()
    assert data["es_ejemplo"] is True
    assert "natural no es automáticamente más seguro" in data["warning"]


def test_register_login_and_logout():
    email = f"dermai-{uuid.uuid4().hex}@example.com"
    register = client.post(
        "/auth/register",
        json={"email": email, "password": "test-password-123"},
    )
    assert register.status_code == 200
    token = register.json()["token"]

    login = client.post(
        "/auth/login",
        json={"email": email, "password": "test-password-123"},
    )
    assert login.status_code == 200
    assert login.json()["token"]

    logout = client.post(
        "/auth/logout",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert logout.status_code == 200
    assert logout.json()["logged_out"] is True


def test_login_rejects_wrong_password():
    response = client.post(
        "/auth/login",
        json={"email": "dermai-missing@example.com", "password": "incorrect-password"},
    )
    assert response.status_code == 401
