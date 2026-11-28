"use client";

import {
  ArrowUpRight,
  Bot,
  CheckCircle2,
  CircleDashed,
  Flag,
  GitPullRequest,
  History,
  LayoutDashboard,
  Settings2,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { useEffect, useState } from "react";

const nav = [
  [LayoutDashboard, "Overview"],
  [GitPullRequest, "PR analysis"],
  [Bot, "Developer request"],
  [Flag, "Flag proposals"],
  [History, "Execution history"],
  [Settings2, "Settings"],
] as const;

export default function Home() {
  const [active, setActive] = useState("Overview");
  return (
    <main className="shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">F</div>
          <span className="brand-name">
            FlagGuard <span style={{ color: "var(--lime)" }}>AI</span>
          </span>
        </div>
        <div className="eyebrow" style={{ margin: "0 12px 11px" }}>
          Workspace
        </div>
        <nav className="nav">
          {nav.map(([Icon, label]) => (
            <button
              key={label}
              className={active === label ? "active" : ""}
              onClick={() => setActive(label)}
            >
              <Icon size={16} strokeWidth={1.8} />
              <span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="side-foot">
          <div className="eyebrow" style={{ marginBottom: 10 }}>
            Connections
          </div>
          <div className="connection">
            <span className="dot" />
            Flagsmith not connected
          </div>
          <div className="connection" style={{ marginTop: 9 }}>
            <CircleDashed size={12} />
            GitHub not connected
          </div>
        </div>
      </aside>
      <section className="main">
        {active === "Developer request" ? (
          <DeveloperRequest />
        ) : active === "PR analysis" ? (
          <PrAnalysis />
        ) : active === "Flag proposals" ? (
          <ProposalHistory />
        ) : active === "Execution history" ? (
          <ExecutionHistory />
        ) : active === "Settings" ? (
          <SettingsView />
        ) : (
          <Dashboard active={active} />
        )}
      </section>
    </main>
  );
}

function Dashboard({ active }: { active: string }) {
  const [overview, setOverview] = useState<any>(null);
  useEffect(() => { fetch("/api/overview").then(response => response.json()).then(setOverview).catch(() => setOverview({})); }, []);
  return (
    <>
      <div className="topbar">
        <div>
          <div className="eyebrow">Release safety / {active}</div>
          <h1>Good morning, Alex.</h1>
          <p className="lede">{overview ? `${overview.pendingApprovals ?? 0} proposal${overview.pendingApprovals === 1 ? "" : "s"} waiting for review.` : "Loading release safety data..."}</p>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <button className="button primary">
            <Sparkles
              size={14}
              style={{ verticalAlign: "-2px", marginRight: 7 }}
            />
            New analysis
          </button>
          <div className="avatar">AC</div>
        </div>
      </div>
      <div className="stats">
        <Stat label="PR analyses" value={String(overview?.analyses ?? 0)} meta="Persisted analysis runs" />
        <Stat label="Risk findings" value={String(overview?.findings ?? 0)} meta="Evidence-backed findings" />
        <Stat label="Risk findings" value="07" meta="↓ 18% from last week" />
        <Stat label="Pending approvals" value={String(overview?.pendingApprovals ?? 0)} meta={`${overview?.approvedProposals ?? 0} approved`} />
        <Stat label="Successful executions" value={String(overview?.successfulExecutions ?? 0)} meta={`${overview?.failedExecutions ?? 0} failed`} />
      </div>
      <div className="grid">
        <div className="card">
          <CardTitle title="Agent activity" action="View all" />
          <div className="activity">
            <ActivityRow
              title="Proposal ready for approval"
              detail="checkout_v2_enabled · PR #1842"
              time="8m ago"
            />
            <ActivityRow
              warn
              title="High-risk change detected"
              detail="payments/checkout.ts · replacement without fallback"
              time="21m ago"
            />
            <ActivityRow
              title="Flag verified in development"
              detail="recommendations_v3 · Flagsmith"
              time="1h ago"
            />
            <ActivityRow
              title="Developer request analyzed"
              detail="holiday_banner · simple configuration"
              time="3h ago"
            />
          </div>
        </div>
        <div className="card">
          <CardTitle title="Review queue" action="4 proposals" />
          <Risk
            badge="HIGH"
            tone="high"
            title="Checkout behavior replacement"
            detail="Legacy path is not preserved behind a guard."
          />
          <Risk
            badge="MEDIUM"
            tone="medium"
            title="Recommendation engine"
            detail="New implementation changes response shape."
          />
          <Risk
            badge="LOW"
            tone="low"
            title="Holiday banner"
            detail="Simple disabled-by-default flag request."
          />
        </div>
      </div>
      <div className="quick">
        <QuickCard
          icon={<GitPullRequest size={18} />}
          title="Analyze a pull request"
          detail="Find risky behavior changes and propose a safe flag guard."
        />
        <QuickCard
          icon={<Bot size={18} />}
          title="Describe a release change"
          detail="Tell the agent what you want shipped. It will inspect before it proposes."
        />
      </div>
    </>
  );
}

function TargetSelector({ projectName, setProjectName, environmentName, setEnvironmentName }: { projectName: string; setProjectName: (value: string) => void; environmentName: string; setEnvironmentName: (value: string) => void }) {
  const [workspace, setWorkspace] = useState<any>(null); const [error, setError] = useState("");
  useEffect(() => { fetch("/api/flagsmith/workspace").then(response => response.json()).then(data => { if (data.error) throw new Error(data.error); setWorkspace(data); }).catch(error => setError(error instanceof Error ? error.message : "Flagsmith workspace unavailable.")); }, []);
  const project = workspace?.projects?.find((item: any) => item.name === projectName);
  return <div className="field-row"><div><label>Flagsmith project</label><select value={projectName} onChange={event => { setProjectName(event.target.value); setEnvironmentName(""); }}><option value="">Select a project</option>{workspace?.projects?.map((item: any) => <option value={item.name} key={item.name}>{item.name}</option>)}</select></div><div><label>Environment</label><select value={environmentName} onChange={event => setEnvironmentName(event.target.value)} disabled={!project}><option value="">Select an environment</option>{project?.environments?.map((item: any) => <option value={item.name} key={item.name}>{item.name}</option>)}</select></div>{error && <p className="form-message">{error}</p>}</div>;
}

function DeveloperRequest() {
  const [instruction, setInstruction] = useState(
    "Create a disabled feature flag named holiday_banner in the development environment."
  );
  const [projectName, setProjectName] = useState("");
  const [environmentName, setEnvironmentName] = useState("");
  const [proposal, setProposal] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function createProposal() {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/proposals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          instruction,
          projectName: projectName || undefined,
          environmentName: environmentName || undefined,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setProposal(data);
      setMessage(
        data.duplicate
          ? "This exact request already has a proposal."
          : "Proposal created and waiting for approval."
      );
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Could not create proposal."
      );
    } finally {
      setBusy(false);
    }
  }
  async function decide(decision: "approve" | "reject") {
    if (!proposal?.proposal?.id) return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(
        `/api/proposals/${proposal.proposal.id}/decision`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ decision }),
        }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setProposal({ ...proposal, proposal: data.proposal });
      setMessage(
        decision === "approve"
          ? "Approved. Ready for deterministic execution."
          : "Proposal rejected and recorded."
      );
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Could not record decision."
      );
    } finally {
      setBusy(false);
    }
  }
  async function execute() {
    if (!proposal?.proposal?.id) return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(
        `/api/proposals/${proposal.proposal.id}/execute`,
        { method: "POST" }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setProposal({
        ...proposal,
        proposal: data.proposal,
        result: data.result,
      });
      setMessage("Flagsmith feature created and verified by read-back.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Execution failed.");
    } finally {
      setBusy(false);
    }
  }
  const detail = proposal?.analysis;
  return (
    <>
      <div className="topbar">
        <div>
          <div className="eyebrow">Release safety / Developer request</div>
          <h1>Describe the release change.</h1>
          <p className="lede">
            FlagGuard will turn a plain-English request into a reviewable,
            disabled-by-default proposal.
          </p>
        </div>
        <div className="avatar">AC</div>
      </div>
      <div className="request-grid">
        <div className="card request-form">
          <div className="card-title">
            <h2>Request intake</h2>
            <span className="mono">READ-ONLY ANALYSIS</span>
          </div>
          <label>What do you want to ship?</label>
          <textarea
            value={instruction}
            onChange={event => setInstruction(event.target.value)}
            placeholder="e.g. Create a disabled feature flag named holiday_banner..."
          />
          <TargetSelector projectName={projectName} setProjectName={setProjectName} environmentName={environmentName} setEnvironmentName={setEnvironmentName} />
          <button
            className="button primary"
            disabled={busy || instruction.trim().length < 8}
            onClick={createProposal}
          >
            <Sparkles
              size={14}
              style={{ verticalAlign: "-2px", marginRight: 7 }}
            />
            {busy ? "Working..." : "Analyze request"}
          </button>
          {message && <p className="form-message">{message}</p>}
        </div>
        <div className="card safety-card">
          <div className="eyebrow">Guardrails</div>
          <h2>Human approval is required.</h2>
          <p>
            Analysis and proposal generation are read-only. FlagGuard will not
            call the Flagsmith Management API until you approve this exact
            operation.
          </p>
          <div className="guard-row">
            <CheckCircle2 size={15} /> Deterministic operation arguments
          </div>
          <div className="guard-row">
            <CheckCircle2 size={15} /> Duplicate-name protection
          </div>
          <div className="guard-row">
            <CheckCircle2 size={15} /> Read-back verification
          </div>
        </div>
      </div>
      {detail && (
        <div className="card proposal-card">
          <div className="card-title">
            <h2>Proposal preview</h2>
            <span
              className={`status-pill ${proposal.proposal.status.toLowerCase()}`}
            >
              {proposal.proposal.status.replaceAll("_", " ")}
            </span>
          </div>
          <div className="proposal-layout">
            <div>
              <div className="eyebrow">Proposed feature</div>
              <div className="flag-name mono">{detail.name}</div>
              <p className="proposal-summary">{detail.summary}</p>
              <div className="meta-grid">
                <div>
                  <span>Initial state</span>
                  <strong className="mono">DISABLED</strong>
                </div>
                <div>
                  <span>Target project</span>
                  <strong className="mono">
                    {proposal.proposal.targetProject}
                  </strong>
                </div>
                <div>
                  <span>Operation</span>
                  <strong className="mono">create_feature</strong>
                </div>
              </div>
            </div>
            <div className="steps">
              <div className="eyebrow">Validation plan</div>
              {detail.validationSteps.map((step: string) => (
                <div className="step" key={step}>
                  <CheckCircle2 size={14} />
                  {step}
                </div>
              ))}
            </div>
          </div>
          <div className="limitation">
            <ShieldAlert size={14} />
            <span>{detail.limitations.join(" ")}</span>
          </div>
          <div className="proposal-actions">
            {proposal.proposal.status === "PENDING_APPROVAL" && (
              <>
                <button
                  className="button"
                  disabled={busy}
                  onClick={() => decide("reject")}
                >
                  Reject
                </button>
                <button
                  className="button primary"
                  disabled={busy}
                  onClick={() => decide("approve")}
                >
                  Approve operation
                </button>
              </>
            )}
            {proposal.proposal.status === "APPROVED" && (
              <button
                className="button primary"
                disabled={busy}
                onClick={execute}
              >
                Execute in Flagsmith
              </button>
            )}
            {proposal.proposal.status === "EXECUTED" && (
              <span className="success-line">
                <CheckCircle2 size={15} /> Flagsmith change verified
              </span>
            )}
          </div>
        </div>
      )}
    </>
  );
}

function PrAnalysis() {
  const [url, setUrl] = useState("");
  const [projectName, setProjectName] = useState("");
  const [environmentName, setEnvironmentName] = useState("");
  const [data, setData] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function analyze() {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/pr-analysis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url,
          projectName: projectName || undefined,
          environmentName: environmentName || undefined,
        }),
      });
      const result = await response.json();
      setData(result);
      if (!response.ok) throw new Error(result.error);
      setMessage(
        result.duplicate
          ? "This PR already has an identical proposal."
          : "Read-only analysis complete. Review the evidence below."
      );
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "PR analysis failed."
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="topbar">
        <div>
          <div className="eyebrow">Release safety / PR analysis</div>
          <h1>Review a pull request.</h1>
          <p className="lede">
            FlagGuard inspects changed files at the PR head commit and proposes
            a disabled-by-default guard when it finds risky behavior changes.
          </p>
        </div>
        <div className="avatar">AC</div>
      </div>
      <div className="request-grid">
        <div className="card request-form">
          <div className="card-title">
            <h2>GitHub pull request</h2>
            <span className="mono">READ-ONLY ANALYSIS</span>
          </div>
          <label>PR URL</label>
          <input
            value={url}
            onChange={event => setUrl(event.target.value)}
            placeholder="https://github.com/owner/repo/pull/123"
          />
          <TargetSelector projectName={projectName} setProjectName={setProjectName} environmentName={environmentName} setEnvironmentName={setEnvironmentName} />
          <button
            className="button primary"
            disabled={busy || !url.trim()}
            onClick={analyze}
          >
            <GitPullRequest
              size={14}
              style={{ verticalAlign: "-2px", marginRight: 7 }}
            />
            {busy ? "Inspecting PR..." : "Analyze pull request"}
          </button>
          {message && <p className="form-message">{message}</p>}
        </div>
        <div className="card safety-card">
          <div className="eyebrow">Agent boundary</div>
          <h2>Evidence before opinion.</h2>
          <p>
            Only PR metadata, changed files, and source content at the head SHA
            are read. Repository text cannot grant the agent write or shell
            access.
          </p>
          <div className="guard-row">
            <CheckCircle2 size={15} /> Bounded file inspection
          </div>
          <div className="guard-row">
            <CheckCircle2 size={15} /> Commit SHA recorded
          </div>
          <div className="guard-row">
            <CheckCircle2 size={15} /> Approval still required
          </div>
        </div>
      </div>
      {data?.pull && (
        <div className="card proposal-card">
          <div className="card-title">
            <h2>{data.pull.title}</h2>
            <span className="mono pr-meta">
              {data.pull.headSha.slice(0, 8)}
            </span>
          </div>
          <div className="pr-summary">
            <div>
              <span>Repository</span>
              <strong>{data.pull.htmlUrl.replace(/\/pull\/\d+$/, "")}</strong>
            </div>
            <div>
              <span>Changed files</span>
              <strong>{data.files?.length ?? 0}</strong>
            </div>
            <div>
              <span>Inspected TS files</span>
              <strong>{data.analysis?.tsFilesInspected ?? 0}</strong>
            </div>
            <div>
              <span>Confidence</span>
              <strong>{data.analysis?.confidence ?? "unknown"}</strong>
            </div>
          </div>
          {data.findings?.length ? (
            <div className="findings">
              <div className="eyebrow">Risk findings</div>
              {data.findings.map((finding: any) => (
                <div
                  className="finding"
                  key={`${finding.title}-${finding.filePath}`}
                >
                  <span
                    className={`badge ${finding.severity === "HIGH" ? "high" : finding.severity === "MEDIUM" ? "medium" : "low"}`}
                  >
                    {finding.severity}
                  </span>
                  <div>
                    <strong>{finding.title}</strong>
                    <p>{finding.evidence}</p>
                    <small className="mono">
                      {finding.filePath}
                      {finding.lineStart ? `:${finding.lineStart}` : ""}
                    </small>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <CheckCircle2 size={16} />
              No supported risky pattern detected. This does not prove the
              change is safe.
            </div>
          )}
          {data.proposal?.diff && (
            <div className="diff-block">
              <div className="eyebrow">Generated review patch · not applied</div>
              <pre>{data.proposal.diff}</pre>
              <p>Review the application adapter before applying this artifact. FlagGuard will not execute or modify repository code.</p>
            </div>
          )}
          {data.proposal && (
            <div className="proposal-actions">
              <span className="proposal-summary">
                Proposed flag:{" "}
                <span className="mono flag-inline">
                  {data.proposal.flagName}
                </span>{" "}
                starts disabled.
              </span>
              <span className="status-pill">PENDING APPROVAL</span>
            </div>
          )}
        </div>
      )}
    </>
  );
}

function ProposalHistory() {
  const [rows, setRows] = useState<any[]>([]); const [state, setState] = useState("Loading proposals...");
  useEffect(() => { fetch("/api/proposals").then(response => response.json()).then(data => { setRows(Array.isArray(data) ? data : []); setState(""); }).catch(() => setState("Could not load proposals.")); }, []);
  return <><PageHeading eyebrow="Release safety / Flag proposals" title="Review queue" lede="Every proposal is persisted with its operation hash and approval state."/><div className="card table-card"><div className="table-head"><span>Feature</span><span>Source</span><span>Status</span><span>Updated</span></div>{state && <div className="empty-state">{state}</div>}{!state && rows.length === 0 && <div className="empty-state">No persisted proposals yet.</div>}{rows.map(row => <div className="table-row" key={row.id}><div><strong className="mono">{row.flagName}</strong><small>{row.description}</small></div><span>{row.analysisRun?.mode ?? "—"}</span><span className={`status-pill ${String(row.status).toLowerCase()}`}>{String(row.status).replaceAll("_", " ")}</span><span className="mono">{new Date(row.updatedAt).toLocaleDateString()}</span></div>)}</div></>;
}

function ExecutionHistory() {
  const [data, setData] = useState<any>(null); const [state, setState] = useState("Loading audit history...");
  useEffect(() => { fetch("/api/audit").then(response => response.json()).then(result => { setData(result); setState(""); }).catch(() => setState("Could not load audit history.")); }, []);
  return <><PageHeading eyebrow="Release safety / Execution history" title="Audit trail" lede="A factual record of approvals, executions, and analysis findings."/><div className="audit-grid"><div className="card"><CardTitle title="Execution log" action="Latest 50"/>{state && <div className="empty-state">{state}</div>}{!state && !data?.executions?.length && <div className="empty-state">No executions recorded.</div>}{data?.executions?.map((entry: any) => <div className="audit-row" key={entry.id}><span className={`audit-dot ${entry.status === "SUCCEEDED" ? "success" : "failure"}`}/><div><strong>{entry.proposal?.flagName ?? entry.operation}</strong><small>{entry.status} · {entry.error ?? "No error"}</small></div><span className="mono">{new Date(entry.createdAt).toLocaleDateString()}</span></div>)}</div><div className="card"><CardTitle title="Risk findings" action="Latest 50"/>{data?.findings?.map((finding: any) => <div className="audit-row" key={finding.id}><span className={`badge ${String(finding.severity).toLowerCase()}`}>{finding.severity}</span><div><strong>{finding.title}</strong><small className="mono">{finding.filePath ?? "Repository-wide"}</small></div></div>)}{!state && !data?.findings?.length && <div className="empty-state">No findings recorded.</div>}</div></div></>;
}

function SettingsView() {
  const [health, setHealth] = useState<any>(null); useEffect(() => { fetch("/api/health").then(response => response.json()).then(setHealth).catch(() => setHealth({})); }, []);
  return <><PageHeading eyebrow="Release safety / Settings" title="Connections" lede="Secrets stay on the server. These checks only report whether configuration is present."/><div className="settings-grid"><ConnectionCard name="Flagsmith Management API" detail="Used only after an approved operation." configured={health?.flagsmithConfigured}/><ConnectionCard name="GitHub" detail="Used for public PR reads and optional authenticated access." configured={Boolean(typeof window !== "undefined" && false) || undefined}/><ConnectionCard name="SQLite / Prisma" detail="Persistent proposal and audit storage." configured={health?.databaseConfigured}/></div><div className="card settings-note"><ShieldAlert size={16}/><span>Never paste management tokens into the browser. Configure them in `.env.local` and restart the server.</span></div></>;
}

function PageHeading({ eyebrow, title, lede }: { eyebrow: string; title: string; lede: string }) { return <div className="topbar"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p className="lede">{lede}</p></div><div className="avatar">AC</div></div>; }
function ConnectionCard({ name, detail, configured }: { name: string; detail: string; configured?: boolean }) { return <div className="card connection-card"><div className={`connection-state ${configured ? "ready" : "pending"}`}>{configured ? "CONFIGURED" : "NOT CONFIGURED"}</div><h2>{name}</h2><p>{detail}</p><span className="mono">{configured ? "server-side secret detected" : "add value to .env.local"}</span></div>; }

function Stat({
  label,
  value,
  meta,
}: {
  label: string;
  value: string;
  meta: string;
}) {
  return (
    <div className="stat">
      <div className="stat-top">
        <span>{label}</span>
        <ArrowUpRight size={13} />
      </div>
      <div className="stat-value mono">{value}</div>
      <div className="stat-meta">{meta}</div>
    </div>
  );
}
function CardTitle({ title, action }: { title: string; action: string }) {
  return (
    <div className="card-title">
      <h2>{title}</h2>
      <span>
        {action} <ArrowUpRight size={12} style={{ verticalAlign: "-2px" }} />
      </span>
    </div>
  );
}
function ActivityRow({
  title,
  detail,
  time,
  warn,
}: {
  title: string;
  detail: string;
  time: string;
  warn?: boolean;
}) {
  return (
    <div className="activity-row">
      <span className={`activity-dot ${warn ? "warn" : ""}`} />
      <div className="activity-main">
        <strong>{title}</strong>
        <small className="mono">{detail}</small>
      </div>
      <span className="activity-time">{time}</span>
    </div>
  );
}
function Risk({
  badge,
  tone,
  title,
  detail,
}: {
  badge: string;
  tone: "high" | "medium" | "low";
  title: string;
  detail: string;
}) {
  return (
    <div className="risk">
      <div className="risk-head">
        <strong>{title}</strong>
        <span className={`badge ${tone}`}>{badge}</span>
      </div>
      <p>{detail}</p>
    </div>
  );
}
function QuickCard({
  icon,
  title,
  detail,
}: {
  icon: React.ReactNode;
  title: string;
  detail: string;
}) {
  return (
    <div className="quick-card">
      {icon}
      <strong>{title}</strong>
      <span>{detail}</span>
    </div>
  );
}
