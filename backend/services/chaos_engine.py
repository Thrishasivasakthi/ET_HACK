import random


class ChaosEngine:
    def __init__(self) -> None:
        self.failure_modes: list[str] = []
        self._random_triggered = False

    def set_failures(self, modes: list[str]) -> None:
        self.failure_modes = modes
        self._random_triggered = False

    def should_fail(self, step: str) -> tuple[bool, str | None]:
        if not self.failure_modes:
            return False, None

        if "random_failure" in self.failure_modes and not self._random_triggered:
            self._random_triggered = True
            return True, "Random system failure"

        if "compliance_reject" in self.failure_modes and "approval" in step.lower():
            return True, "Compliance rejected"

        if "api_timeout" in self.failure_modes:
            return True, "External API timeout"

        return False, None

    def status(self) -> dict[str, object]:
        return {
            "active_modes": self.failure_modes,
            "enabled": bool(self.failure_modes),
        }


chaos_engine = ChaosEngine()
