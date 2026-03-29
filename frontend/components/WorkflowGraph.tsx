import { useEffect, useMemo, useState } from "react";

type WorkflowLog = {
  step: string;
  status: string;
};

type WorkflowGraphProps = {
  steps: string[];
  executionLog: WorkflowLog[];
  workflowGraph?: {
    nodes: Array<{ id: string; label: string; status: string }>;
    edges: Array<{ source: string; target: string }>;
  };
  playbackVersion: number;
};

const statusTheme: Record<
  string,
  {
    card: string;
    pill: string;
    caption: string;
  }
> = {
  completed: {
    card: "border-[#cdeedb] bg-[linear-gradient(180deg,#fbfffd_0%,#ecfaf3_100%)] text-[#145c43] shadow-[0_18px_42px_rgba(24,121,78,0.10)]",
    pill: "bg-[#dcf5e9] text-[#18794e]",
    caption: "Executed within policy guardrails",
  },
  recovered: {
    card: "border-[#f2d28e] bg-[linear-gradient(180deg,#fffdf5_0%,#fff7df_100%)] text-[#805700] shadow-[0_18px_42px_rgba(196,145,0,0.12)]",
    pill: "bg-[#fff2c9] text-[#8e6503]",
    caption: "Recovered through fallback logic",
  },
  failed: {
    card: "border-[#f3c6d4] bg-[linear-gradient(180deg,#fff9fb_0%,#fff0f5_100%)] text-[#8f1d52] shadow-[0_18px_42px_rgba(180,35,99,0.10)]",
    pill: "bg-[#fde3eb] text-[#b42363]",
    caption: "Escalated after failure detection",
  },
  idle: {
    card: "border-[#dfe5f0] bg-[linear-gradient(180deg,#ffffff_0%,#f8faff_100%)] text-[#334155] shadow-[0_18px_42px_rgba(100,116,139,0.08)]",
    pill: "bg-[#edf2f7] text-[#64748b]",
    caption: "Queued and waiting for execution",
  },
  active: {
    card: "border-[#b7dcff] bg-[linear-gradient(180deg,#ffffff_0%,#eef8ff_100%)] text-[#0f3f67] shadow-[0_22px_50px_rgba(48,116,191,0.16)] ring-2 ring-[#d8ebff]",
    pill: "bg-[#dff0ff] text-[#1566a8]",
    caption: "Live execution in progress",
  },
};

export default function WorkflowGraph({ steps, executionLog, workflowGraph, playbackVersion }: WorkflowGraphProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const playbackKey = executionLog.map((entry) => `${entry.step}-${entry.status}`).join("|") || steps.join("|");

  const fallbackNodes = [
    { id: "Identify vendor", label: "Identify vendor", status: "idle" },
    { id: "Initiate onboarding package", label: "Initiate onboarding package", status: "idle" },
    { id: "Prepare compliance dossier", label: "Prepare compliance dossier", status: "idle" },
    { id: "Review compliance requirements", label: "Review compliance requirements", status: "idle" },
  ];

  const orderedNodes = workflowGraph?.nodes?.length
    ? workflowGraph.nodes
    : steps.length
      ? steps.map((step) => ({
          id: step,
          label: step,
          status: executionLog.find((entry) => entry.step === step)?.status ?? "idle",
        }))
      : fallbackNodes;

  const visualNodes = useMemo(
    () =>
      orderedNodes.map((node, index) => {
        const actualStatus = node.status ?? "idle";

        if (activeIndex === null) {
          return {
            ...node,
            visualStatus: actualStatus,
          };
        }

        if (index < activeIndex) {
          return {
            ...node,
            visualStatus: actualStatus === "idle" ? "completed" : actualStatus,
          };
        }

        if (index === activeIndex) {
          if (actualStatus === "failed" || actualStatus === "recovered") {
            return { ...node, visualStatus: actualStatus };
          }

          return { ...node, visualStatus: "active" };
        }

        return { ...node, visualStatus: "idle" };
      }),
    [activeIndex, orderedNodes],
  );

  useEffect(() => {
    if (playbackVersion === 0 || orderedNodes.length === 0) {
      return;
    }

    const starter = window.setTimeout(() => {
      setActiveIndex(0);
    }, 40);

    const timer = window.setInterval(() => {
      setActiveIndex((current) => {
        if (current === null) {
          return 0;
        }

        if (current >= orderedNodes.length - 1) {
          window.clearInterval(timer);
          return null;
        }

        return current + 1;
      });
    }, 1200);

    return () => {
      window.clearTimeout(starter);
      window.clearInterval(timer);
    };
  }, [orderedNodes.length, playbackKey, playbackVersion]);

  const activeNode = activeIndex === null ? null : visualNodes[activeIndex];
  const activeTheme = statusTheme[activeNode?.visualStatus ?? "idle"] ?? statusTheme.idle;

  return (
    <div className="mt-6 overflow-hidden rounded-[30px] border border-[#edf0f6] bg-[linear-gradient(180deg,#fcfdff_0%,#f5f8ff_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]">
      <div className="border-b border-[#edf0f6] px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7d8cab]">Flow map</p>
            <p className="mt-2 text-sm leading-6 text-[#64748b]">
              The workflow plays back one live stage at a time so judges can see how the system progresses.
            </p>
          </div>
          <span className="rounded-full bg-white px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#607089] shadow-sm">
            Live execution path
          </span>
        </div>
      </div>

      <div className="px-6 py-8">
        <div className="rounded-[26px] border border-[#e8edf6] bg-white/85 px-5 py-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#7d8cab]">Now playing</p>
              <p className="mt-2 text-lg font-semibold text-[#161c2d]">
                {activeIndex === null ? "Playback idle" : activeNode?.label ?? "Waiting for workflow"}
              </p>
            </div>
            <span className={`rounded-full px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] ${activeTheme.pill}`}>
              {activeIndex === null ? "Ready" : activeNode?.visualStatus === "active" ? "Running now" : activeNode?.visualStatus ?? "idle"}
            </span>
          </div>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visualNodes.map((node, index) => {
            const theme = statusTheme[node.visualStatus] ?? statusTheme.idle;

            return (
              <article key={node.id} className={`min-h-[214px] rounded-[28px] border p-5 transition ${theme.card}`}>
                <div className="flex items-center justify-between gap-3">
                  <div className={`flex h-11 w-11 items-center justify-center rounded-2xl ${theme.pill} text-sm font-semibold`}>
                    {String(index + 1).padStart(2, "0")}
                  </div>
                  <span className={`rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] ${theme.pill}`}>
                    {node.visualStatus === "active" ? "running" : node.visualStatus}
                  </span>
                </div>

                <div className="mt-5">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.24em] opacity-65">Step {index + 1}</p>
                  <h3 className="mt-3 text-[20px] font-semibold leading-8">{node.label}</h3>
                </div>

                <div className="mt-6 border-t border-black/5 pt-4">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] opacity-55">Execution signal</p>
                  <p className="mt-2 text-sm leading-6 opacity-85">{theme.caption}</p>
                </div>

                <div className="mt-5">
                  <div className="h-[5px] rounded-full bg-white/70">
                    <div
                      className={`h-full rounded-full ${
                        node.visualStatus === "failed"
                          ? "bg-[#ee5b86]"
                          : node.visualStatus === "recovered"
                            ? "bg-[#f2bc31]"
                            : node.visualStatus === "active"
                              ? "bg-[#4ca8ff]"
                              : node.visualStatus === "completed"
                                ? "bg-[#8dd9b0]"
                                : "bg-[#cbd5e1]"
                      }`}
                      style={{ width: node.visualStatus === "idle" ? "32%" : node.visualStatus === "active" ? "72%" : "100%" }}
                    />
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {visualNodes.map((node, index) => {
            const theme = statusTheme[node.visualStatus] ?? statusTheme.idle;

            return (
              <div key={`${node.id}-mini`} className="rounded-[20px] border border-[#e8edf6] bg-white px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#8b98b0]">Step {index + 1}</p>
                  <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] ${theme.pill}`}>
                    {node.visualStatus === "active" ? "live" : node.visualStatus}
                  </span>
                </div>
                <p className="mt-3 text-sm font-medium text-[#334155]">{node.label}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
