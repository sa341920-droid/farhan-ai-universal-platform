import test from "node:test";
import assert from "node:assert/strict";
import { extractBudgetCap, isBudgetedBusinessPlan, buildDeterministicBusinessPlan } from "../functions/_shared/business-plan.js";

test("extracts a strict PKR cap from common prompt formats", () => {
  assert.equal(extractBudgetCap("Maximum total budget PKR 20,000"), 20000);
  assert.equal(extractBudgetCap("Budget limit is Rs. 15,500"), 15500);
  assert.equal(extractBudgetCap("30-day business plan, PKR 0"), 0);
  assert.equal(extractBudgetCap("No budget supplied"), null);
});

test("only routes budgeted business-plan prompts to deterministic planner", () => {
  assert.equal(isBudgetedBusinessPlan("Make a 30 day business plan under PKR 20,000"), true);
  assert.equal(isBudgetedBusinessPlan("Explain what PKR 20,000 means"), false);
});

test("deterministic plan never invents costs, sales, stock or profit", () => {
  const result = buildDeterministicBusinessPlan("Roman Urdu mein 30 din ka business plan. Maximum total budget PKR 20,000. Actual data nahi.");
  assert.equal(result.budgetCap, 20000);
  assert.equal(result.plannedSpend, 0);
  assert.match(result.answer, /naya cash kharcha: PKR 0/);
  assert.match(result.answer, /Verified records na hone ki wajah se sales, income ya profit ka forecast nahi diya gaya/);
  assert.match(result.answer, /Din 27–30/);
  assert.doesNotMatch(result.answer, /5,000 PKR|3,000 PKR|11,000 PKR/);
});

test("English request gets English schedule", () => {
  const result = buildDeterministicBusinessPlan("Create a 30-day business plan. Maximum budget PKR 20,000. English only.");
  assert.match(result.answer, /30-day business plan/);
  assert.match(result.answer, /Days 27–30/);
});
