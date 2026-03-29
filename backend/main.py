from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi import Query
from pydantic import BaseModel

from agents.planner import PlannerAgent
from routers.workflow import router as workflow_router
from services.chaos_engine import chaos_engine
from services.workflow_engine import run_workflow


app = FastAPI(title="Synapse AI Backend")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(workflow_router)


class ChaosRequest(BaseModel):
    modes: list[str]


@app.get("/health")
def health_check() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/test-planner")
def test_planner() -> dict[str, list[str]]:
    planner = PlannerAgent()
    result = planner.plan("We need to onboard a vendor and get compliance approval")
    return {"steps": result}


@app.get("/test-workflow")
def test_workflow(
    task_text: str = Query(default="Onboard vendor and get compliance approval"),
    failure_type: str = Query(default="none"),
) -> dict[str, object]:
    normalized_failure = None if failure_type == "none" else failure_type
    return run_workflow(task_text, normalized_failure)


@app.get("/test-chaos")
def test_chaos(
    task_text: str = Query(default="Onboard vendor and get compliance approval"),
    failure_type: str = Query(default="api_failure"),
) -> dict[str, object]:
    normalized_failure = None if failure_type == "none" else failure_type
    return run_workflow(task_text, normalized_failure)


@app.post("/set-chaos")
def set_chaos(request: ChaosRequest) -> dict[str, object]:
    chaos_engine.set_failures(request.modes)
    return {
        "message": "Chaos modes updated",
        "chaos_status": {
            "active_modes": chaos_engine.failure_modes,
            "enabled": bool(chaos_engine.failure_modes),
        },
    }
