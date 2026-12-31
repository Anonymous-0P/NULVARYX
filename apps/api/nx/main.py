from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy import text

from . import (
    activity,
    admin,
    auth,
    contact,
    education,
    machines,
    notifications,
    planner,
    skills,
    workspace,
)
from .db import settings
from .security import DB

prefix = "/api/v1"
app = FastAPI(
    title="NULVARYX Academy",
    version="1.0.0",
    docs_url=None,
    redoc_url=None,
    openapi_url=prefix + "/openapi.json",
    description="Session cookie issued by registration or login. Writes require the configured Origin and X-Nulvaryx: 1. Administrative routes require a verified platform administrator.",
    responses={
        401: {"description": "Sign-in required"},
        403: {"description": "Access denied"},
        404: {"description": "Resource unavailable"},
        409: {"description": "Conflicting change"},
        429: {"description": "Too many requests"},
    },
)


@app.middleware("http")
async def boundary(request: Request, call_next):
    if request.method not in {"GET", "HEAD", "OPTIONS"}:
        if (
            request.headers.get("origin") != settings().public_origin
            or request.headers.get("x-nulvaryx") != "1"
        ):
            return JSONResponse({"detail": "Untrusted request origin."}, status_code=403)
        if request.headers.get("content-type", "").split(";")[0] != "application/json":
            return JSONResponse({"detail": "Expected JSON."}, status_code=415)
        size = request.headers.get("content-length")
        if not size or not size.isdecimal() or len(size) > 6 or int(size) > 65536:
            return JSONResponse(
                {"detail": "Request body too large or missing length."}, status_code=413
            )
    response = await call_next(request)
    response.headers["Cache-Control"] = "private, no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'"
    return response


@app.exception_handler(RequestValidationError)
async def invalid(request: Request, error: RequestValidationError):
    # Never reflect raw input, especially credentials.
    return JSONResponse({"detail": "Check the submitted fields and try again."}, status_code=422)


@app.get(prefix + "/health")
def readiness(db: DB) -> dict[str, str]:
    db.execute(text("SELECT 1 FROM users LIMIT 1"))
    return {"status": "ok"}


for routes in [
    auth.router,
    education.router,
    admin.router,
    contact.router,
    machines.router,
    planner.router,
    activity.router,
    skills.router,
    notifications.router,
    workspace.router,
]:
    app.include_router(routes, prefix=prefix)
