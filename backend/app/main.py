from fastapi import FastAPI
from fastapi import HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import csv
import io
import json
import base64
from pypdf import PdfReader
import hashlib
import hmac
import secrets
import sqlite3
import os
from fastapi import Header
from datetime import date

app = FastAPI(
    title="DermAI API",
    version="1.0",
    description="API educativa sin diagnóstico médico.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

DB_PATH = os.getenv("DERMAI_DB", str(os.path.join(os.path.dirname(__file__), "..", "dermai.db")))


def db_connect():
    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row
    return connection


def init_db():
    with db_connect() as connection:
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                email TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS sessions (
                token TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY(user_id) REFERENCES users(id)
            )
            """
        )


init_db()


def hash_password(password: str, salt: str | None = None) -> str:
    if len(password) < 8:
        raise ValueError("La contraseña debe tener al menos 8 caracteres.")
    salt_value = salt or secrets.token_hex(16)
    derived = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt_value.encode("utf-8"), 210_000)
    return f"pbkdf2_sha256${salt_value}${derived.hex()}"


def verify_password(password: str, encoded: str) -> bool:
    try:
        algorithm, salt, expected = encoded.split("$", 2)
        if algorithm != "pbkdf2_sha256":
            return False
        derived = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 210_000)
        return hmac.compare_digest(derived.hex(), expected)
    except (ValueError, TypeError):
        return False


class AuthRequest(BaseModel):
    email: str
    password: str


class Profile(BaseModel):
    skinType: str | None = None
    sensitivity: str | None = None
    reactions: bool = False
    reactionDetail: str = ""
    products: list[str] = []
    sunExposure: str | None = None
    medications: list[str] = []
    pregnancyPossible: bool | None = None
    currentRoutine: str | None = None
    diet: str | None = None
    geneticStatus: str = "no_disponible"
    pharmacogenomicStatus: str = "no_disponible"
    hormonalContext: str | None = None
    personalFormulaConsent: bool = False


class Card(BaseModel):
    id: str
    type: str
    name: str
    score: int
    source: str
    version: str


class EvaluationRequest(BaseModel):
    profile: Profile
    card: Card


class EvaluationResponse(BaseModel):
    allowed: bool
    reason: str
    referral: bool
    confidence: str


class GeneticConsentRequest(BaseModel):
    accepted: bool
    consent_version: str = "genetico-1.0"
    pseudonym: str


class GeneticUploadRequest(BaseModel):
    format: str
    content: str
    pseudonym: str


class VariantRequest(BaseModel):
    variants: list[dict]
    population: str = "no_informada"


class FormulaRequest(BaseModel):
    allergies: list[str] = []
    excluded_ingredients: list[str] = []
    variants: list[dict] = []


class HormoneContextRequest(BaseModel):
    cycle_context: str | None = None
    contraceptive: bool | None = None
    pregnancy_possible: bool | None = None
    symptoms: list[str] = []


class ProfessionalRequest(BaseModel):
    latitude: float | None = None
    longitude: float | None = None


CARDS = [
    {
        "id": "spf-1",
        "type": "protector",
        "name": "Protector solar ligero",
        "score": 92,
        "source": "Guía de fotoprotección revisada",
        "version": "1.0",
    },
    {
        "id": "retinol-1",
        "type": "retinol",
        "name": "Retinol de concentración baja",
        "score": 76,
        "source": "Revisión educativa de activos tópicos",
        "version": "1.0",
    },
]


@app.get("/health")
def health():
    return {"status": "ok", "service": "dermai-api", "diagnosis": False}


@app.post("/auth/register")
def register(request: AuthRequest):
    email = request.email.strip().lower()
    if "@" not in email or "." not in email:
        raise HTTPException(status_code=422, detail="Ingresa un correo válido.")
    try:
        password_hash = hash_password(request.password)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error))

    user_id = secrets.token_urlsafe(16)
    token = secrets.token_urlsafe(32)
    created_at = date.today().isoformat()
    try:
        with db_connect() as connection:
            connection.execute(
                "INSERT INTO users (id, email, password_hash, created_at) VALUES (?, ?, ?, ?)",
                (user_id, email, password_hash, created_at),
            )
            connection.execute(
                "INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)",
                (token, user_id, created_at),
            )
    except sqlite3.IntegrityError:
        raise HTTPException(status_code=409, detail="Este correo ya está registrado.")
    return {"token": token, "email": email, "user_id": user_id}


@app.post("/auth/login")
def login(request: AuthRequest):
    email = request.email.strip().lower()
    with db_connect() as connection:
        user = connection.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
    if not user or not verify_password(request.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Correo o contraseña incorrectos.")
    token = secrets.token_urlsafe(32)
    with db_connect() as connection:
        connection.execute(
            "INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)",
            (token, user["id"], date.today().isoformat()),
        )
    return {"token": token, "email": email, "user_id": user["id"]}


@app.post("/auth/logout")
def logout(authorization: str | None = Header(default=None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Sesión no válida.")
    token = authorization.removeprefix("Bearer ").strip()
    with db_connect() as connection:
        connection.execute("DELETE FROM sessions WHERE token = ?", (token,))
    return {"logged_out": True}


@app.get("/cards")
def cards():
    return {"items": CARDS}


@app.get("/capabilities")
def capabilities():
    return {
        "genetic_testing": "requires_certified_lab",
        "pharmacogenomics": "requires_certified_lab",
        "hormonal_prediction": "not_implemented",
        "personal_formula": "concept_only",
        "medical_diagnosis": False,
        "evidence": {
            "required": True,
            "versioned": True,
            "clinical_review_required": True,
        },
    }


GENETIC_CONSENTS: dict[str, dict] = {}
GENETIC_RESULTS: dict[str, dict] = {}
HORMONE_NOTES: dict[str, list[dict]] = {}


@app.post("/genetic/consent")
def genetic_consent(request: GeneticConsentRequest):
    if not request.accepted:
        return {"status": "consentimiento_pendiente", "accepted": False}
    record = {
        "pseudonym": request.pseudonym,
        "accepted": True,
        "consent_version": request.consent_version,
        "accepted_at": date.today().isoformat(),
        "source": "Ley Federal de Protección de Datos Personales en Posesión de los Particulares",
        "url": "https://www.dof.gob.mx/",
        "version": "texto vigente",
        "fecha_consulta": date.today().isoformat(),
    }
    GENETIC_CONSENTS[request.pseudonym] = record
    return {"status": "consentimiento_pendiente", "record": record}


@app.post("/genetic/upload")
def genetic_upload(request: GeneticUploadRequest):
    text = request.content.strip()
    forbidden = ("nombre", "curp", "fecha_nacimiento", "date_of_birth", "birthdate")

    if request.format.lower() == "csv":
        lowered = text.lower()
        if any(field in lowered for field in forbidden):
            raise HTTPException(
                status_code=422,
                detail="El archivo contiene datos identificables no necesarios. Guarda solo identificadores seudonimizados.",
            )
        reader = csv.DictReader(io.StringIO(text))
        required = {"gen", "alelo_o_genotipo"}
        if not reader.fieldnames or not required.issubset(set(reader.fieldnames)):
            raise HTTPException(status_code=422, detail="CSV inválido. Se requieren gen y alelo_o_genotipo.")
        rows = [{key: value for key, value in row.items() if key in required} for row in reader]
    elif request.format.lower() == "pdf":
        try:
            pdf_bytes = base64.b64decode(text, validate=True)
        except Exception:
            raise HTTPException(status_code=422, detail="PDF inválido.")
        if len(pdf_bytes) > 10 * 1024 * 1024:
            raise HTTPException(status_code=422, detail="El PDF excede el límite de 10 MB.")
        try:
            reader = PdfReader(io.BytesIO(pdf_bytes))
            extracted = "\n".join(page.extract_text() or "" for page in reader.pages)
        except Exception:
            raise HTTPException(status_code=422, detail="No pudimos leer el PDF.")
        lowered = extracted.lower()
        if any(field in lowered for field in forbidden):
            raise HTTPException(
                status_code=422,
                detail="El PDF contiene datos identificables no necesarios. Guarda solo identificadores seudonimizados.",
            )
        rows = []
        for gen in ("HLA-B", "HLA-A", "CYP2C19", "CYP2D6"):
            if gen.lower() in lowered:
                allele = "*desconocido"
                for token in extracted.replace(":", " ").split():
                    if token.startswith("*"):
                        allele = token
                        break
                rows.append({"gen": gen, "alelo_o_genotipo": allele})
        if not rows:
            rows = [{"gen": "pendiente_revision", "alelo_o_genotipo": "sin_extraccion_estructurada"}]
    elif request.format.lower() in {"fhir", "json"}:
        try:
            document = json.loads(text)
        except json.JSONDecodeError:
            raise HTTPException(status_code=422, detail="FHIR de ejemplo inválido.")
        entries = document.get("entry", []) if isinstance(document, dict) else []
        rows = []
        for entry in entries:
            resource = entry.get("resource", {})
            code = resource.get("code", {}).get("text")
            value = resource.get("valueString")
            if code and value:
                rows.append({"gen": code, "alelo_o_genotipo": value})
    else:
        raise HTTPException(status_code=422, detail="Formato no admitido.")

    if not rows:
        raise HTTPException(status_code=422, detail="No se encontraron variantes estructuradas.")

    GENETIC_RESULTS[request.pseudonym] = {
        "pseudonym": request.pseudonym,
        "status": "resultados_cargados",
        "variants": rows,
        "source": "HL7 FHIR R4",
        "url": "https://hl7.org/fhir/R4/",
        "version": "R4",
        "fecha_consulta": date.today().isoformat(),
    }
    return GENETIC_RESULTS[request.pseudonym]


PHARMACOGEN_RULES = [
    {
        "gen": "HLA-B",
        "alelo_o_genotipo": "*58:01",
        "farmaco": "alopurinol",
        "recomendacion_resumida": "Aparece en una guía de riesgo para reacciones cutáneas graves.",
        "nivel_evidencia": "pendiente_verificacion",
        "fuente": "Tsukagoshi et al., 2021",
        "url": "https://doi.org/10.3389/fmed.2021.644154",
        "version": "2021",
        "fecha_consulta": date.today().isoformat(),
        "poblacion_referencia": "Asia/África",
        "es_ejemplo": True,
    },
    {
        "gen": "HLA-B",
        "alelo_o_genotipo": "*15:02",
        "farmaco": "carbamazepina",
        "recomendacion_resumida": "Aparece en una guía de riesgo para reacciones cutáneas graves.",
        "nivel_evidencia": "pendiente_verificacion",
        "fuente": "Tsukagoshi et al., 2021",
        "url": "https://doi.org/10.3389/fmed.2021.644154",
        "version": "2021",
        "fecha_consulta": date.today().isoformat(),
        "poblacion_referencia": "Asia",
        "es_ejemplo": True,
    },
]


@app.get("/pharmacogen/rules")
def pharmacogen_rules():
    return {"items": PHARMACOGEN_RULES}


@app.post("/pharmacogen/interpret")
def interpret_pharmacogen(request: VariantRequest):
    matches = []
    for variant in request.variants:
        gen = str(variant.get("gen", "")).upper()
        allele = str(variant.get("alelo_o_genotipo", "")).upper()
        for rule in PHARMACOGEN_RULES:
            if gen == rule["gen"] and allele in rule["alelo_o_genotipo"].upper():
                item = dict(rule)
                if request.population != "no_informada" and request.population.lower() not in item["poblacion_referencia"].lower():
                    item["aviso_poblacion"] = "La población de referencia no coincide con la población informada."
                matches.append(item)
    if not matches:
        return {
            "matches": [],
            "message": "Sin regla validada",
            "educational": "Tu perfil genético no coincide con una regla validada disponible. Consulta a tu médico antes de cambiar cualquier tratamiento.",
            "es_ejemplo": True,
        }
    return {
        "matches": matches,
        "educational": "Tu perfil genético aparece en una guía de riesgo. Consulta a tu médico antes de cambiar cualquier tratamiento.",
        "disclaimer": "Esto es orientación educativa, no reemplaza a un dermatólogo.",
        "es_ejemplo": True,
    }


INGREDIENT_CATALOG = [
    {"nombre": "Niacinamida", "tipo": "activo", "es_ejemplo": True, "fuente": "Cofepris", "url": "https://www.gob.mx/cofepris", "version": "vigente", "fecha_consulta": date.today().isoformat()},
    {"nombre": "Glicerina", "tipo": "humectante", "es_ejemplo": True, "fuente": "Cofepris", "url": "https://www.gob.mx/cofepris", "version": "vigente", "fecha_consulta": date.today().isoformat()},
    {"nombre": "Fragancia", "tipo": "aroma", "es_ejemplo": True, "fuente": "Cofepris", "url": "https://www.gob.mx/cofepris", "version": "vigente", "fecha_consulta": date.today().isoformat()},
]


@app.post("/formula/filter")
def formula_filter(request: FormulaRequest):
    exclusions = set(value.lower() for value in request.allergies + request.excluded_ingredients)
    allowed = []
    excluded = []
    for ingredient in INGREDIENT_CATALOG:
        if ingredient["nombre"].lower() in exclusions:
            excluded.append({"ingredient": ingredient, "motivo": "Alergia o restricción declarada", "fuente": "Declaración del usuario"})
        else:
            allowed.append(ingredient)
    return {
        "allowed": allowed,
        "excluded": excluded,
        "message": "Esta lista es orientativa. No es un producto personalizado ni una prescripción.",
        "disclaimer": "Esto es orientación educativa, no reemplaza a un dermatólogo.",
    }


@app.post("/hormones/context")
def hormone_context(request: HormoneContextRequest, pseudonym: str = "anonimo"):
    if request.symptoms:
        referral = True
    else:
        referral = False
    note = {
        "date": date.today().isoformat(),
        "cycle_context": request.cycle_context,
        "contraceptive": request.contraceptive,
        "pregnancy_possible": request.pregnancy_possible,
        "symptoms": request.symptoms,
        "informative": "El contexto registrado puede cambiar percepciones de la piel.",
        "source": "Organización Mundial de la Salud (OMS)",
        "url": "https://www.who.int/",
        "version": "pendiente revisión exacta",
        "fecha_consulta": date.today().isoformat(),
        "es_ejemplo": True,
    }
    HORMONE_NOTES.setdefault(pseudonym, []).append(note)
    return {"note": note, "referral": referral}


PEPTIDE_GLOSSARY = [
    {
        "termino": "péptido",
        "definicion": "Cadena corta de aminoácidos utilizada en contextos de investigación.",
        "fuente": "Pendiente revisión por pares",
        "url": None,
        "estado_de_validacion": "no_validado",
        "es_ejemplo": True,
    },
    {
        "termino": "probiótico tópico",
        "definicion": "Organismo vivo o derivado usado en investigación cutánea; no implica beneficio probado.",
        "fuente": "Pendiente revisión por pares",
        "url": None,
        "estado_de_validacion": "no_validado",
        "es_ejemplo": True,
    },
]


@app.get("/peptides")
def peptides():
    return {"items": PEPTIDE_GLOSSARY}


@app.post("/professionals/directory")
def professionals_directory(request: ProfessionalRequest):
    approximate_zone = None
    if request.latitude is not None and request.longitude is not None:
        approximate_zone = {
            "lat": round(request.latitude, 1),
            "lon": round(request.longitude, 1),
        }
    return {
        "professionals": [],
        "approximate_zone": approximate_zone,
        "message": "El directorio de profesionales se está verificando",
        "source_verification": "Secretaría de Educación Pública de México",
        "url": "https://www.gob.mx/sep",
    }


@app.get("/comparison")
def product_comparison():
    return {
        "items": [
            {
                "criterion": "evidencia_clinica",
                "pharmaceutical": {"value": "Depende del producto y autorización regulatoria", "source": "Cofepris", "url": "https://www.gob.mx/cofepris", "version": "vigente", "es_ejemplo": True},
                "natural": {"value": "Sin información validada", "source": None, "url": None, "version": None, "es_ejemplo": True},
            },
            {
                "criterion": "regulacion",
                "pharmaceutical": {"value": "Registro verificable según categoría", "source": "Cofepris", "url": "https://www.gob.mx/cofepris", "version": "vigente", "es_ejemplo": True},
                "natural": {"value": "Depende de la categoría del producto", "source": "Cofepris", "url": "https://www.gob.mx/cofepris", "version": "vigente", "es_ejemplo": True},
            },
            {
                "criterion": "contraindicaciones_conocidas",
                "pharmaceutical": {"value": "Ver etiqueta y consulta profesional", "source": "Cofepris", "url": "https://www.gob.mx/cofepris", "version": "vigente", "es_ejemplo": True},
                "natural": {"value": "Sin información validada", "source": None, "url": None, "version": None, "es_ejemplo": True},
            },
            {
                "criterion": "interacciones_con_medicamentos",
                "pharmaceutical": {"value": "Ver prospecto", "source": "Cofepris", "url": "https://www.gob.mx/cofepris", "version": "vigente", "es_ejemplo": True},
                "natural": {"value": "Sin información validada", "source": None, "url": None, "version": None, "es_ejemplo": True},
            },
            {
                "criterion": "costo_aproximado",
                "pharmaceutical": {"value": "Rango variable", "source": "Sin fuente aprobada", "url": None, "version": None, "es_ejemplo": True},
                "natural": {"value": "Rango variable", "source": "Sin fuente aprobada", "url": None, "version": None, "es_ejemplo": True},
            },
            {
                "criterion": "cuándo_consultar",
                "pharmaceutical": {"value": "Ante reacción, embarazo o medicamento", "source": "Derivación clínica del prototipo", "url": None, "version": "1.0", "es_ejemplo": True},
                "natural": {"value": "Antes de combinarlo con medicamentos", "source": "Derivación clínica del prototipo", "url": None, "version": "1.0", "es_ejemplo": True},
            },
        ],
        "warning": "Un producto natural no es automáticamente más seguro. Consulta antes de combinarlo con medicamentos",
        "es_ejemplo": True,
    }


@app.post("/evaluate", response_model=EvaluationResponse)
def evaluate(request: EvaluationRequest):
    profile = request.profile
    card = request.card
    detail = f"{profile.reactionDetail} {' '.join(profile.products)}".lower()
    medication_detail = " ".join(profile.medications).lower()

    pregnancy_or_medication = any(
        term in detail
        for term in ("embarazo", "embarazada", "medicamento recetado", "isotretinoina")
    ) or bool(profile.pregnancyPossible) or "medicamento recetado" in medication_detail
    if pregnancy_or_medication and card.type == "retinol":
        return EvaluationResponse(
            allowed=False,
            reason="Esta opción requiere revisión profesional por tu contexto declarado.",
            referral=True,
            confidence="baja",
        )

    if profile.reactions and card.type == "retinol":
        return EvaluationResponse(
            allowed=False,
            reason="Reportaste reacciones previas. La recomendación se bloquea.",
            referral=True,
            confidence="baja",
        )

    if profile.sensitivity == "alta" and card.type == "retinol":
        return EvaluationResponse(
            allowed=True,
            reason="Existe compatibilidad limitada. Prioriza tolerancia y aplicación gradual.",
            referral=False,
            confidence="media",
        )

    return EvaluationResponse(
        allowed=True,
        reason="No encontramos una contraindicación declarada.",
        referral=False,
        confidence="alta" if profile.skinType else "media",
    )
