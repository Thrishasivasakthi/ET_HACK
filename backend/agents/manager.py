class AgentManager:
    def list_agents(self) -> list[dict[str, str]]:
        return [
            {
                "name": "Planner",
                "role": "Creates the execution strategy",
                "tier": "real",
                "status": "active",
            },
            {
                "name": "Compliance",
                "role": "Checks policy and enterprise controls",
                "tier": "real",
                "status": "active",
            },
            {
                "name": "Executor",
                "role": "Runs workflow actions across systems",
                "tier": "real",
                "status": "active",
            },
            {
                "name": "Sentinel",
                "role": "Recovers failures and reroutes execution",
                "tier": "real",
                "status": "active",
            },
            {
                "name": "Monitor",
                "role": "Tracks workflow health and SLA posture",
                "tier": "virtual",
                "status": "watching",
            },
            {
                "name": "Communicator",
                "role": "Prepares stakeholder updates and handoffs",
                "tier": "virtual",
                "status": "standby",
            },
            {
                "name": "Analyst",
                "role": "Surfaces metrics and bottlenecks",
                "tier": "virtual",
                "status": "standby",
            },
            {
                "name": "Recorder",
                "role": "Maintains the audit trail",
                "tier": "virtual",
                "status": "logging",
            },
        ]
