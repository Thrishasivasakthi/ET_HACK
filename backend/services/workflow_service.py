from agents.manager import AgentManager


class WorkflowService:
    def __init__(self) -> None:
        self.agent_manager = AgentManager()

    def summary(self) -> dict[str, list[str]]:
        return {"agents": self.agent_manager.list_agents()}
