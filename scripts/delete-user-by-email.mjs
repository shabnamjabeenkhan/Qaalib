#!/usr/bin/env node
import { ConvexHttpClient } from "convex/browser";
import { api } from "../convex/_generated/api.js";
import fetch from "node-fetch";
import dotenv from "dotenv";

function parseArgs(argv) {
  const args = { email: undefined, dryRun: false, envFile: undefined };
  for (let i = 0; i < argv.length; i++) {
    const tok = argv[i];
    if (tok.startsWith("--env=")) {
      args.envFile = tok.slice(6);
    } else if (tok === "--env") {
      args.envFile = argv[++i];
    } else if (tok.startsWith("--dryRun=")) {
      args.dryRun = /^(1|true|yes)$/i.test(tok.split("=")[1]);
    } else if (tok === "--dryRun") {
      args.dryRun = /^(1|true|yes)$/i.test(argv[++i]);
    } else if (!tok.startsWith("--") && !args.email) {
      args.email = tok;
    } else if (!tok.startsWith("--") && args.email && argv[i - 1] !== "--dryRun") {
      // Back-compat positional second arg as dryRun
      args.dryRun = /^(1|true|yes)$/i.test(tok);
    }
  }
  return args;
}

async function main() {
  const argv = process.argv.slice(2);
  const { email, dryRun, envFile } = parseArgs(argv);

  if (envFile) dotenv.config({ path: envFile });
  else dotenv.config();

  if (!email) {
    console.error(
      "Usage: npm run delete:user -- [--env <path/to/.env>] <email> [--dryRun true|false]",
    );
    process.exit(1);
  }

  let url = process.env.CONVEX_URL || process.env.VITE_CONVEX_URL;
  if (!url && process.env.CONVEX_DEPLOYMENT) {
    url = `https://${process.env.CONVEX_DEPLOYMENT}.convex.cloud`;
  }
  if (!url) {
    console.error(
      "Convex URL not found. Set CONVEX_URL or VITE_CONVEX_URL, or provide CONVEX_DEPLOYMENT (e.g. my-deployment-1234).",
    );
    process.exit(1);
  }

  const secret = process.env.ADMIN_TASK_SECRET;
  if (!secret) {
    console.error("ADMIN_TASK_SECRET is not set. Add it to your env for secure admin calls.");
    process.exit(1);
  }

  // HTTP routes are served on convex.site; convert convex.cloud -> convex.site when needed
  function toHttpBase(u) {
    try {
      const parsed = new URL(u);
      parsed.host = parsed.host.replace(/\.convex\.cloud$/i, ".convex.site");
      return parsed.origin;
    } catch {
      return u.replace(/\.convex\.cloud(\/|$)/i, ".convex.site$1");
    }
  }
  const httpBase = process.env.CONVEX_HTTP_URL || toHttpBase(url);
  // Prefer HTTP endpoint to avoid function name resolution issues in local dev
  const endpoint = `${httpBase.replace(/\/$/, "")}/admin/delete-user`;
  const resp = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-admin-secret": secret,
    },
    body: JSON.stringify({ email, dryRun }),
  });
  if (!resp.ok) {
    const text = await resp.text();
    console.error(`Delete failed (${resp.status}):`, text);
    process.exit(1);
  }
  const result = await resp.json();
  console.log(JSON.stringify(result, null, 2));
  if (dryRun) {
    console.log("(dryRun) No data was deleted. Re-run with --dryRun false to apply.");
  }
}

main();


