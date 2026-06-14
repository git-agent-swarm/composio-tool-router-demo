import fs from "node:fs";
import path from "node:path";
import { buildExecutionPlan, executePlan } from "./toolRouter.js";

const inputPath = process.argv[2] || "sample-workflows.json";
const requests = JSON.parse(fs.readFileSync(path.resolve(inputPath), "utf8"));

const plans = [];

for (const request of requests) {
  const plan = buildExecutionPlan(request);
  const outcome = await executePlan(plan, null, { dryRun: true });
  plans.push({ request: request.intent, plan: outcome.plan, status: outcome.status });
}

console.log(JSON.stringify(plans, null, 2));
