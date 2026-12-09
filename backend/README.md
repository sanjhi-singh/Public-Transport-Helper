# Public Transport Helper — FastAPI + SQLite Backend (PRD v1.1)

Modular Python REST API (`sqlite:///./transit_helper.db`) built with FastAPI, SQLAlchemy ORM, Pydantic v2, `passlib[bcrypt]`, and `PyJWT`.

## Project Structure

- `main.py` — FastAPI app, CORS middleware, lifespan auto-seeding, and REST endpoints
- `database.py` — SQLite connection (`sqlite:///./transit_helper.db`) and `SessionLocal`
- `models.py` — Exact 9 relational tables (`users`, `stops`, `routes`, `route_stops`, `departures`, `favourites`, `lost_and_found`, `feedback`, `emergency_contacts`)
- `schemas.py` — Pydantic v2 request/response schemas
- `auth.py` — `passlib[bcrypt]` password hashing and PyJWT Bearer authentication
- `seed.py` — Auto-populates 8 Indian university & city stops, 4 routes, weekday/weekend departures, Lost & Found items, feedback, and emergency helplines (`112`, `108`, `1091`, Campus Security)
- `auth-connector.js` — Sample frontend JS connector sending `Authorization: Bearer <token>` headers

## Run Locally & Test via `/docs`

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload
```

Open interactive API documentation and test endpoints directly in your browser:

- **Swagger UI**: `http://127.0.0.1:8000/docs`
- **ReDoc**: `http://127.0.0.1:8000/redoc`

## Environment Variables

- `JWT_SECRET_KEY` — Optional HMAC signing secret for JWT tokens (uses a secure ephemeral in-memory key in local dev when unset)
- `ALLOWED_ORIGINS` — Optional comma-separated list of additional frontend origins for CORS
