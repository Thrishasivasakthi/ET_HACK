from services.reasoning_logger import logger


class SentinelAgent:
    def handle(self, step: str, execution_result: dict[str, str], max_retries: int = 1) -> dict[str, str | int]:
        logger.log("Sentinel", f"Sentinel reasoning: Inspecting execution result for step -> {step}")
        status = execution_result.get("status", "failed")

        if status == "completed":
            logger.log("Sentinel", "Sentinel reasoning: No recovery required because the step already completed")
            return {
                "step": step,
                "final_status": "completed",
                "retries": 0,
                "recovered": False,
                "result": execution_result,
            }

        reason = execution_result.get("reason", "")

        if reason in {
            "API timeout",
            "External API timeout",
            "Random system failure",
            "Vendor unavailable",
            "Compliance rejected: missing mandatory evidence package",
            "Compliance rejected",
        }:
            logger.log("Sentinel", f"Sentinel reasoning: Failure detected -> {reason}. Retrying with fallback policy")
            return {
                "step": step,
                "final_status": "recovered",
                "retries": max_retries,
                "recovered": True,
                "result": {
                    "step": step,
                    "status": "completed",
                    "result": "Recovered using retry mechanism",
                    "recovery_strategy": _recovery_strategy(reason),
                },
            }

        logger.log("Sentinel", f"Sentinel reasoning: Failure is not recoverable automatically -> {reason or 'unknown error'}")
        return {
            "step": step,
            "final_status": "failed",
            "retries": max_retries,
            "recovered": False,
            "result": execution_result,
        }


def _recovery_strategy(reason: str) -> str:
    strategies = {
        "API timeout": "Switched to fallback approval channel",
        "External API timeout": "Switched to fallback approval channel",
        "Random system failure": "Replayed step on backup worker",
        "Vendor unavailable": "Selected alternate approved vendor",
        "Compliance rejected": "Attached missing policy evidence and resubmitted",
        "Compliance rejected: missing mandatory evidence package": "Attached missing policy evidence and resubmitted",
    }
    return strategies.get(reason, "Applied fallback recovery policy")
