#!/usr/bin/env node
import { ConvexHttpClient } from "convex/browser";
import { api } from "../convex/_generated/api.js";

async function main() {
  const email = process.argv[2];
  const dryRunArg = process.argv[3] || "false";
  const dryRun = /^(1|true|yes)$/i.test(dryRunArg);

  if (!email) {
    console.error("Usage: npm run delete:user -- <email> [dryRun]  # dryRun=true|false");
    process.exit(1);
  }

  const url = process.env.CONVEX_URL;
  if (!url) {
    console.error("CONVEX_URL is not set. Set it to your deployment URL.");
    process.exit(1);
  }

  const client = new ConvexHttpClient(url);
  try {
    const result = await client.mutation(api.users.internalDeleteUserByEmail, {
      email,
      dryRun,
    });
    console.log(JSON.stringify(result, null, 2));
    if (dryRun) {
      console.log("(dryRun) No data was deleted. Re-run with dryRun=false to apply.");
    }
  } catch (err) {
    console.error("Delete failed:", err?.message || err);
    process.exit(1);
  }
}

main();


