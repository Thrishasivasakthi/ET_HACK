from services.llm_client import generate_plan
from services.reasoning_logger import logger


class PlannerAgent:
    def plan(self, raw_task_text: str) -> list[str]:
        logger.log("Planner", f"Planner reasoning: Interpreting mission -> {raw_task_text}")
        steps = generate_plan(raw_task_text)
        logger.log("Planner", f"Planner reasoning: Built ordered workflow with {len(steps)} executable steps")
        return steps
