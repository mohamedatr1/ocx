import { Argument, Flag } from "effect/cli"
import { Schema } from "effect"
import { Spec } from "../framework/spec"

const json = Flag.Boolean("json").pipe(Flag.withDescription("Output machine-readable JSON"), Flag.withDefault(false))
const yes = Flag.Boolean("yes").pipe(Flag.withAlias("y"), Flag.withDescription("Skip confirmation prompts"), Flag.withDefault(false))

const Doctor = Spec.make("doctor", {
  description: "Diagnose the OCX installation, storage, voice, index, memory and security status",
  params: {
    full: Flag.Boolean("full").pipe(Flag.withDescription("Run deeper database and security checks"), Flag.withDefault(false)),
    json,
  },
})

const Version = Spec.make("version", {
  description: "Show OCX, upstream, build and platform versions",
  params: { json },
})

const Update = Spec.make("update", {
  description: "Check for, stage, activate or roll back an OCX update",
  params: {
    check: Flag.Boolean("check").pipe(Flag.withDescription("Check the update channel without downloading"), Flag.withDefault(false)),
    stage: Flag.Boolean("stage").pipe(Flag.withDescription("Download and verify the update without activating it"), Flag.withDefault(false)),
    rollback: Flag.Boolean("rollback").pipe(Flag.withDescription("Restore the previous OCX executable"), Flag.withDefault(false)),
    yes,
    json,
  },
})

const Upstream = Spec.make("upstream", {
  description: "Inspect the pinned upstream baseline (read-only)",
  commands: [
    Spec.make("status", { description: "Compare the checkout with upstream.lock", params: { json } }),
    Spec.make("check", { description: "Query the upstream repository for newer release tags", params: { json } }),
    Spec.make("changelog", {
      description: "Show local commits since the pinned upstream commit",
      params: { limit: Flag.Int("limit").pipe(Flag.withDefault(50)), json },
    }),
  ],
})

const Voice = Spec.make("voice", {
  description: "Local voice input and optional speech output",
  commands: [
    Spec.make("setup", {
      description: "Download verified local speech and VAD models and record engine settings",
      params: {
        model: Flag.Literals("model", ["tiny", "base", "small", "arabic-dialectal"]).pipe(Flag.withDefault("base")),
        profile: Flag.Literals("profile", ["lightweight", "balanced", "high_accuracy", "arabic_dialectal", "custom"]).pipe(
          Flag.withDescription("Hardware-oriented model profile; overrides --model unless custom"),
          Flag.optional,
        ),
        engine: Flag.String("engine").pipe(Flag.withDescription("Path to an existing whisper.cpp CLI"), Flag.optional),
        yes,
        json,
      },
    }),
    Spec.make("status", { description: "Show voice engine, model, recorder and readiness", params: { json } }),
    Spec.make("config", { description: "Show effective voice configuration and hardware recommendation", params: { json } }),
    Spec.make("profiles", { description: "List hardware-oriented voice profiles", params: { json } }),
    Spec.make("devices", { description: "List available audio input devices", params: { json } }),
    Spec.make("models", { description: "List known and installed local speech models", params: { json } }),
    Spec.make("vad", {
      description: "Download or verify the pinned local VAD model",
      params: { yes, json },
    }),
    Spec.make("remove-model", {
      description: "Delete a downloaded local speech model",
      params: { id: Flag.String("id").pipe(Flag.withDescription("tiny, base or small")), yes, json },
    }),
    Spec.make("dictate", {
      description: "Record from the microphone, transcribe locally, preview and confirm",
      params: {
        seconds: Flag.Int("seconds").pipe(Flag.withSchema(Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: 3600 }))), Flag.withDefault(10)),
        device: Flag.String("device").pipe(Flag.withDescription("Platform-specific audio device id/name"), Flag.optional),
        language: Flag.String("language").pipe(
          Flag.withDescription("Whisper language code/name, or auto"),
          Flag.withDefault("auto"),
        ),
        model: Flag.String("model").pipe(Flag.withDescription("Installed model id"), Flag.optional),
        keepAudio: Flag.Boolean("keep-audio").pipe(Flag.withDescription("Retain the recording in the OCX voice directory"), Flag.withDefault(false)),
        json,
        yes,
      },
    }),
    Spec.make("transcribe", {
      description: "Transcribe an existing audio file locally (no microphone)",
      params: {
        file: Flag.String("file").pipe(Flag.withDescription("Audio file (WAV, or any format ffmpeg can read)"), Flag.optional),
        language: Flag.String("language").pipe(
          Flag.withDescription("Whisper language code/name, or auto"),
          Flag.withDefault("auto"),
        ),
        model: Flag.String("model").pipe(Flag.optional),
        json,
      },
    }),
    Spec.make("speak", {
      description: "Speak text with an optional local Piper voice",
      params: {
        text: Argument.String("text").pipe(Argument.withDescription("Text to speak"), Argument.variadic({ min: 0 })),
        file: Flag.String("file").pipe(Flag.withDescription("Read text from a file"), Flag.optional),
        noPlay: Flag.Boolean("no-play").pipe(Flag.withDescription("Write the audio file without playing it"), Flag.withDefault(false)),
        json,
      },
    }),
    Spec.make("diagnose", {
      description: "Record a short sample, report input quality and transcribe it",
      params: {
        seconds: Flag.Int("seconds").pipe(Flag.withDefault(5)),
        device: Flag.String("device").pipe(Flag.withDescription("Platform-specific audio device id/name"), Flag.optional),
        language: Flag.String("language").pipe(Flag.withDescription("Whisper language code/name, or auto"), Flag.withDefault("auto")),
        model: Flag.String("model").pipe(Flag.optional),
        keepAudio: Flag.Boolean("keep-audio").pipe(Flag.withDescription("Retain the diagnostic recording"), Flag.withDefault(false)),
        json,
      },
    }),
    Spec.make("benchmark", {
      description: "Measure local transcription WER, CER, identifier accuracy and latency",
      params: {
        manifest: Flag.String("manifest").pipe(Flag.withDescription("JSON manifest of audio files and reference transcripts")),
        limit: Flag.Int("limit").pipe(Flag.withDescription("Limit the number of samples"), Flag.optional),
        model: Flag.String("model").pipe(Flag.withDescription("Installed model id"), Flag.optional),
        report: Flag.String("report").pipe(Flag.withDescription("Write the JSON report to a file"), Flag.optional),
        json,
      },
    }),
    Spec.make("clean", {
      description: "Remove retained recordings and temporary voice files",
      params: { yes, json },
    }),
  ],
})

const Index = Spec.make("index", {
  description: "Local incremental project index",
  commands: [
    Spec.make("build", {
      description: "Build the project index from scratch",
      params: { json },
    }),
    Spec.make("update", {
      description: "Incrementally update the project index",
      params: { json },
    }),
    Spec.make("status", { description: "Show index coverage and size", params: { json } }),
    Spec.make("search", {
      description: "Full-text search the indexed project",
      params: {
        query: Argument.String("query").pipe(Argument.variadic({ min: 1 })),
        limit: Flag.Int("limit").pipe(Flag.withDefault(20)),
        json,
      },
    }),
    Spec.make("symbol", {
      description: "Find indexed symbols by name",
      params: { name: Argument.String("name"), limit: Flag.Int("limit").pipe(Flag.withDefault(20)), json },
    }),
    Spec.make("dependencies", {
      description: "Show imports and direct importers for a file",
      params: { path: Argument.String("path"), json },
    }),
    Spec.make("impact", {
      description: "Estimate impact for a changed file, with explicit confidence",
      params: { path: Argument.String("path"), json },
    }),
    Spec.make("explain", {
      description: "Explain the indexed structure of a file",
      params: { path: Argument.String("path"), json },
    }),
    Spec.make("clean", {
      description: "Delete the current project's index (or the whole index database with --all)",
      params: {
        all: Flag.Boolean("all").pipe(Flag.withDescription("Delete the entire index database"), Flag.withDefault(false)),
        yes,
        json,
      },
    }),
    Spec.make("watch", {
      description: "Poll the project and update the index until interrupted",
      params: { interval: Flag.Int("interval").pipe(Flag.withDefault(2000)), json },
    }),
  ],
})

const Memory = Spec.make("memory", {
  description: "Project-scoped persistent knowledge (opt-in)",
  commands: [
    Spec.make("remember", {
      description: "Store an explicitly approved project memory",
      params: {
        content: Argument.String("content").pipe(Argument.withDescription("Memory text"), Argument.variadic({ min: 1 })),
        title: Flag.String("title").pipe(Flag.withDescription("Short title"), Flag.optional),
        category: Flag.Literals("category", [
          "architecture",
          "convention",
          "constraint",
          "bug",
          "defect",
          "dependency",
          "deployment",
          "testing",
          "fact",
          "discovery",
          "other",
        ]).pipe(Flag.withDefault("fact")),
        file: Flag.String("file").pipe(Flag.withDescription("Related project file (repeatable)"), Flag.atMost(100)),
        commit: Flag.String("commit").pipe(Flag.optional),
        verification: Flag.Literals("verification", ["unverified", "verified", "disputed"]).pipe(Flag.withDefault("unverified")),
        json,
      },
    }),
    Spec.make("propose", {
      description: "Propose a memory for evaluation and owner approval",
      params: {
        content: Argument.String("content").pipe(Argument.withDescription("Proposed memory text"), Argument.variadic({ min: 1 })),
        title: Flag.String("title").pipe(Flag.withDescription("Short title"), Flag.optional),
        category: Flag.Literals("category", [
          "architecture", "convention", "constraint", "bug", "defect", "dependency", "deployment", "testing", "fact", "discovery", "other",
        ]).pipe(Flag.withDefault("fact")),
        file: Flag.String("file").pipe(Flag.withDescription("Related project file (repeatable)"), Flag.atMost(100)),
        confidence: Flag.String("confidence").pipe(Flag.withDescription("0..1 confidence"), Flag.optional),
        evidence: Flag.String("evidence").pipe(Flag.withDescription("Why this is trustworthy"), Flag.optional),
        expiresAt: Flag.Int("expires-at").pipe(Flag.withDescription("Optional Unix-ms expiry"), Flag.optional),
        json,
      },
    }),
    Spec.make("proposals", {
      description: "List memory proposals",
      params: { status: Flag.String("status").pipe(Flag.optional), json },
    }),
    Spec.make("evaluate", { description: "Evaluate a memory proposal", params: { id: Argument.String("id"), json } }),
    Spec.make("compare", { description: "Compare a proposal with memories and competing proposals", params: { id: Argument.String("id"), json } }),
    Spec.make("approve", {
      description: "Approve a proposal and apply it",
      params: { id: Argument.String("id"), note: Flag.String("note").pipe(Flag.optional), yes, json },
    }),
    Spec.make("reject", {
      description: "Reject a proposal",
      params: { id: Argument.String("id"), note: Flag.String("note").pipe(Flag.optional), yes, json },
    }),
    Spec.make("list", {
      description: "List memories in the current project",
      params: {
        category: Flag.String("category").pipe(Flag.optional),
        limit: Flag.Int("limit").pipe(Flag.withDefault(50)),
        json,
      },
    }),
    Spec.make("search", {
      description: "Search memories in the current project",
      params: {
        query: Argument.String("query").pipe(Argument.variadic({ min: 1 })),
        category: Flag.String("category").pipe(Flag.optional),
        limit: Flag.Int("limit").pipe(Flag.withDefault(20)),
        json,
      },
    }),
    Spec.make("show", { description: "Show one memory", params: { id: Argument.String("id"), json } }),
    Spec.make("edit", {
      description: "Edit one memory",
      params: {
        id: Argument.String("id"),
        title: Flag.String("title").pipe(Flag.optional),
        content: Flag.String("content").pipe(Flag.optional),
        category: Flag.String("category").pipe(Flag.optional),
        verification: Flag.Literals("verification", ["unverified", "verified", "disputed"]).pipe(Flag.optional),
        json,
      },
    }),
    Spec.make("delete", {
      description: "Delete one memory",
      params: { id: Argument.String("id"), yes, json },
    }),
    Spec.make("export", {
      description: "Export project memories as JSON",
      params: { file: Flag.String("file").pipe(Flag.optional), json },
    }),
    Spec.make("import", {
      description: "Import memories from a JSON export",
      params: { file: Argument.String("file"), yes, json },
    }),
    Spec.make("stats", { description: "Show memory counts and size", params: { json } }),
    Spec.make("clean", {
      description: "Delete expired memories",
      params: { expired: Flag.Boolean("expired").pipe(Flag.withDefault(false)), yes, json },
    }),
    Spec.make("enable", { description: "Enable project memory", params: { json } }),
    Spec.make("disable", { description: "Disable project memory", params: { json } }),
  ],
})

const Workflow = Spec.make("workflow", {
  description: "Durable engineering workflow checkpoints",
  commands: [
    Spec.make("start", {
      description: "Start a durable workflow",
      params: {
        task: Argument.String("task").pipe(Argument.variadic({ min: 1 })),
        plan: Flag.String("plan").pipe(Flag.withDescription("JSON task-graph file"), Flag.optional),
        json,
      },
    }),
    Spec.make("task", {
      description: "Start, verify, complete, fail or block a task in an attached graph",
      params: {
        id: Argument.String("id"),
        task: Argument.String("task"),
        action: Argument.String("action").pipe(Argument.withDescription("start | verify | complete | fail | block | cancel")),
        command: Flag.String("command").pipe(Flag.withDescription("Verification command (repeatable; executed for verify)"), Flag.atMost(20)),
        limitation: Flag.String("limitation").pipe(Flag.withDescription("Documented limitation for complete (repeatable)"), Flag.atMost(20)),
        approveDestructive: Flag.Boolean("approve-destructive").pipe(Flag.withDescription("Explicitly approve a destructive verification command"), Flag.withDefault(false)),
        sandbox: Flag.Boolean("sandbox").pipe(Flag.withDescription("Require a verified OS sandbox; refuse host fallback"), Flag.withDefault(false)),
        progress: Flag.String("progress").pipe(Flag.optional),
        json,
      },
    }),
    Spec.make("list", { description: "List workflows", params: { json } }),
    Spec.make("status", { description: "Show a workflow", params: { id: Argument.String("id"), json } }),
    Spec.make("checkpoint", {
      description: "Add a running checkpoint",
      params: {
        id: Argument.String("id"),
        phase: Flag.String("phase").pipe(Flag.withDefault("implement")),
        agent: Flag.String("agent").pipe(Flag.withDefault("primary")),
        file: Flag.String("file").pipe(Flag.withDescription("Owned file (repeatable)"), Flag.atMost(50)),
        progress: Flag.String("progress").pipe(Flag.optional),
        json,
      },
    }),
    Spec.make("done", {
      description: "Complete a checkpoint and optionally advance the phase",
      params: {
        id: Argument.String("id"),
        checkpoint: Argument.String("checkpoint"),
        phase: Flag.String("phase").pipe(Flag.optional),
        progress: Flag.String("progress").pipe(Flag.optional),
        evidence: Flag.String("evidence").pipe(Flag.withDescription("Command to execute as evidence (repeatable; real exit status is recorded)"), Flag.atMost(20)),
        exitCode: Flag.Int("exit-code").pipe(Flag.withDescription("Deprecated; ignored. Evidence commands are executed."), Flag.optional),
        reviewApproved: Flag.Boolean("review-approved").pipe(Flag.withDescription("Record an approved independent review"), Flag.withDefault(false)),
        finding: Flag.String("finding").pipe(Flag.withDescription("Review finding (repeatable)"), Flag.atMost(20)),
        json,
      },
    }),
    Spec.make("run", {
      description: "Run one checkpoint through an explicitly approved external agent adapter",
      params: {
        id: Argument.String("id"),
        agent: Flag.String("agent").pipe(Flag.withDescription("Agent adapter id (currently: codex)"), Flag.withDefault("codex")),
        file: Flag.String("file").pipe(Flag.withDescription("File owned by this checkpoint (repeatable)"), Flag.atMost(50)),
        maxAttempts: Flag.Int("max-attempts").pipe(Flag.withDefault(3)),
        yes: Flag.Boolean("yes").pipe(Flag.withDescription("Approve starting the external agent"), Flag.withDefault(false)),
        approveDestructive: Flag.Boolean("approve-destructive").pipe(Flag.withDescription("Explicitly approve an agent that can perform destructive tool actions"), Flag.withDefault(false)),
        json,
      },
    }),
    Spec.make("integrate", {
      description: "Complete a checkpoint with its result artifact and advance to review",
      params: {
        id: Argument.String("id"),
        checkpoint: Argument.String("checkpoint"),
        result: Flag.String("result").pipe(Flag.withDescription("Result text or artifact path"), Flag.optional),
        json,
      },
    }),
    Spec.make("cancel", { description: "Cancel a workflow", params: { id: Argument.String("id"), json } }),
    Spec.make("resume", { description: "Resume a cancelled workflow", params: { id: Argument.String("id"), phase: Flag.String("phase").pipe(Flag.withDefault("plan")), json } }),
  ],
})

const Security = Spec.make("security", {
  description: "Security checks, policy profile and audit trail",
  commands: [
    Spec.make("secrets", {
      description: "Scan files for secrets without printing the values",
      params: {
        path: Argument.String("path").pipe(Argument.variadic({ min: 0 })),
        staged: Flag.Boolean("staged").pipe(Flag.withDefault(false)),
        changed: Flag.Boolean("changed").pipe(Flag.withDefault(false)),
        all: Flag.Boolean("all").pipe(Flag.withDescription("Include untracked files"), Flag.withDefault(false)),
        json,
      },
    }),
    Spec.make("deps", {
      description: "Inspect the lockfile and optionally query OSV for vulnerabilities",
      params: {
        online: Flag.Boolean("online").pipe(Flag.withDescription("Send package names and versions to OSV"), Flag.withDefault(false)),
        json,
      },
    }),
    Spec.make("status", { description: "Show effective security configuration", params: { json } }),
    Spec.make("audit", {
      description: "Run the security audit and exit non-zero on high or critical findings",
      params: { online: Flag.Boolean("online").pipe(Flag.withDefault(false)), live: Flag.Boolean("live").pipe(Flag.withDefault(false)), json },
    }),
    Spec.make("logs", {
      description: "Read or clear the local security audit log",
      params: {
        limit: Flag.Int("limit").pipe(Flag.withDefault(50)),
        clear: Flag.Boolean("clear").pipe(Flag.withDefault(false)),
        yes,
        json,
      },
    }),
    Spec.make("report", {
      description: "Write a security audit report",
      params: { file: Flag.String("file").pipe(Flag.optional), online: Flag.Boolean("online").pipe(Flag.withDefault(false)), json },
    }),
    Spec.make("sandbox", {
      description: "Report OS-level isolation capability without overclaiming",
      params: { verify: Flag.Boolean("verify").pipe(Flag.withDefault(false)), json },
    }),
    Spec.make("server", {
      description: "Inspect server bind and authentication exposure",
      params: { live: Flag.Boolean("live").pipe(Flag.withDefault(false)), json },
    }),
    Spec.make("profile", {
      description: "Inspect, install or remove the optional conservative policy profile",
      commands: [
        Spec.make("show", { description: "Show the profile rules and effective policy", params: { json } }),
        Spec.make("install", { description: "Install the profile into the global engine config", params: { yes, json } }),
        Spec.make("uninstall", { description: "Remove only OCX-owned rules from the engine config", params: { yes, json } }),
        Spec.make("status", { description: "Report whether OCX-owned rules are installed", params: { json } }),
      ],
    }),
  ],
})

const Verify = Spec.make("verify", {
  description: "Run project-aware verification and produce evidence",
  params: {
    changed: Flag.Boolean("changed").pipe(Flag.withDefault(false)),
    staged: Flag.Boolean("staged").pipe(Flag.withDefault(false)),
    impact: Flag.Boolean("impact").pipe(Flag.withDescription("Use changed files and their indexed impact to annotate verification"), Flag.withDefault(false)),
    security: Flag.Boolean("security").pipe(Flag.withDescription("Include secret and dependency checks"), Flag.withDefault(false)),
    gate: Flag.Boolean("gate").pipe(Flag.withDescription("Block changed code with placeholder/fake-success markers"), Flag.withDefault(false)),
    format: Flag.Literals("format", ["default", "json", "markdown"]).pipe(Flag.withDefault("default")),
    report: Flag.String("report").pipe(Flag.withDescription("Write the report to a file"), Flag.optional),
    fix: Flag.Boolean("fix").pipe(Flag.withDescription("Run available project fix scripts first"), Flag.withDefault(false)),
    dryRun: Flag.Boolean("dry-run").pipe(Flag.withDescription("Print the check plan without executing"), Flag.withDefault(false)),
    timeout: Flag.Int("timeout").pipe(Flag.withDescription("Per-check timeout in milliseconds"), Flag.optional),
    yes,
  },
})

const Model = Spec.make("model", {
  description: "Model recommendations and local benchmarks",
  commands: [
    Spec.make("list", { description: "List available models and metadata", params: { json } }),
    Spec.make("recommend", {
      description: "Recommend models for a task category from real metadata",
      params: {
        task: Flag.Literals("task", [
          "explanation",
          "exploration",
          "refactoring",
          "architecture",
          "debugging",
          "tests",
          "security",
          "documentation",
          "large-context",
        ]).pipe(Flag.withDefault("refactoring")),
        limit: Flag.Int("limit").pipe(Flag.withDefault(5)),
        json,
      },
    }),
    Spec.make("route", {
      description: "Choose a primary and fallback model with an explicit capability policy",
      params: {
        task: Flag.Literals("task", [
          "explanation",
          "exploration",
          "refactoring",
          "architecture",
          "debugging",
          "tests",
          "security",
          "documentation",
          "large-context",
        ]).pipe(Flag.withDefault("refactoring")),
        allow: Flag.String("allow").pipe(Flag.withDescription("Allowed provider (repeatable)"), Flag.atMost(20)),
        block: Flag.String("block").pipe(Flag.withDescription("Blocked provider (repeatable)"), Flag.atMost(20)),
        override: Flag.String("override").pipe(Flag.withDescription("Explicit provider/model override"), Flag.optional),
        limit: Flag.Int("limit").pipe(Flag.withDefault(5)),
        minSuccess: Flag.String("min-success").pipe(Flag.withDescription("Require measured success rate 0..1 before routing"), Flag.optional),
        apply: Flag.Boolean("apply").pipe(Flag.withDescription("Persist this decision as the primary model policy"), Flag.withDefault(false)),
        clear: Flag.Boolean("clear").pipe(Flag.withDescription("Clear the persisted model policy"), Flag.withDefault(false)),
        force: Flag.Boolean("force").pipe(Flag.withDescription("Apply even when models.autoSwitch is disabled"), Flag.withDefault(false)),
        json,
      },
    }),
    Spec.make("profiles", { description: "Show configured model profiles", params: { json } }),
    Spec.make("benchmark", {
      description: "Measure real latency and success with a trivial prompt",
      params: {
        model: Flag.String("model").pipe(Flag.withDescription("Provider/model (repeatable)"), Flag.atMost(20)),
        runs: Flag.Int("runs").pipe(Flag.withDefault(3)),
        timeout: Flag.Int("timeout").pipe(Flag.withDefault(120_000)),
        json,
      },
    }),
    Spec.make("config", { description: "Show model routing configuration", params: { json } }),
  ],
})

const Eval = Spec.make("eval", {
  description: "Reproducible agent evaluation lab",
  commands: [
    Spec.make("list", { description: "List built-in deterministic tasks", params: { json } }),
    Spec.make("inspect", { description: "Show a task definition", params: { id: Argument.String("id"), json } }),
    Spec.make("run", {
      description: "Run tasks against a model in isolated temporary workspaces",
      params: {
        model: Flag.String("model").pipe(Flag.withDescription("Provider/model to evaluate"), Flag.optional),
        task: Flag.String("task").pipe(Flag.withDescription("Task id (repeatable)"), Flag.atMost(50)),
        keep: Flag.Boolean("keep").pipe(Flag.withDescription("Keep temporary workspaces"), Flag.withDefault(false)),
        timeout: Flag.Int("timeout").pipe(Flag.optional),
        json,
      },
    }),
    Spec.make("compare", { description: "Compare recorded runs by model", params: { json } }),
    Spec.make("report", { description: "Write an evaluation report", params: { file: Flag.String("file").pipe(Flag.optional), json } }),
    Spec.make("clean", { description: "Remove recorded evaluation runs and workspaces", params: { yes, json } }),
  ],
})

const Config = Spec.make("config", {
  description: "Inspect and edit OCX configuration",
  commands: [
    Spec.make("show", { description: "Show the effective OCX config", params: { json } }),
    Spec.make("get", { description: "Read one config key", params: { key: Argument.String("key"), json } }),
    Spec.make("set", {
      description: "Set one config key (JSON value)",
      params: { key: Argument.String("key"), value: Argument.String("value"), json },
    }),
    Spec.make("init", { description: "Create the OCX config file with defaults", params: { json } }),
    Spec.make("reset", { description: "Reset the OCX config to defaults", params: { yes, json } }),
  ],
})

const Remote = Spec.make("remote", {
  description: "Secure remote control from the OCX Android app",
  commands: [
    Spec.make("status", { description: "Show remote companion, connection and device status", params: { json } }),
    Spec.make("start", {
      description: "Start the remote companion in the background",
      params: {
        host: Flag.String("host").pipe(Flag.withDescription("Private bind address, such as a Tailscale IP"), Flag.optional),
        json,
      },
    }),
    Spec.make("serve", {
      description: "Run the remote companion in the foreground",
      hidden: true,
      params: {},
    }),
    Spec.make("stop", { description: "Stop remote access and close all remote requests", params: { json } }),
    Spec.make("pair", {
      description: "Create a single-use QR pairing offer for an Android device",
      params: {
        remote: Flag.Boolean("remote").pipe(
          Flag.withDescription("Enable the secure OpenTunnel route and pair over the internet"),
          Flag.withDefault(false),
        ),
        host: Flag.String("host").pipe(Flag.withDescription("Private bind address, such as a Tailscale IP"), Flag.optional),
        yes,
        json,
      },
    }),
    Spec.make("devices", {
      description: "List, rename or revoke paired devices",
      params: { json },
      commands: [
        Spec.make("rename", {
          description: "Rename a paired device",
          params: { id: Argument.String("id"), name: Argument.String("name"), json },
        }),
        Spec.make("revoke", {
          description: "Revoke one device immediately",
          params: { id: Argument.String("id"), yes, json },
        }),
        Spec.make("revoke-all", {
          description: "Revoke every paired device",
          params: { yes, json },
        }),
      ],
    }),
    Spec.make("logs", {
      description: "Show recent remote access audit events",
      params: { limit: Flag.Int("limit").pipe(Flag.withDefault(50)), json },
    }),
    Spec.make("doctor", { description: "Diagnose upstream, bind, tunnel and pairing readiness", params: { json } }),
    Spec.make("config", {
      description: "Show or update remote access policy",
      params: {
        set: Flag.String("set").pipe(
          Flag.withDescription("Set key=value (repeatable): mode, host, port, pairing-ttl, device-ttl, pairing, scopes, allow-project, clear-projects, filesystem, tunnel"),
          Flag.atMost(30),
        ),
        yes,
        json,
      },
    }),
  ],
})

const Native = Spec.make("native", {
  description: "Run the native engine command surface (escape hatch for OCX-owned names)",
  params: {
    args: Argument.String("args").pipe(Argument.withDescription("Arguments forwarded unchanged"), Argument.variadic({ min: 0 })),
  },
})

export const OcxCommandList = [Doctor, Version, Update, Upstream, Voice, Index, Memory, Security, Verify, Workflow, Model, Eval, Config, Remote, Native] as const

export const Ocx = {
  doctor: Doctor,
  version: Version,
  update: Update,
  upstream: Upstream,
  voice: Voice,
  index: Index,
  memory: Memory,
  security: Security,
  verify: Verify,
  workflow: Workflow,
  model: Model,
  eval: Eval,
  config: Config,
  remote: Remote,
  native: Native,
} as const
