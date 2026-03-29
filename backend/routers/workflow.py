from fastapi import APIRouter, Query

from services.workflow_engine import run_workflow

router = APIRouter(prefix="/workflow", tags=["workflow"])


@router.get("/")
def get_workflow_status() -> dict[str, str]:
    return {"message": "Workflow router is active"}


@router.get("/test")
def test_workflow(
    task_text: str = Query(
        default="Onboard vendor and get compliance approval",
        description="Task text to run through the workflow engine",
    ),
    failure_type: str | None = Query(
        default=None,
        description="Optional failure simulation, for example api_failure",
    ),
) -> dict[str, list[str] | list[dict[str, object]] | str]:
    return run_workflow(task_text, failure_type)
