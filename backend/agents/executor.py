from services.chaos_engine import chaos_engine
from services.reasoning_logger import logger


class ExecutorAgent:
    def execute(self, step: str) -> dict[str, str]:
        logger.log("Executor", f"Executor reasoning: Selecting execution path for step -> {step}")
        fail, reason = chaos_engine.should_fail(step)
        if fail:
            logger.log("Executor", f"Executor reasoning: Primary attempt failed -> {reason}. Handing off to Sentinel")
            return {
                "step": step,
                "status": "failed",
                "reason": reason or "Execution failed",
            }

        normalized = step.lower()

        if "submit" in normalized:
            execution_type = "api_call"
            duration_ms = "820"
            log_message = "Sent request to approval service"
            reasoning_message = "Executor reasoning: Attempting API submission through approval service"
        elif "prepare" in normalized:
            execution_type = "data_processing"
            duration_ms = "460"
            log_message = "Processed supporting workflow data"
            reasoning_message = "Executor reasoning: Preparing workflow data package before downstream action"
        elif "review" in normalized:
            execution_type = "validation"
            duration_ms = "320"
            log_message = "Completed internal validation checks"
            reasoning_message = "Executor reasoning: Running validation checks before committing the step"
        else:
            execution_type = "task_execution"
            duration_ms = "280"
            log_message = "Completed workflow step execution"
            reasoning_message = "Executor reasoning: Using standard execution path for this operational step"

        logger.log("Executor", reasoning_message)
        logger.log("Executor", f"Executor reasoning: Step completed successfully in {duration_ms} ms")

        return {
            "step": step,
            "status": "completed",
            "result": f"Executed: {step}",
            "execution_type": execution_type,
            "duration_ms": duration_ms,
            "log": log_message,
        }
