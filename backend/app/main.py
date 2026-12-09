import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError, SQLAlchemyError

from app.core.config import settings
from app.routes import analytics, auth, freelancer, freelancers, interviews, notifications, planner, projects

logger = logging.getLogger("capacitypulse")

app = FastAPI(title=settings.APP_NAME, version="1.0.0",
              description="AI-powered freelance team formation and resource optimisation platform (MVP).")

app.add_middleware(CORSMiddleware, allow_origins=settings.cors_origin_list, allow_credentials=True,
                   allow_methods=["*"], allow_headers=["*"])

for module in (auth, freelancer, freelancers, planner, projects, interviews, notifications, analytics):
    app.include_router(module.router, prefix="/api")


@app.get("/api/health", tags=["System"])
def health():
    from app.services.ai_service import get_ai_service
    return {"status": "ok", "ai_provider": get_ai_service().provider.name}


# ---- centralised exception handling: every error has a readable `detail` string ----
@app.exception_handler(RequestValidationError)
async def validation_handler(_: Request, exc: RequestValidationError):
    errors = [{"field": ".".join(str(p) for p in e["loc"] if p not in ("body", "query", "path")), "message": e["msg"]} for e in exc.errors()]
    summary = "; ".join(f"{e['field']}: {e['message']}" if e["field"] else e["message"] for e in errors)
    return JSONResponse(status_code=422, content={"detail": summary or "Invalid request", "errors": errors})


@app.exception_handler(IntegrityError)
async def integrity_handler(_: Request, exc: IntegrityError):
    logger.warning("Integrity error: %s", exc)
    return JSONResponse(status_code=409, content={"detail": "That change conflicts with existing data."})


@app.exception_handler(SQLAlchemyError)
async def database_handler(_: Request, exc: SQLAlchemyError):
    logger.exception("Database error")
    return JSONResponse(status_code=503, content={"detail": "The database is unavailable or returned an error. Check the server logs."})


@app.exception_handler(Exception)
async def unhandled_handler(_: Request, exc: Exception):
    logger.exception("Unhandled error")
    return JSONResponse(status_code=500, content={"detail": "Something went wrong on the server."})
