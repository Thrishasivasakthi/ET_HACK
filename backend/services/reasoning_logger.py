class ReasoningLogger:
    def __init__(self) -> None:
        self.logs: list[dict[str, str]] = []

    def log(self, agent: str, message: str) -> None:
        self.logs.append(
            {
                "agent": agent,
                "message": message,
            }
        )

    def get_logs(self) -> list[dict[str, str]]:
        return self.logs

    def clear(self) -> None:
        self.logs = []


logger = ReasoningLogger()
