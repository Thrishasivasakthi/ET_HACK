from datetime import datetime, timezone

from agents.manager import AgentManager
from agents.compliance import ComplianceAgent
from agents.executor import ExecutorAgent
from agents.planner import PlannerAgent
from agents.sentinel import SentinelAgent
from services.chaos_engine import chaos_engine
from services.llm_client import get_planning_status
from services.reasoning_logger import logger
from graph.builder import build_graph


def run_workflow(task_text: str, failure_type: str = None) -> dict[str, object]:
    logger.clear()
    planner = PlannerAgent()
    executor = ExecutorAgent()
    compliance = ComplianceAgent()
    sentinel = SentinelAgent()
    agent_manager = AgentManager()

    steps = planner.plan(task_text)
    logs: list[dict[str, object]] = []
    audit_trail: list[dict[str, str]] = []
    final_status = "completed"

    for step in steps:
        compliance_result = compliance.validate(step)
        failure_reason: str | None = None

        if not compliance_result.get("passed"):
            execution_result: dict[str, str] = {
                "status": "failed",
                "reason": str(compliance_result.get("reason", "Compliance rejected")),
                "step": step,
            }
        elif failure_type == "vendor_failure" and "vendor" in step.lower():
            execution_result = {
                "status": "failed",
                "reason": "Vendor unavailable",
                "step": step,
            }
        elif failure_type == "api_failure" and "approval" in step.lower():
            execution_result = {
                "status": "failed",
                "reason": "API timeout",
                "step": step,
            }
        elif failure_type == "budget_issue" and "project" in step.lower():
            execution_result = {
                "status": "failed",
                "reason": "Budget exceeded",
                "step": step,
            }
        else:
            execution_result = executor.execute(step)

        if execution_result.get("status") == "failed":
            failure_reason = execution_result.get("reason")
            sentinel_result = sentinel.handle(step, execution_result)

            if sentinel_result.get("recovered"):
                status = "recovered"
                execution_result = sentinel_result["result"]  # type: ignore[assignment]
                logs.append(
                    {
                        "step": step,
                        "status": status,
                        "reason": failure_reason,
                        "recovery_action": "Retry with fallback logic",
                        "result": execution_result,
                    }
                )
                audit_trail.append(
                    {
                        "timestamp": _timestamp(),
                        "decision": f"Recovered step: {step}",
                        "reason": str(failure_reason or "Execution failure detected"),
                        "outcome": str(execution_result.get("recovery_strategy", "Step completed via fallback")),
                    }
                )
            else:
                status = "failed"
                final_status = "failed"
                logs.append(
                    {
                        "step": step,
                        "status": status,
                        "reason": failure_reason,
                        "result": execution_result,
                    }
                )
                audit_trail.append(
                    {
                        "timestamp": _timestamp(),
                        "decision": f"Stopped workflow at step: {step}",
                        "reason": str(failure_reason or "Critical workflow error"),
                        "outcome": "Escalated for human review",
                    }
                )
                break
        else:
            status = "completed"
            logs.append(
                {
                    "step": step,
                    "status": status,
                    "reason": "",
                    "result": execution_result,
                }
            )
            audit_trail.append(
                {
                    "timestamp": _timestamp(),
                    "decision": f"Completed step: {step}",
                    "reason": "Execution succeeded within policy guardrails",
                    "outcome": str(execution_result.get("log", "Step completed successfully")),
                }
            )

    completed_count = sum(1 for entry in logs if entry["status"] == "completed")
    recovered_count = sum(1 for entry in logs if entry["status"] == "recovered")
    failed_count = sum(1 for entry in logs if entry["status"] == "failed")
    total_steps = len(steps) or 1
    planning_status = get_planning_status()
    cycle_time_ms = sum(
        int(str(entry["result"].get("duration_ms", "0")))  # type: ignore[index]
        for entry in logs
        if isinstance(entry.get("result"), dict)
    )

    return {
        "mission_brief": {
            "title": "Autonomous Vendor Onboarding Command Center",
            "objective": "Complete enterprise onboarding with policy checks, recovery, and an auditable decision trail.",
            "workflow_family": "Procurement and compliance operations",
            "planning_mode": planning_status["mode"],
            "planning_model": planning_status["model"],
        },
        "steps": steps,
        "execution_log": logs,
        "reasoning": logger.get_logs(),
        "audit_trail": audit_trail,
        "agents": agent_manager.list_agents(),
        "workflow_graph": build_graph(steps, logs),
        "metrics": {
            "autonomy_rate": f"{round(((completed_count + recovered_count) / total_steps) * 100)}%",
            "recovery_rate": f"{round((recovered_count / total_steps) * 100)}%",
            "human_interventions_avoided": str(completed_count + recovered_count),
            "cycle_time_ms": str(cycle_time_ms),
            "completed_steps": str(completed_count),
            "recovered_steps": str(recovered_count),
            "failed_steps": str(failed_count),
        },
        "chaos_status": chaos_engine.status(),
        "hero_story": {
            "headline": "The system owns the workflow, detects breaks, and repairs itself before a human has to step in.",
            "judge_takeaway": "A resilient multi-agent system for enterprise workflows with visible autonomy and auditability.",
        },
        "final_status": final_status,
    }


def _timestamp() -> str:
    return datetime.now(timezone.utc).astimezone().strftime("%H:%M:%S")
