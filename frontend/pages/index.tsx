import { ChangeEvent, useEffect, useMemo, useState } from "react";
import axios from "axios";
import WorkflowGraph from "@/components/WorkflowGraph";

type FailureType = "none" | "api_failure" | "vendor_failure" | "budget_issue";
type ChaosMode = "api_timeout" | "compliance_reject" | "random_failure";

type WorkflowLog = {
  step: string;
  status: string;
  reason?: string;
  recovery_action?: string;
  result: Record<string, string>;
};

type ReasoningEntry = {
  agent: string;
  message: string;
};

type AgentCard = {
  name: string;
  role: string;
  tier: string;
  status: string;
};

type AuditEntry = {
  timestamp: string;
  decision: string;
  reason: string;
  outcome: string;
};

type WorkflowGraphData = {
  nodes: Array<{ id: string; label: string; status: string }>;
  edges: Array<{ source: string; target: string }>;
};

type WorkflowResponse = {
  mission_brief: {
    title: string;
    objective: string;
    workflow_family: string;
    planning_mode: string;
    planning_model: string;
  };
  hero_story: {
    headline: string;
    judge_takeaway: string;
  };
  steps: string[];
  execution_log: WorkflowLog[];
  final_status: string;
  reasoning: ReasoningEntry[];
  chaos_status: {
    active_modes: string[];
    enabled: boolean;
  };
  metrics: Record<string, string>;
  agents: AgentCard[];
  audit_trail: AuditEntry[];
  workflow_graph: WorkflowGraphData;
};

const backendUrl = "http://127.0.0.1:8000";

const chaosButtons: Array<{ label: string; mode: ChaosMode; tone: string; glow: string }> = [
  {
    label: "Inject API Failure",
    mode: "api_timeout",
    tone:
      "border-[#ffc1c8] bg-[linear-gradient(145deg,#ff7d8f_0%,#ff5f79_55%,#ff6e50_100%)] text-white",
    glow: "shadow-[0_18px_42px_rgba(255,108,127,0.28)]",
  },
  {
    label: "Inject Compliance Reject",
    mode: "compliance_reject",
    tone:
      "border-[#f8d884] bg-[linear-gradient(145deg,#ffe57c_0%,#ffc83c_58%,#ffb100_100%)] text-[#724500]",
    glow: "shadow-[0_18px_42px_rgba(255,196,37,0.28)]",
  },
  {
    label: "Inject Random Failure",
    mode: "random_failure",
    tone:
      "border-[#d5b4ff] bg-[linear-gradient(145deg,#b36bff_0%,#9457ff_55%,#764dff_100%)] text-white",
    glow: "shadow-[0_18px_42px_rgba(140,92,255,0.26)]",
  },
];

const failureOptions: Array<{ value: FailureType; label: string }> = [
  { value: "none", label: "No forced failure" },
  { value: "api_failure", label: "API failure" },
  { value: "vendor_failure", label: "Vendor failure" },
  { value: "budget_issue", label: "Budget issue" },
];

const metricCards = [
  { key: "autonomy_rate", label: "Autonomy rate", accent: "bg-[#eef0ff]" },
  { key: "recovery_rate", label: "Recovery rate", accent: "bg-[#e8f4ff]" },
  { key: "human_interventions_avoided", label: "Interventions avoided", accent: "bg-[#fff0e3]" },
  { key: "cycle_time_ms", label: "Cycle time", accent: "bg-[#ebfaf1]" },
];

const reasoningColors: Record<string, string> = {
  Planner: "bg-[#e8efff] text-[#2f55c7] border-[#cdddff]",
  Compliance: "bg-[#fff2c9] text-[#8e6503] border-[#f0dda0]",
  Executor: "bg-[#ddf7ea] text-[#18794e] border-[#c2ebd7]",
  Sentinel: "bg-[#fde3eb] text-[#b42363] border-[#f4bfd3]",
};

const reasoningLabels: Record<string, string> = {
  Planner: "Planner reasoning",
  Compliance: "Compliance reasoning",
  Executor: "Executor reasoning",
  Sentinel: "Sentinel reasoning",
};

const chaosModeLabels: Record<string, string> = {
  none: "None",
  api_timeout: "API timeout",
  compliance_reject: "Compliance reject",
  random_failure: "Random failure",
};

const heroJourney = [
  { step: "01", title: "Run the hero workflow", description: "Launch the shortlisted vendor onboarding use case." },
  { step: "02", title: "Break it on purpose", description: "Inject one controlled failure and stress the system." },
  { step: "03", title: "Show visible recovery", description: "Let agents reroute, recover, and log every decision." },
];

const missionSignals = [
  { label: "Primary use case", value: "Procurement onboarding" },
  { label: "Scale fit", value: "10k+ vendor operations" },
  { label: "Demo posture", value: "Live self-healing flow" },
];

const systemPromise =
  "The system owns the workflow, detects breaks, and repairs itself before a human has to step in.";

const sidebarItems = [
  { id: "overview", label: "Overview" },
  { id: "mission-control", label: "Workflow" },
  { id: "workflow-design", label: "Topology" },
  { id: "reasoning-theater", label: "Reasoning" },
  { id: "audit-ledger", label: "Audit Trail" },
];

function getFriendlyChaosMode(mode: string) {
  return chaosModeLabels[mode] ?? mode.replaceAll("_", " ");
}

function formatReasoningEntry(entry: ReasoningEntry): { eyebrow: string; title: string; detail: string } {
  const message = entry.message.trim();

  const match = (pattern: RegExp) => message.match(pattern);

  if (entry.agent === "Planner") {
    const mission = match(/(?:Planning task:|Planner reasoning: Interpreting mission ->)\s*(.+)$/i);
    if (mission) {
      return {
        eyebrow: "Mission analysis",
        title: "Planner mapped the workflow objective",
        detail: `Interpreting the business request: ${mission[1]}.`,
      };
    }

    const steps = match(/Built ordered workflow with\s+(\d+)\s+executable steps/i);
    if (steps) {
      return {
        eyebrow: "Plan creation",
        title: `Planner produced a ${steps[1]}-step execution path`,
        detail: "The mission was converted into an ordered enterprise workflow ready for execution.",
      };
    }
  }

  if (entry.agent === "Compliance") {
    const step = match(/(?:Validating step:|Reviewing policy exposure for step ->)\s*(.+)$/i);
    if (step) {
      return {
        eyebrow: "Policy check",
        title: "Compliance reviewed the step before execution",
        detail: `Evaluating control risk and required evidence for "${step[1]}".`,
      };
    }

    if (/within enterprise policy and may proceed/i.test(message)) {
      return {
        eyebrow: "Policy decision",
        title: "Compliance approved the step",
        detail: "No enterprise policy violations were detected, so execution can continue.",
      };
    }

    const reject = match(/(?:Rejecting step because|Step blocked ->)\s*(.+)$/i);
    if (reject) {
      return {
        eyebrow: "Policy decision",
        title: "Compliance rejected the step",
        detail: reject[1],
      };
    }
  }

  if (entry.agent === "Executor") {
    const step = match(/(?:Executing step:|Selecting execution path for step ->)\s*(.+)$/i);
    if (step) {
      return {
        eyebrow: "Execution planning",
        title: "Executor selected the operational path",
        detail: `Preparing the most suitable execution route for "${step[1]}".`,
      };
    }

    if (/Attempting API submission/i.test(message)) {
      return {
        eyebrow: "Execution attempt",
        title: "Executor initiated the API path",
        detail: "Starting the external approval call through the primary integration channel.",
      };
    }

    if (/Preparing workflow data package/i.test(message)) {
      return {
        eyebrow: "Execution attempt",
        title: "Executor prepared the supporting data package",
        detail: "Gathering structured data before handing the step to downstream systems.",
      };
    }

    if (/Running validation checks/i.test(message)) {
      return {
        eyebrow: "Execution attempt",
        title: "Executor ran pre-commit validation",
        detail: "Checking readiness before committing the workflow action.",
      };
    }

    if (/Using standard execution path/i.test(message)) {
      return {
        eyebrow: "Execution attempt",
        title: "Executor used the standard operating path",
        detail: "No exception pattern was detected, so the default flow was selected.",
      };
    }

    const failed = match(/Primary attempt failed ->\s*(.+?)\.\s*Handing off to Sentinel/i);
    if (failed) {
      return {
        eyebrow: "Execution failure",
        title: "Executor detected a failed primary attempt",
        detail: `${failed[1]} triggered recovery escalation to Sentinel.`,
      };
    }

    const completed = match(/Step completed successfully in\s*(\d+)\s*ms/i);
    if (completed) {
      return {
        eyebrow: "Execution outcome",
        title: "Executor completed the step successfully",
        detail: `The action finished successfully in ${completed[1]} ms.`,
      };
    }
  }

  if (entry.agent === "Sentinel") {
    const inspect = match(/(?:Handling result for step:|Inspecting execution result for step ->)\s*(.+)$/i);
    if (inspect) {
      return {
        eyebrow: "Recovery analysis",
        title: "Sentinel assessed the execution outcome",
        detail: `Reviewing whether "${inspect[1]}" needs recovery or escalation.`,
      };
    }

    const recover = match(/Failure detected ->\s*(.+?)\.\s*Retrying with fallback policy/i);
    if (recover) {
      return {
        eyebrow: "Recovery action",
        title: "Sentinel triggered fallback recovery",
        detail: `${recover[1]} was detected, so Sentinel retried using a safer fallback path.`,
      };
    }

    if (/No recovery required/i.test(message)) {
      return {
        eyebrow: "Recovery analysis",
        title: "Sentinel confirmed the step was healthy",
        detail: "The result was already successful, so no retry or escalation was needed.",
      };
    }

    const escalated = match(/not recoverable automatically ->\s*(.+)$/i);
    if (escalated) {
      return {
        eyebrow: "Recovery decision",
        title: "Sentinel escalated the failure",
        detail: `${escalated[1]} could not be resolved automatically and would require human attention.`,
      };
    }
  }

  return {
    eyebrow: "Agent decision",
    title: reasoningLabels[entry.agent] ?? "Agent reasoning",
    detail: message,
  };
}

export default function Home() {
  const [task, setTask] = useState("Onboard vendor and get compliance approval");
  const [failureType, setFailureType] = useState<FailureType>("none");
  const [activeChaosMode, setActiveChaosMode] = useState<string>("none");
  const [data, setData] = useState<WorkflowResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [activeSection, setActiveSection] = useState("overview");
  const [playbackVersion, setPlaybackVersion] = useState(0);

  const metricData = useMemo(
    () =>
      metricCards.map((card) => ({
        ...card,
        value: data?.metrics?.[card.key] ?? "0",
      })),
    [data],
  );

  const visibleReasoning = useMemo(() => data?.reasoning?.slice(-8) ?? [], [data]);
  const visibleAgents = useMemo(() => data?.agents ?? [], [data]);
  const totalAgentCount = useMemo(() => (data?.agents ?? []).length, [data]);
  const recoveredSteps = useMemo(
    () => (data?.execution_log ?? []).filter((entry) => entry.status === "recovered").length,
    [data],
  );
  const completedSteps = useMemo(
    () => (data?.execution_log ?? []).filter((entry) => entry.status === "completed").length,
    [data],
  );

  async function fetchWorkflow(selectedFailure: FailureType) {
    const response = await axios.get<WorkflowResponse>(`${backendUrl}/test-workflow`, {
      params: {
        task_text: task,
        failure_type: selectedFailure,
      },
    });
    setData(response.data);
    setActiveChaosMode(response.data.chaos_status.active_modes[0] ?? "none");
  }

  async function updateChaosMode(modes: ChaosMode[]) {
    await axios.post(`${backendUrl}/set-chaos`, { modes });
    setActiveChaosMode(modes[0] ?? "none");
  }

  async function runWorkflow() {
    setLoading(true);
    setError("");

    try {
      await updateChaosMode([]);
      await fetchWorkflow(failureType);
      setPlaybackVersion((current) => current + 1);
    } catch {
      setError("Unable to reach the backend. Start FastAPI on port 8000 and retry.");
      setData(null);
    } finally {
      setLoading(false);
    }
  }

  async function injectChaos(mode: ChaosMode) {
    setLoading(true);
    setError("");

    try {
      await updateChaosMode([mode]);
      await fetchWorkflow("none");
      setPlaybackVersion((current) => current + 1);
    } catch {
      setError("Unable to activate chaos mode. Make sure the backend is reachable.");
      setData(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let ignore = false;

    async function primeDashboard() {
      setLoading(true);
      setError("");

      try {
        await axios.post(`${backendUrl}/set-chaos`, { modes: [] });
        const response = await axios.get<WorkflowResponse>(`${backendUrl}/test-workflow`, {
          params: {
            task_text: "Onboard vendor and get compliance approval",
            failure_type: "none",
          },
        });

        if (!ignore) {
          setData(response.data);
          setActiveChaosMode(response.data.chaos_status.active_modes[0] ?? "none");
        }
      } catch {
        if (!ignore) {
          setError("Backend not reachable yet. Start FastAPI on port 8000 to load the live demo state.");
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    primeDashboard();

    return () => {
      ignore = true;
    };
  }, []);

  useEffect(() => {
    function updateActiveSection() {
      const offsets = sidebarItems
        .map((item) => {
          const element = document.getElementById(item.id);
          if (!element) {
            return null;
          }

          return {
            id: item.id,
            top: Math.abs(element.getBoundingClientRect().top - 120),
          };
        })
        .filter(Boolean) as Array<{ id: string; top: number }>;

      if (!offsets.length) {
        return;
      }

      offsets.sort((first, second) => first.top - second.top);
      setActiveSection(offsets[0].id);
    }

    updateActiveSection();
    window.addEventListener("scroll", updateActiveSection, { passive: true });
    return () => window.removeEventListener("scroll", updateActiveSection);
  }, []);

  function scrollToSection(sectionId: string) {
    const element = document.getElementById(sectionId);
    if (!element) {
      return;
    }

    element.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <main className="min-h-screen bg-[#edf1fb] px-4 py-5 text-[#121826] md:px-6">
      <div className="mx-auto grid min-h-[calc(100vh-2.5rem)] max-w-[1680px] gap-5 xl:grid-cols-[154px_1fr]">
        <aside className="rounded-[30px] bg-[#232056] px-4 py-6 text-white shadow-[0_28px_70px_rgba(35,32,86,0.24)]">
          <div className="flex h-full flex-col justify-between">
            <div className="space-y-8">
              <div>
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/14 text-xl font-semibold">
                  C
                </div>
                <p className="mt-4 text-sm font-semibold tracking-[0.28em] text-white/72">CORTEX AI</p>
              </div>

              <nav className="space-y-3 text-sm">
                {sidebarItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => scrollToSection(item.id)}
                    className={`w-full rounded-2xl px-4 py-3 text-left transition ${
                      activeSection === item.id
                        ? "bg-white text-[#232056] shadow-[0_10px_30px_rgba(255,255,255,0.18)]"
                        : "text-white/72 hover:bg-white/8"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </nav>
            </div>

            <div className="rounded-[24px] bg-white/10 px-4 py-4">
              <p className="text-xs uppercase tracking-[0.22em] text-white/60">Live mission</p>
              <p className="mt-2 text-sm leading-6 text-white/90">Vendor onboarding with autonomous recovery and auditability.</p>
            </div>
          </div>
        </aside>

        <section className="rounded-[34px] bg-[#f8faff] p-4 shadow-[0_30px_90px_rgba(41,58,103,0.12)] md:p-6">
          <div className="space-y-5">
            <header
              id="overview"
              className="relative overflow-hidden rounded-[30px] border border-white/70 bg-[linear-gradient(180deg,rgba(255,255,255,0.96),rgba(249,251,255,0.96))] px-6 py-6 shadow-[0_16px_45px_rgba(84,102,155,0.08)]"
            >
              <div className="pointer-events-none absolute inset-y-0 right-0 w-[34%] bg-[radial-gradient(circle_at_top_right,rgba(164,175,255,0.18),transparent_58%)]" />
              <div className="pointer-events-none absolute left-[-80px] top-[-80px] h-48 w-48 rounded-full bg-[#edf2ff] blur-3xl" />
              <div className="grid gap-5 xl:grid-cols-[1.15fr_0.85fr]">
                <div className="relative z-10">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="rounded-full border border-[#e4e7f2] bg-white/90 px-4 py-2 text-xs font-semibold uppercase tracking-[0.24em] text-[#6f7ea0]">
                      Cortex AI
                    </span>
                    <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#7d8cab]">
                      ET Gen AI Hackathon / Phase 2 / Enterprise Workflow Command Center
                    </p>
                  </div>
                  <h1 className="mt-4 max-w-4xl text-[2.8rem] font-semibold tracking-[-0.05em] text-[#161c2d] md:text-[3.55rem] md:leading-[0.96]">
                    Cortex AI orchestrates enterprise workflows with graceful recovery and auditability.
                  </h1>
                  <p className="mt-4 max-w-3xl text-sm leading-7 text-[#64748b] md:text-base">
                    Designed for procurement teams handling high-volume vendor onboarding, this command center shows how
                    a multi-agent system plans, executes, detects failure, self-corrects, and records why each decision was made.
                  </p>

                  <div className="mt-5 flex flex-wrap gap-3">
                    {["Autonomous", "Auditable", "Self-healing", "Boardroom-ready"].map((badge) => (
                      <span
                        key={badge}
                        className="rounded-full border border-[#e6eaf3] bg-[#fbfcff] px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#5d6b85]"
                      >
                        {badge}
                      </span>
                    ))}
                  </div>

                  <div className="mt-6 grid gap-3 md:grid-cols-3">
                    {missionSignals.map((signal) => (
                      <div key={signal.label} className="rounded-[24px] border border-[#edf0f6] bg-[#fbfcff] px-5 py-4">
                        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8b98b0]">{signal.label}</p>
                        <p className="mt-3 text-base font-semibold text-[#161c2d]">{signal.value}</p>
                      </div>
                    ))}
                  </div>

                  <div className="mt-6 grid gap-3 md:grid-cols-3">
                    {heroJourney.map((item) => (
                      <div key={item.step} className="rounded-[24px] border border-[#eef1f7] bg-[#fbfcff] p-4">
                        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8d9bb3]">{item.step}</p>
                        <p className="mt-3 text-base font-semibold text-[#161c2d]">{item.title}</p>
                        <p className="mt-2 text-sm leading-6 text-[#64748b]">{item.description}</p>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="relative z-10 grid gap-4">
                  <div className="rounded-[30px] border border-[#ded8ff] bg-[linear-gradient(145deg,#ede8ff_0%,#f1f6ff_48%,#fff3ef_100%)] p-5 shadow-[0_24px_55px_rgba(131,126,199,0.16)]">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#8778d5]">Mission brief</p>
                        <h2 className="mt-2 text-2xl font-semibold text-[#221f49]">
                          {data?.mission_brief.title ?? "Cortex AI Command Center"}
                        </h2>
                      </div>
                      <div className="flex items-center gap-2 rounded-full bg-white/95 px-4 py-2 shadow-sm">
                        <span className="h-2.5 w-2.5 rounded-full bg-[#4c9b71]" />
                        <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#5c43b0]">{data?.final_status ?? "idle"}</span>
                      </div>
                    </div>

                    <p className="mt-4 text-sm leading-7 text-[#5e6290]">
                      {data?.mission_brief.objective ??
                        "Run a single enterprise workflow end-to-end with failure detection, recovery, and a visible audit trail."}
                    </p>

                    <div className="mt-5 rounded-[24px] border border-white/70 bg-white/80 px-4 py-4 shadow-sm backdrop-blur">
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#9d93de]">Live orchestration flow</p>
                        <span className="rounded-full bg-[#f3f5fb] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#61708a]">
                          SLA protected
                        </span>
                      </div>
                      <div className="mt-4 flex items-center gap-3">
                        {heroJourney.map((item, index) => (
                          <div key={item.step} className="flex flex-1 items-center gap-3">
                            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#eef0ff] text-sm font-semibold text-[#4d53b8]">
                              {item.step}
                            </div>
                            {index < heroJourney.length - 1 ? <div className="h-[3px] flex-1 rounded-full bg-[#d8e2ff]" /> : null}
                          </div>
                        ))}
                      </div>
                      <div className="mt-4 grid gap-3 sm:grid-cols-3">
                        <div>
                          <p className="text-xs uppercase tracking-[0.16em] text-[#8b98b0]">Agent network</p>
                          <p className="mt-2 text-lg font-semibold text-[#221f49]">{totalAgentCount || 8}</p>
                        </div>
                        <div>
                          <p className="text-xs uppercase tracking-[0.16em] text-[#8b98b0]">Completed steps</p>
                          <p className="mt-2 text-lg font-semibold text-[#221f49]">{completedSteps}</p>
                        </div>
                        <div>
                          <p className="text-xs uppercase tracking-[0.16em] text-[#8b98b0]">Recovered steps</p>
                          <p className="mt-2 text-lg font-semibold text-[#221f49]">{recoveredSteps}</p>
                        </div>
                      </div>
                    </div>

                    <div className="mt-5 grid gap-3 md:grid-cols-2">
                      <div className="rounded-[22px] border border-white/70 bg-white px-4 py-4 shadow-sm">
                        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#9d93de]">Planning engine</p>
                        <p className="mt-3 text-lg font-semibold text-[#221f49]">
                          {data?.mission_brief.planning_model ?? "groq / gemini / simulation"}
                        </p>
                        <p className="mt-1 text-sm text-[#6b7280]">Mode: {data?.mission_brief.planning_mode ?? "standby"}</p>
                      </div>
                      <div className="rounded-[22px] border border-white/70 bg-white px-4 py-4 shadow-sm">
                        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#9d93de]">Executive view</p>
                        <p className="mt-3 text-sm leading-7 text-[#4b4f7d]">
                          {data?.hero_story.judge_takeaway ??
                            "A resilient multi-agent system for enterprise workflows with visible autonomy and auditability."}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="grid gap-3 md:grid-cols-2">
                    <div className="rounded-[28px] bg-[linear-gradient(135deg,#ecf5ff_0%,#eaf3ff_45%,#f7fbff_100%)] px-5 py-5 shadow-[0_16px_36px_rgba(121,154,214,0.12)]">
                      <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#5f82c3]">System promise</p>
                      <p className="mt-3 text-base leading-8 text-[#38557a]">{systemPromise}</p>
                    </div>
                    <div className="rounded-[28px] bg-[linear-gradient(135deg,#fff5ea_0%,#fff0d9_100%)] px-5 py-5 shadow-[0_16px_34px_rgba(184,116,44,0.12)]">
                      <div className="flex items-end justify-between gap-4">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#b8742c]">Impact hypothesis</p>
                          <p className="mt-3 text-4xl font-semibold tracking-tight text-[#6a3f15]">63%</p>
                        </div>
                        <div className="rounded-full bg-white/85 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8b5e2d]">
                          Faster triage
                        </div>
                      </div>
                      <p className="mt-3 text-sm leading-6 text-[#8b5e2d]">faster issue triage in vendor onboarding workflows</p>
                    </div>
                  </div>
                </div>
              </div>
            </header>

            <section id="mission-control" className="grid gap-5 xl:grid-cols-[1.12fr_0.88fr]">
              <div className="rounded-[30px] bg-white p-5 shadow-[0_16px_45px_rgba(84,102,155,0.08)]">
                <div className="flex flex-col gap-4">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#7d8cab]">Mission control</p>
                      <h2 className="mt-2 text-2xl font-semibold text-[#161c2d]">Run the hero scenario</h2>
                      <p className="mt-2 text-sm leading-6 text-[#64748b]">
                        Choose the enterprise task, decide whether to force a failure, and launch the live orchestration flow.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] ${
                          activeChaosMode !== "none" ? "bg-[#fff0ed] text-[#b5473d]" : "bg-[#e8f7ef] text-[#18794e]"
                        }`}
                      >
                        {activeChaosMode !== "none" ? "Chaos mode active" : "Stable mode"}
                      </span>
                      <span className="rounded-full bg-[#f3f5fb] px-4 py-2 text-xs text-[#607089]">
                        Active mode: {getFriendlyChaosMode(data?.chaos_status.active_modes[0] ?? activeChaosMode)}
                      </span>
                    </div>
                  </div>

                  <div className="grid gap-3 md:grid-cols-3">
                    {heroJourney.map((item) => (
                      <div key={item.step} className="rounded-[22px] bg-[#fbfcff] p-4">
                        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8d9bb3]">{item.step}</p>
                        <p className="mt-2 text-sm font-semibold text-[#161c2d]">{item.title}</p>
                      </div>
                    ))}
                  </div>

                  <div className="grid gap-4 md:grid-cols-[1fr_240px]">
                    <label className="flex flex-col gap-2">
                      <span className="text-sm font-medium text-[#475569]">Task</span>
                      <input
                        value={task}
                        onChange={(event: ChangeEvent<HTMLInputElement>) => setTask(event.target.value)}
                        className="h-14 rounded-2xl border border-[#e5e7eb] bg-[#fbfcff] px-4 text-base text-[#161c2d] outline-none transition focus:border-[#98a7ff]"
                        placeholder="Describe the enterprise workflow"
                      />
                    </label>

                    <label className="flex flex-col gap-2">
                      <span className="text-sm font-medium text-[#475569]">Forced failure</span>
                      <select
                        value={failureType}
                        onChange={(event: ChangeEvent<HTMLSelectElement>) => setFailureType(event.target.value as FailureType)}
                        className="h-14 rounded-2xl border border-[#e5e7eb] bg-[#fbfcff] px-4 text-base text-[#161c2d] outline-none transition focus:border-[#98a7ff]"
                      >
                        {failureOptions.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="grid gap-3 md:grid-cols-[1.12fr_1fr_1fr_1fr]">
                    <button
                      type="button"
                      onClick={runWorkflow}
                      className="rounded-[26px] bg-[#232056] px-5 py-5 text-left text-white shadow-[0_18px_38px_rgba(35,32,86,0.24)] transition hover:translate-y-[-2px]"
                    >
                      <p className="text-xs uppercase tracking-[0.18em] text-white/60">Primary action</p>
                      <p className="mt-3 text-lg font-semibold">Run workflow</p>
                    </button>
                    {chaosButtons.map((button) => (
                      <button
                        key={button.mode}
                        type="button"
                        onClick={() => injectChaos(button.mode)}
                        className={`rounded-[26px] border px-5 py-5 text-left transition hover:translate-y-[-2px] ${button.tone} ${button.glow}`}
                      >
                        <p className="text-xs uppercase tracking-[0.18em] opacity-80">Chaos action</p>
                        <p className="mt-3 text-lg font-semibold">{button.label}</p>
                      </button>
                    ))}
                  </div>

                  {loading ? <p className="text-sm text-[#3f83c5]">Running agents and refreshing telemetry...</p> : null}
                  {error ? <p className="text-sm text-[#c2410c]">{error}</p> : null}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                {metricData.map((metric) => (
                  <div key={metric.key} className={`rounded-[28px] ${metric.accent} p-5 shadow-[0_14px_40px_rgba(84,102,155,0.08)]`}>
                    <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#61708a]">{metric.label}</p>
                    <p className="mt-4 text-4xl font-semibold tracking-tight text-[#161c2d]">{metric.value}</p>
                  </div>
                ))}

                <div className="rounded-[28px] bg-white p-5 shadow-[0_14px_40px_rgba(84,102,155,0.08)] sm:col-span-2">
                  <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#7d8cab]">What the system is showing</p>
                  <div className="mt-4 grid gap-3 md:grid-cols-3">
                    <div className="rounded-[22px] bg-[#fbfcff] p-4">
                      <p className="text-sm font-semibold text-[#161c2d]">Planner</p>
                      <p className="mt-2 text-sm leading-6 text-[#64748b]">Creates the ordered workflow from the mission prompt.</p>
                    </div>
                    <div className="rounded-[22px] bg-[#fbfcff] p-4">
                      <p className="text-sm font-semibold text-[#161c2d]">Executor + Sentinel</p>
                      <p className="mt-2 text-sm leading-6 text-[#64748b]">Runs steps, catches failures, and retries with fallback logic.</p>
                    </div>
                    <div className="rounded-[22px] bg-[#fbfcff] p-4">
                      <p className="text-sm font-semibold text-[#161c2d]">Audit + Reasoning</p>
                      <p className="mt-2 text-sm leading-6 text-[#64748b]">Shows why decisions were made and what changed after recovery.</p>
                    </div>
                  </div>
                </div>
              </div>
            </section>
            
            <section id="workflow-design" className="grid gap-5 xl:grid-cols-[1.18fr_0.82fr]">
              <div className="rounded-[30px] bg-white p-5 shadow-[0_16px_45px_rgba(84,102,155,0.08)]">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#7d8cab]">Workflow design</p>
                    <h2 className="mt-2 text-2xl font-semibold text-[#161c2d]">Execution graph</h2>
                  </div>
                  <span className="rounded-full bg-[#f3f5fb] px-4 py-2 text-xs text-[#607089]">{data?.steps.length ?? 0} steps</span>
                </div>

                <div className="mt-4 flex flex-wrap gap-3">
                  <span className="rounded-full bg-[#ecfaf3] px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#18794e]">
                    Completed path
                  </span>
                  <span className="rounded-full bg-[#fff7df] px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#8e6503]">
                    Recovered via sentinel
                  </span>
                  <span className="rounded-full bg-[#fff0f5] px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#b42363]">
                    Failed branch
                  </span>
                </div>

                <WorkflowGraph
                  key={`${playbackVersion}-${(data?.execution_log ?? []).map((entry) => `${entry.step}-${entry.status}`).join("|") || (data?.steps ?? []).join("|") || "workflow-preview"}`}
                  steps={data?.steps ?? []}
                  executionLog={data?.execution_log ?? []}
                  workflowGraph={data?.workflow_graph}
                  playbackVersion={playbackVersion}
                />
              </div>

              <div className="rounded-[30px] bg-white p-5 shadow-[0_16px_45px_rgba(84,102,155,0.08)]">
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#7d8cab]">Agent squad</p>
                <h2 className="mt-2 text-2xl font-semibold text-[#161c2d]">Real + virtual orchestration team</h2>
                <p className="mt-3 text-sm leading-7 text-[#64748b]">
                  {totalAgentCount || 8} coordinated agents drive planning, compliance, execution, recovery, monitoring, communication, analytics, and auditability.
                </p>

                <div className="mt-5 space-y-3">
                  {visibleAgents.length ? (
                    visibleAgents.map((agent) => (
                      <div key={agent.name} className="rounded-[24px] border border-[#eef1f7] bg-[#fbfcff] px-5 py-4">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-lg font-semibold text-[#161c2d]">{agent.name}</p>
                            <p className="mt-1 text-sm leading-6 text-[#64748b]">{agent.role}</p>
                          </div>
                          <div className="flex flex-col items-end gap-2">
                            <span
                              className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] ${
                                agent.tier === "real" ? "bg-[#e8efff] text-[#2f55c7]" : "bg-[#f4f1ff] text-[#6c42c1]"
                              }`}
                            >
                              {agent.tier}
                            </span>
                            <span className="rounded-full bg-[#f3f5fb] px-3 py-1 text-xs text-[#5b667a]">{agent.status}</span>
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="rounded-[22px] border border-dashed border-[#dbe2ef] bg-[#fbfcff] p-5 text-sm text-[#64748b]">
                      Agent availability will populate here after the first run.
                    </div>
                  )}
                </div>
              </div>
            </section>

            <section className="grid gap-5 xl:grid-cols-[1.08fr_0.92fr]">
              <div className="rounded-[30px] bg-white p-5 shadow-[0_16px_45px_rgba(84,102,155,0.08)]">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#7d8cab]">Operations ledger</p>
                    <h2 className="mt-2 text-2xl font-semibold text-[#161c2d]">Execution table</h2>
                  </div>
                  <span className="rounded-full bg-[#f4f1ff] px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#5c43b0]">
                    {data?.final_status ?? "idle"}
                  </span>
                </div>

                <div className="mt-5 overflow-hidden rounded-[24px] border border-[#edf0f6]">
                  <div className="grid grid-cols-[1.45fr_0.72fr_1fr_1.15fr] gap-4 bg-[#f8f9ff] px-5 py-4 text-xs font-semibold uppercase tracking-[0.22em] text-[#7d8cab]">
                    <span>Step</span>
                    <span>Status</span>
                    <span>Signal</span>
                    <span>Next best action</span>
                  </div>
                  <div className="divide-y divide-[#edf0f6] bg-white">
                    {data?.execution_log?.length ? (
                      data.execution_log.map((entry, index) => (
                        <div key={`${entry.step}-${index}`} className="grid grid-cols-[1.45fr_0.72fr_1fr_1.15fr] gap-4 px-5 py-4 text-sm">
                          <div>
                            <p className="font-semibold text-[#161c2d]">{entry.step}</p>
                            {"execution_type" in entry.result ? (
                              <p className="mt-1 text-xs uppercase tracking-[0.15em] text-[#7d8cab]">{entry.result.execution_type}</p>
                            ) : null}
                          </div>
                          <div>
                            <span
                              className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] ${
                                entry.status === "completed"
                                  ? "bg-[#dcf5e9] text-[#18794e]"
                                  : entry.status === "recovered"
                                    ? "bg-[#fff2c9] text-[#8e6503]"
                                    : "bg-[#fde3eb] text-[#b42363]"
                              }`}
                            >
                              {entry.status}
                            </span>
                          </div>
                          <div className="text-[#64748b]">{entry.reason || "Healthy"}</div>
                          <div className="text-[#161c2d]">{entry.recovery_action ?? entry.result.log ?? "Continue workflow"}</div>
                        </div>
                      ))
                    ) : (
                      <div className="px-5 py-10 text-sm text-[#64748b]">Execution rows will appear here after the first workflow run.</div>
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-5">
                <section id="reasoning-theater" className="rounded-[30px] bg-white p-5 shadow-[0_16px_45px_rgba(84,102,155,0.08)]">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#7d8cab]">Reasoning theater</p>
                      <h2 className="mt-2 text-2xl font-semibold text-[#161c2d]">How the agents are thinking</h2>
                    </div>
                    <span className="rounded-full bg-[#f3f5fb] px-4 py-2 text-xs text-[#607089]">{visibleReasoning.length} events</span>
                  </div>

                  <p className="mt-3 text-sm leading-7 text-[#64748b]">
                    This is the live decision narrative the judges care about: what each agent noticed, why it acted, and how recovery happened.
                  </p>

                  <div className="mt-5 space-y-4">
                    {visibleReasoning.length ? (
                      visibleReasoning.map((entry, index) => {
                        const formatted = formatReasoningEntry(entry);

                        return (
                        <div key={`${entry.agent}-${index}`} className="reasoning-fade relative pl-6" style={{ animationDelay: `${index * 80}ms` }}>
                          <span className="absolute left-[10px] top-0 h-full w-px bg-[#e6eaf3]" />
                          <span className="absolute left-0 top-5 h-3 w-3 rounded-full bg-[#9ab6ff]" />
                          <div className="rounded-[22px] border border-[#eef1f7] bg-[#fbfcff] p-4">
                            <div className="flex flex-wrap items-start gap-3">
                              <span
                                className={`rounded-full border px-3 py-1 text-xs font-semibold ${reasoningColors[entry.agent] ?? "border-[#e2e8f0] bg-[#eef1f7] text-[#475569]"}`}
                              >
                                {entry.agent}
                              </span>
                              <div className="flex-1">
                                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#7d8cab]">
                                  {formatted.eyebrow}
                                </p>
                                <p className="mt-2 text-base font-semibold text-[#1e293b]">{formatted.title}</p>
                                <p className="mt-2 text-sm leading-7 text-[#475569]">{formatted.detail}</p>
                              </div>
                            </div>
                          </div>
                        </div>
                      )})
                    ) : (
                      <p className="text-sm text-[#64748b]">Reasoning events will appear here after the workflow runs.</p>
                    )}
                  </div>
                </section>

                <section id="audit-ledger" className="rounded-[30px] bg-white p-5 shadow-[0_16px_45px_rgba(84,102,155,0.08)]">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#7d8cab]">Audit ledger</p>
                      <h2 className="mt-2 text-2xl font-semibold text-[#161c2d]">Decision trail</h2>
                    </div>
                    <span className="rounded-full bg-[#f3f5fb] px-4 py-2 text-xs text-[#607089]">{data?.audit_trail.length ?? 0} entries</span>
                  </div>

                  <div className="mt-5 max-h-[360px] space-y-3 overflow-auto pr-1">
                    {data?.audit_trail?.length ? (
                      data.audit_trail.map((entry, index) => (
                        <div key={`${entry.timestamp}-${index}`} className="rounded-[22px] border border-[#eef1f7] bg-[#fbfcff] p-4">
                          <div className="flex items-center justify-between gap-3">
                            <p className="text-sm font-semibold text-[#161c2d]">{entry.decision}</p>
                            <span className="rounded-full bg-[#f3f5fb] px-3 py-1 text-xs text-[#64748b]">{entry.timestamp}</span>
                          </div>
                          <p className="mt-2 text-sm text-[#64748b]">Reason: {entry.reason}</p>
                          <p className="mt-2 text-sm text-[#18794e]">Outcome: {entry.outcome}</p>
                        </div>
                      ))
                    ) : (
                      <p className="text-sm text-[#64748b]">Audit entries will appear here after a run.</p>
                    )}
                  </div>
                </section>
              </div>
            </section>
          </div>
        </section>
      </div>
    </main>
  );
}
