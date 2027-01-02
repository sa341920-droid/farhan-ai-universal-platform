import { readFile, readdir } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";

const root = process.cwd();
const failures = [];
const pass = message => console.log("PASS  " + message);
const fail = message => failures.push(message);

async function walk(dir) {
  const found = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...await walk(full));
    else if (entry.isFile() && entry.name.endsWith(".js")) found.push(full);
  }
  return found;
}

try {
  const pkg = JSON.parse(await readFile(path.join(root, "package.json"), "utf8"));
  if (pkg.name !== "farhan-ai-universal-platform") fail("Unexpected package name");
  else pass("package.json parses and project name matches");
} catch (error) { fail("package.json invalid: " + error.message); }

try {
  const wrangler = await readFile(path.join(root, "wrangler.toml"), "utf8");
  for (const required of ['pages_build_output_dir = "public"', 'binding = "DB"', 'database_name = "farhan-ai-db"', 'binding = "AI"']) {
    if (!wrangler.includes(required)) fail("wrangler.toml missing: " + required);
  }
  if (!failures.some(x => x.includes("wrangler.toml"))) pass("Cloudflare Pages, D1 and Workers AI bindings are declared");
} catch (error) { fail("wrangler.toml unreadable: " + error.message); }

for (const dir of ["functions", "public"]) {
  try {
    const files = await walk(path.join(root, dir));
    for (const file of files) {
      const result = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
      if (result.status !== 0) fail("JavaScript syntax error in " + path.relative(root, file) + ": " + (result.stderr || result.stdout));
    }
    pass(`JavaScript syntax checked: ${files.length} files under ${dir}/`);
  } catch (error) { fail("Could not inspect " + dir + ": " + error.message); }
}

// Parse inline scripts in shipped HTML too; these are not covered by .js file traversal.
for (const file of ["public/v2.html", "public/channels.html", "public/modules.html", "public/creator-studio.html", "public/creator-approvals.html", "public/creator-calendar.html", "public/finance.html", "public/clients.html", "public/projects.html", "public/client-operations.html", "public/leads.html", "public/notifications.html", "public/invoices.html", "public/affiliate-conversions.html", "public/loyalty.html", "public/referrals.html", "public/business-reports.html", "public/invoice-payments.html", "public/service-bookings.html", "public/ad-campaigns.html", "public/production-jobs.html", "public/suppliers.html", "public/supplier-ledger.html", "public/purchases.html", "public/order-management.html", "public/sellers.html", "public/printing-orders.html", "public/expenses.html", "public/tax-settings.html", "public/payment-accounts.html", "public/subscription-plans.html", "public/advertisers.html", "public/advertiser-portal.html", "public/platform-accounts.html", "public/youtube-channel-manager.html", "public/content-calendar.html", "public/post-drafts.html", "public/publishing-queue.html", "public/bulk-content-planner.html", "public/social-analytics.html", "public/prompt-library.html", "public/prompt-versions.html", "public/ai-provider-catalog.html", "public/ai-model-selector.html", "public/ai-usage.html", "public/ai-cost-calculator.html", "public/specialist-agents.html", "public/agent-marketplace.html", "public/agent-tasks.html", "public/agent-permissions.html", "public/agent-execution-history.html", "public/ai-fallback-router.html", "public/knowledge-base.html", "public/staff-attendance.html", "public/stock-alerts.html", "public/product-reviews.html", "public/staff-tasks.html", "public/cash-closing.html", "public/rentals.html", "public/barcodes.html", "public/coupons.html", "public/content-quality.html", "public/bank-reconciliation.html", "public/cash-register.html", "public/inventory-valuation.html", "public/job-costing.html", "public/expense-budgets.html", "public/customer-surveys.html", "public/survey.html", "public/payroll.html", "public/performance-reviews.html", "public/employee-tasks.html", "public/staff-shifts.html", "public/staff-leave.html", "public/equipment-maintenance.html", "public/product-warranty.html", "public/supplier-performance.html", "public/customer-retention.html", "public/loyalty-rewards.html", "public/content-rights.html", "public/affiliate-payouts.html", "public/production-quality.html", "public/affiliate-links.html", "public/cash-book.html", "public/delivery-tracking.html", "public/track.html", "public/proposals.html", "public/customer-retention.html", "public/revenue-forecast.html", "public/website-analytics.html", "public/business-kpis.html", "public/ad-budget-tracker.html", "public/commissions.html", "public/product-catalog.html", "public/store.html", "public/cart.html", "public/store-orders.html", "public/wishlist.html", "public/product-search.html", "public/shipping.html", "public/returns.html", "public/warehouses.html", "public/coupons.html"]) {
  try {
    const html = await readFile(path.join(root, file), "utf8");
    const scripts = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)];
    for (let i = 0; i < scripts.length; i++) {
      const result = spawnSync(process.execPath, ["--check", "--input-type=module"], { input: scripts[i][1], encoding: "utf8" });
      if (result.status !== 0) fail("Inline JavaScript syntax error in " + file + " script " + (i + 1) + ": " + (result.stderr || result.stdout));
    }
    pass("Inline scripts syntax checked: " + file + " (" + scripts.length + ")");
  } catch (error) { fail("Could not inspect inline scripts in " + file + ": " + error.message); }
}

for (const file of ["migrations/0001_initial.sql", "schema.sql"]) {
  try {
    const source = await readFile(path.join(root, file), "utf8");
    if (!source.trim()) fail(file + " is empty");
    else pass(file + " exists and is non-empty (SQLite execution is checked separately)");
  } catch (error) { fail(file + " missing/unreadable: " + error.message); }
}

if (failures.length) {
  console.error("\nQUALITY GATE FAILED:");
  for (const item of failures) console.error("- " + item);
  process.exitCode = 1;
} else {
  console.log("\nAll static source checks passed. This does not prove production security, live D1 compatibility, provider inference or external integrations.");
}
