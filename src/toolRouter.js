import { TOOL_CATALOG } from "./toolCatalog.js";

const APPROVAL_REQUIRED_RISKS = new Set([
  "write",
  "external-send",
  "destructive"
]);

class ToolRouterError extends Error {
  constructor(message, meta = {}) {
    super(message);
    this.name = "ToolRouterError";
    this.meta = meta;
  }
}

function tokenize(text) {
  return String(text || "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

function normalizeToolName(value) {
  return String(value || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function validateArgs(tool, args = {}) {
  const missing = tool.requiredArgs.filter((arg) => {
    const value = args[arg];
    return value == null || String(value).trim() === "";
  });

  if (missing.length) {
    throw new ToolRouterError(`Missing required args for ${tool.name}`, {
      tool: tool.name,
      missing
    });
  }
}

function scoreTool(intent, tool) {
  const tokens = new Set(tokenize(intent));
  let score = 0;

  for (const keyword of tool.keywords) {
    if (tokens.has(keyword.toLowerCase())) score += 3;
  }

  if (tokens.has(tool.toolkit)) score += 4;
  if (tokens.has(tool.action.replace(/_/g, ""))) score += 2;

  return score;
}

function rankTools(intent, catalog = TOOL_CATALOG) {
  return catalog
    .map((tool) => ({ tool, score: scoreTool(intent, tool) }))
    .filter((candidate) => candidate.score > 0)
    .sort((a, b) => b.score - a.score || a.tool.name.localeCompare(b.tool.name));
}

function selectTool(request, catalog = TOOL_CATALOG) {
  if (request.toolName) {
    const requested = normalizeToolName(request.toolName);
    const tool = catalog.find((candidate) => normalizeToolName(candidate.name) === requested);
    if (!tool) {
      throw new ToolRouterError("Requested tool was not found in catalog", {
        toolName: requested
      });
    }
    return { tool, score: Infinity };
  }

  const ranked = rankTools(request.intent, catalog);
  if (ranked.length === 0) {
    throw new ToolRouterError("No matching tool found for request intent", {
      intent: request.intent
    });
  }

  return ranked[0];
}

function buildExecutionPlan(request, options = {}) {
  const userId = request.userId || options.userId;
  if (!userId) {
    throw new ToolRouterError("A userId is required for connector-scoped execution", {
      field: "userId"
    });
  }

  const { tool, score } = selectTool(request, options.catalog || TOOL_CATALOG);
  validateArgs(tool, request.args || {});

  const approvalRequired = APPROVAL_REQUIRED_RISKS.has(tool.risk);
  const approved = Boolean(request.approved || options.approved);
  const blocked = approvalRequired && !approved;

  return {
    id: `plan_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    userId,
    tool: {
      name: tool.name,
      toolkit: tool.toolkit,
      action: tool.action,
      risk: tool.risk,
      description: tool.description
    },
    args: { ...(request.args || {}) },
    score,
    approvalRequired,
    approved,
    status: blocked ? "blocked" : "ready",
    reason: blocked ? `${tool.risk} actions require explicit approval` : "ready_to_execute"
  };
}

function redact(value) {
  if (value == null) return value;
  if (Array.isArray(value)) return value.map(redact);
  if (typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [
        key,
        /api[_-]?key|authorization|bearer|password|secret|token/i.test(key)
          ? "[redacted]"
          : redact(entry)
      ])
    );
  }
  if (typeof value === "string") {
    return value
      .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/g, "Bearer [redacted]")
      .replace(/Basic\s+[A-Za-z0-9+/=]+/g, "Basic [redacted]")
      .replace(/(api[_-]?key=)[^&\s]+/gi, "$1[redacted]")
      .replace(/(token=)[^&\s]+/gi, "$1[redacted]");
  }
  return value;
}

async function executePlan(plan, executor, options = {}) {
  if (plan.status === "blocked") {
    return {
      status: "blocked",
      reason: plan.reason,
      plan: redact(plan)
    };
  }

  if (options.dryRun) {
    return {
      status: "dry-run",
      plan: redact(plan)
    };
  }

  if (typeof executor !== "function") {
    throw new ToolRouterError("An executor function is required", {
      field: "executor"
    });
  }

  try {
    const result = await executor({
      userId: plan.userId,
      toolName: plan.tool.name,
      toolkit: plan.tool.toolkit,
      action: plan.tool.action,
      args: plan.args
    });

    return {
      status: "executed",
      result: redact(result)
    };
  } catch (error) {
    throw new ToolRouterError("Tool execution failed", {
      tool: plan.tool.name,
      cause: error.message,
      details: redact(error.details || {})
    });
  }
}

export {
  APPROVAL_REQUIRED_RISKS,
  ToolRouterError,
  buildExecutionPlan,
  executePlan,
  normalizeToolName,
  rankTools,
  redact,
  selectTool,
  validateArgs
};
