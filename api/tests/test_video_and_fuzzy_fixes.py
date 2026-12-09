"""Unit tests for active-job fingerprint check, stale-job handling, fuzzy thresholds, and intent mapping."""

from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
import uuid
from unittest.mock import MagicMock

import pytest
from fastapi import BackgroundTasks, HTTPException

from backend.app.config import Settings
from backend.app.schemas.video import CreateVideoJobRequest
from backend.app.services.ask_service import AskService, _map_intent
from backend.app.services.cache_service import CacheService
from backend.app.services.problem_service import ProblemService
from backend.app.services.video_service import VideoService


def _fake_user():
    return SimpleNamespace(id=uuid.uuid4(), email="u@example.com")


def _active_job(cache_key: str, age_minutes: float):
    return SimpleNamespace(
        id=uuid.uuid4(),
        fingerprint=cache_key,
        status="queued",
        stage="queued",
        created_at=datetime.now(timezone.utc) - timedelta(minutes=age_minutes),
    )


def test_active_job_same_fingerprint_reuses_job(monkeypatch):
    monkeypatch.setattr("backend.app.services.video_service.get_settings", lambda: Settings())
    req = CreateVideoJobRequest(text="explain binary search", programming_language="python")
    same_key = CacheService.compute_cache_key(
        problem_id=None, text="explain binary search", programming_language="python"
    )
    active = _active_job(same_key, age_minutes=2)

    video_repo = MagicMock()
    video_repo.get_completed_video_by_cache_key.return_value = None
    video_repo.get_active_job_for_user.return_value = active
    video_repo.get_queue_position_and_elapsed.return_value = (1, 120)

    service = VideoService(video_repo=video_repo, provider=MagicMock())
    resp = service.create_video_job(
        db=MagicMock(), user=_fake_user(), req=req, background_tasks=BackgroundTasks()
    )

    assert resp.id == str(active.id)
    assert resp.status == "queued"
    video_repo.update_job_status.assert_not_called()


def test_active_job_different_fingerprint_returns_429(monkeypatch):
    monkeypatch.setattr("backend.app.services.video_service.get_settings", lambda: Settings())
    req = CreateVideoJobRequest(text="explain merge sort", programming_language="python")
    other_key = CacheService.compute_cache_key(
        problem_id=None, text="explain two sum", programming_language="python"
    )
    active = _active_job(other_key, age_minutes=2)

    video_repo = MagicMock()
    video_repo.get_completed_video_by_cache_key.return_value = None
    video_repo.get_active_job_for_user.return_value = active

    service = VideoService(video_repo=video_repo, provider=MagicMock())
    with pytest.raises(HTTPException) as excinfo:
        service.create_video_job(
            db=MagicMock(), user=_fake_user(), req=req, background_tasks=BackgroundTasks()
        )

    assert excinfo.value.status_code == 429
    assert "already have a video generating" in excinfo.value.detail.lower()


def test_stale_active_job_marked_failed_and_new_job_created(monkeypatch):
    monkeypatch.setattr(
        "backend.app.services.video_service.get_settings",
        lambda: Settings(APP_ENV="testing", PEBBLE_JOB_STALE_MINUTES=20),
    )
    req = CreateVideoJobRequest(text="explain merge sort", programming_language="python")
    other_key = CacheService.compute_cache_key(
        problem_id=None, text="explain two sum", programming_language="python"
    )
    stale_job = _active_job(other_key, age_minutes=25)
    new_job = SimpleNamespace(
        id=uuid.uuid4(),
        status="queued",
        stage="queued",
        created_at=datetime.now(timezone.utc),
    )

    video_repo = MagicMock()
    video_repo.get_completed_video_by_cache_key.return_value = None
    video_repo.get_active_job_for_user.return_value = stale_job
    video_repo.count_active_jobs_global.return_value = 0
    video_repo.count_unmatched_jobs_for_user_in_last_hour.return_value = 0
    video_repo.create_job.return_value = new_job
    video_repo.get_queue_position_and_elapsed.return_value = (1, 0)

    provider = MagicMock()
    provider.submit.return_value = "prov_123"
    db = MagicMock()

    service = VideoService(video_repo=video_repo, provider=provider)
    resp = service.create_video_job(
        db=db, user=_fake_user(), req=req, background_tasks=BackgroundTasks()
    )

    video_repo.update_job_status.assert_called_once_with(
        db=db,
        job_id=stale_job.id,
        status="failed",
        stage="failed",
        error_code="stale",
    )
    assert resp.id == str(new_job.id)
    provider.submit.assert_called_once()


def _fake_problem(ext_id: str, title: str, slug: str):
    return SimpleNamespace(
        id=uuid.uuid4(),
        external_problem_id=ext_id,
        title=title,
        slug=slug,
        canonical_url=f"https://leetcode.com/problems/{slug}/",
    )


def test_fuzzy_thresholds_auto_resolve_vs_clarify(monkeypatch):
    monkeypatch.setattr(
        "backend.app.services.problem_service.get_settings",
        lambda: Settings(PROBLEM_FUZZY_AUTO_THRESHOLD=0.75, PROBLEM_FUZZY_CLARIFY_THRESHOLD=0.4),
    )
    monkeypatch.setattr(
        "backend.app.services.ask_service.get_settings",
        lambda: Settings(
            INTENT_PROVIDER="off",
            PROBLEM_FUZZY_AUTO_THRESHOLD=0.75,
            PROBLEM_FUZZY_CLARIFY_THRESHOLD=0.4,
        ),
    )

    prob = _fake_problem("1", "Two Sum", "two-sum")
    prob_repo = MagicMock()
    prob_repo.get_by_slug.return_value = None
    prob_repo.get_by_external_id.return_value = None
    sol_repo = MagicMock()
    sol_repo.get_by_problem_id.return_value = []

    p_service = ProblemService(problem_repo=prob_repo, solution_repo=sol_repo)

    # Score >= 0.75 -> auto-resolves
    prob_repo.search_by_title_trgm.return_value = [(prob, 0.8)]
    res_high = p_service.resolve_problem(MagicMock(), "two sumz", "python")
    assert res_high.resolved is True
    assert res_high.problem is not None and res_high.problem.title == "Two Sum"

    # Score in [0.4, 0.75) -> not auto-resolved; AskService returns clarify ("Did you mean ...")
    prob_repo.search_by_title_trgm.return_value = [(prob, 0.55)]
    res_mid = p_service.resolve_problem(MagicMock(), "two array", "python")
    assert res_mid.resolved is False
    assert len(res_mid.candidates) == 1

    ask_service = AskService(problem_service=p_service)
    ask_resp = ask_service.ask(db=MagicMock(), text="two array", programming_language="python")
    assert ask_resp.status == "clarify"
    assert "Did you mean 'Two Sum'?" in ask_resp.message
    assert ask_resp.can_generate is False

    # Score < 0.4 -> not resolved and does not clarify
    prob_repo.search_by_title_trgm.return_value = [(prob, 0.2)]
    ask_low = ask_service.ask(db=MagicMock(), text="binary search", programming_language="python")
    assert ask_low.status == "concept"
    assert ask_low.can_generate is True


def test_map_intent_normalizes_intent_service_names():
    assert _map_intent("repo_question") == "dsa_problem"
    assert _map_intent("described_problem") == "dsa_problem"
    assert _map_intent("topic_request") == "algorithm_concept"
    assert _map_intent("out_of_scope") == "off_topic"
    assert _map_intent("chitchat") == "chitchat"
    assert _map_intent("dsa_problem") == "dsa_problem"
