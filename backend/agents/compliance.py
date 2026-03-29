from services.chaos_engine import chaos_engine
from services.llm_client import validate_step
from services.reasoning_logger import logger


class ComplianceAgent:
    def validate(self, step: str) -> dict[str, str | bool]:
        logger.log("Compliance", f"Compliance reasoning: Reviewing policy exposure for step -> {step}")
        if "compliance_reject" in chaos_engine.failure_modes and "approval" in step.lower():
            logger.log("Compliance", "Compliance reasoning: Rejecting step because mandatory evidence package is missing")
            return {
                "step": step,
                "passed": False,
                "reason": "Compliance rejected: missing mandatory evidence package",
            }
        result = validate_step(step)
        if result.get("passed"):
            logger.log("Compliance", "Compliance reasoning: Step is within enterprise policy and may proceed")
        else:
            logger.log("Compliance", f"Compliance reasoning: Step blocked -> {result.get('reason', 'policy concern detected')}")
        return result
