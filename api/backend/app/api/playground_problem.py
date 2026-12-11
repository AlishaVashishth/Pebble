"""API route for POST /api/playground/problem endpoint."""

import logging
from fastapi import APIRouter, Depends, Request

from backend.app.core.dependencies import get_current_user
from backend.app.core.rate_limit import limiter
from backend.app.models.user import User
from backend.app.services.playground_problem_service import (
    PlaygroundProblemService,
    ProblemTraceRequest,
    ProblemTraceResponse,
)

logger = logging.getLogger(__name__)

router = APIRouter(tags=["Playground Problem"])


@router.post("/api/playground/problem", response_model=ProblemTraceResponse)
@router.post("/playground/problem", response_model=ProblemTraceResponse, include_in_schema=False)
@limiter.limit("15/minute")
def generate_problem_trace(
    request: Request,
    payload: ProblemTraceRequest,
    current_user: User = Depends(get_current_user),
) -> ProblemTraceResponse:
    """Generate a validated, optimal-approach Trace JSON for Problem mode."""
    logger.info("Processing /api/playground/problem for user_id=%s", current_user.id)
    service = PlaygroundProblemService()
    return service.generate(payload)
