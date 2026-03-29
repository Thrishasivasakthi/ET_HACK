def build_graph(steps: list[str], execution_log: list[dict[str, object]]) -> dict[str, list[dict[str, object]]]:
    status_map = {entry["step"]: entry["status"] for entry in execution_log}

    nodes = [
        {
            "id": step,
            "label": step,
            "status": status_map.get(step, "idle"),
        }
        for step in steps
    ]
    edges = [
        {
            "source": steps[index],
            "target": steps[index + 1],
        }
        for index in range(len(steps) - 1)
    ]
    return {
        "nodes": nodes,
        "edges": edges,
    }
