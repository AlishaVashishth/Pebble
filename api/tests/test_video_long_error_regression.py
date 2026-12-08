"""Regression: long provider errors must not overflow the VARCHAR(100) error_code column."""

import uuid

import pytest

from backend.app.repositories.user_repository import UserRepository
from backend.app.repositories.video_repository import VideoRepository
from backend.app.services.video_service import VideoService
from backend.app.core.security import hash_password
from backend.app.integrations.video.mock import MockVideoProvider


def create_user(db_session, prefix="longerr"):
    user = UserRepository.create(
        db=db_session,
        email=f"{prefix}_{uuid.uuid4().hex[:8]}@example.com",
        name=f"User {prefix}",
        password_hash=hash_password("ValidPassword123!"),
    )
    db_session.flush()
    return user


@pytest.mark.db
def test_poll_failed_long_error_persists_without_db_error(db_session):
    """A provider error longer than 100 chars is saved as a failed job without DB error."""
    user = create_user(db_session, "longerr")
    cache_key = "test_key_long_error_999"

    job = VideoRepository.create_job(
        db=db_session,
        user_id=user.id,
        cache_key=cache_key,
        provider_job_id="prov_long_err_1",
        status="queued",
        stage="queued",
    )
    db_session.commit()

    long_error = "GenerationError: " + ("x" * 200)  # well over 100 chars
    assert len(long_error) > 100

    mock_provider = MockVideoProvider()
    mock_provider.force_status(
        provider_job_id="prov_long_err_1",
        status="failed",
        error=long_error,
    )

    service = VideoService(provider=mock_provider)
    # Must not raise (no DB column overflow).
    service.poll_job_until_complete(
        job_id=str(job.id),
        provider_job_id="prov_long_err_1",
        cache_key=cache_key,
        db=db_session,
        max_duration_seconds=60.0,
        interval_seconds=0.0,
    )

    db_session.refresh(job)
    assert job.status == "failed"
    assert job.stage == "failed"
    assert job.error_code is not None
    assert len(job.error_code) <= 100
    assert job.error_code != long_error
    # Short stable identifier used
    assert job.error_code == "render_failed"
