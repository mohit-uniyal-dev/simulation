import { afterAll, describe, expect, it } from "vitest";
import { MIN, makeWorld, type World } from "./helpers";

/**
 * Milestone 2 cost check: one simulated active month, 4 opens per real day.
 *
 * Token counts come from the mock provider's text (about 4 characters per token),
 * priced at the configured model's list price. It checks that the caps bound the
 * spend; it is an estimate, not a measurement of the real model.
 */
const BUDGET_USD = 0.15;
const DAYS = 30;
const OPENS_PER_DAY = 4;

let world: World;
afterAll(async () => {
  await world?.close();
});

describe("monthly LLM cost", () => {
  it(`stays at or under $${BUDGET_USD} for an active month`, async () => {
    world = await makeWorld();
    let id = await world.createActive();
    let lives = 1;
    world.advance(11 * MIN); // opens land late morning, when a decision is waiting

    for (let open = 0; open < DAYS * OPENS_PER_DAY; open++) {
      world.advance((24 / OPENS_PER_DAY) * 60 * MIN);
      const now = (await world.get(`/characters/${id}/now`)).body;

      if (now.status === "deceased") {
        expect((await world.get(`/characters/${id}/obituary`)).status).toBe(200);
        id = await world.createActive();
        lives++;
        continue;
      }
      if (now.recapAvailable) await world.get(`/characters/${id}/recap`);
      await world.get(`/characters/${id}/timeline`);
      const decision = now.pendingDecisions[0];
      if (decision) {
        await world.post(`/decisions/${decision.id}/choose`, { optionId: decision.defaultOptionId });
      }
    }

    const rows = await world.db.query(
      `SELECT contract, count(*)::int AS calls, sum(input_tokens)::int AS input,
              sum(output_tokens)::int AS output, sum(cost_usd)::float8 AS cost
       FROM llm_calls GROUP BY contract ORDER BY cost DESC`,
    );
    const total = await world.totalCost();
    console.log(
      [
        `Simulated month: ${DAYS} days x ${OPENS_PER_DAY} opens, ${lives} lives`,
        ...rows.map(
          (r) =>
            `  ${String(r.contract).padEnd(18)} calls=${String(r.calls).padStart(4)} in=${String(r.input).padStart(7)} out=${String(r.output).padStart(7)} $${Number(r.cost).toFixed(4)}`,
        ),
        `  TOTAL $${total.toFixed(4)} (budget $${BUDGET_USD})`,
      ].join("\n"),
    );

    expect(total).toBeGreaterThan(0);
    expect(total).toBeLessThanOrEqual(BUDGET_USD);

    // The plan cap holds on every real day of the month.
    const perDay = await world.db.query(
      `SELECT date_trunc('day', created_at) AS day, count(*)::int AS n
       FROM llm_calls WHERE contract = 'GenerateDayPlan' GROUP BY 1`,
    );
    for (const row of perDay) expect(row.n).toBeLessThanOrEqual(4);
  }, 300_000);
});
