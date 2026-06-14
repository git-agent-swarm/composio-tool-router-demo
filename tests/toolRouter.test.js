import assert from "node:assert/strict";
import test from "node:test";
import { TOOL_CATALOG } from "../src/toolCatalog.js";
import {
  ToolRouterError,
  buildExecutionPlan,
  executePlan,
  normalizeToolName,
  rankTools,
  redact,
  selectTool,
  validateArgs
} from "../src/toolRouter.js";

test("normalizes tool names for direct selection", () => {
  assert.equal(normalizeToolName("github create issue"), "GITHUB_CREATE_ISSUE");
  assert.equal(normalizeToolName(" GMAIL-send-email "), "GMAIL_SEND_EMAIL");
});

test("ranks matching tools from intent", () => {
  const ranked = rankTools("Search the web for recent sources");
  assert.equal(ranked[0].tool.name, "COMPOSIO_SEARCH_WEB");
  assert.ok(ranked[0].score > 0);
});

test("selects explicit requested tool", () => {
  const selected = selectTool({
    toolName: "gmail send email",
    intent: "Send a follow-up"
  });

  assert.equal(selected.tool.name, "GMAIL_SEND_EMAIL");
});

test("builds ready plan for read-only action without approval", () => {
  const plan = buildExecutionPlan({
    intent: "Search the web for HVAC rebates",
    userId: "user_123",
    args: { query: "HVAC rebates 2026" }
  });

  assert.equal(plan.status, "ready");
  assert.equal(plan.approvalRequired, false);
  assert.equal(plan.tool.name, "COMPOSIO_SEARCH_WEB");
  assert.equal(plan.userId, "user_123");
});

test("blocks external-send actions without approval", () => {
  const plan = buildExecutionPlan({
    intent: "Send a Gmail follow-up email",
    userId: "user_123",
    args: {
      to: "client@example.com",
      subject: "Follow-up",
      body: "Here is the scope."
    }
  });

  assert.equal(plan.status, "blocked");
  assert.equal(plan.approvalRequired, true);
  assert.match(plan.reason, /approval/);
});

test("allows approved write actions", () => {
  const plan = buildExecutionPlan({
    intent: "Create a GitHub issue for a bug",
    userId: "user_123",
    approved: true,
    args: {
      repo: "git-agent-swarm/demo",
      title: "Checkout bug",
      body: "Repro steps"
    }
  });

  assert.equal(plan.status, "ready");
  assert.equal(plan.tool.name, "GITHUB_CREATE_ISSUE");
  assert.equal(plan.approved, true);
});

test("validates required args before execution", () => {
  const tool = TOOL_CATALOG.find((candidate) => candidate.name === "GITHUB_CREATE_ISSUE");

  assert.throws(() => validateArgs(tool, { repo: "owner/repo" }), /Missing required args/);
});

test("dry-run mode never calls executor", async () => {
  let called = false;
  const plan = buildExecutionPlan({
    intent: "Search the web",
    userId: "user_123",
    args: { query: "small business automation" }
  });

  const result = await executePlan(
    plan,
    async () => {
      called = true;
    },
    { dryRun: true }
  );

  assert.equal(result.status, "dry-run");
  assert.equal(called, false);
});

test("executes ready approved plans through injected executor", async () => {
  const plan = buildExecutionPlan({
    intent: "Create a GitHub issue",
    userId: "user_123",
    approved: true,
    args: {
      repo: "git-agent-swarm/demo",
      title: "Checkout bug",
      body: "Repro steps"
    }
  });
  const calls = [];

  const result = await executePlan(plan, async (payload) => {
    calls.push(payload);
    return { id: 42, token: "secret-token" };
  });

  assert.equal(result.status, "executed");
  assert.equal(calls[0].userId, "user_123");
  assert.equal(calls[0].toolName, "GITHUB_CREATE_ISSUE");
  assert.equal(result.result.token, "[redacted]");
});

test("blocked plans return without executor", async () => {
  const plan = buildExecutionPlan({
    intent: "Send Gmail email",
    userId: "user_123",
    args: {
      to: "client@example.com",
      subject: "Follow-up",
      body: "Here is the scope."
    }
  });

  const result = await executePlan(plan, async () => {
    throw new Error("should not execute");
  });

  assert.equal(result.status, "blocked");
});

test("redacts sensitive values in nested objects and strings", () => {
  const redacted = redact({
    authorization: "Bearer abc.def",
    nested: {
      apiKey: "live-key",
      message: "token=abc123"
    }
  });

  assert.equal(redacted.authorization, "[redacted]");
  assert.equal(redacted.nested.apiKey, "[redacted]");
  assert.equal(redacted.nested.message, "token=[redacted]");
});

test("throws on missing userId and unknown tool", () => {
  assert.throws(
    () =>
      buildExecutionPlan({
        intent: "Search web",
        args: { query: "test" }
      }),
    /userId/
  );

  assert.throws(
    () =>
      buildExecutionPlan({
        toolName: "missing tool",
        intent: "No match",
        userId: "user_123",
        args: {}
      }),
    /not found/
  );
});

test("wraps executor failures with redacted metadata", async () => {
  const plan = buildExecutionPlan({
    intent: "Search web",
    userId: "user_123",
    args: { query: "test" }
  });

  await assert.rejects(
    () =>
      executePlan(plan, async () => {
        const error = new Error("API failed");
        error.details = { authorization: "Bearer live-token" };
        throw error;
      }),
    (error) => {
      assert.ok(error instanceof ToolRouterError);
      assert.equal(error.meta.details.authorization, "[redacted]");
      return true;
    }
  );
});
