import assert from "node:assert/strict";
import { afterEach, beforeEach, it } from "node:test";
import { analyzeMealPhoto } from "./meals-ai.js";
import type { UserProfile } from "@pelican/shared";

const originalFetch = globalThis.fetch;
const keys = [
  "MEAL_VISION_PROVIDER",
  "DEEPSEEK_API_KEY",
  "OPENAI_API_KEY",
  "XAI_API_KEY",
] as const;
let saved: Record<string, string | undefined>;
beforeEach(() => {
  saved = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
  keys.forEach((key) => delete process.env[key]);
});
afterEach(() => {
  globalThis.fetch = originalFetch;
  keys.forEach((key) => {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  });
});
const input = {
  user: {} as UserProfile,
  payload: { photoBase64: "a".repeat(64), diet: "vegetarian" as const },
  consumedCalories: 0,
  consumedProtein: 0,
};
it("missing credentials return no invented foods or nutrition", async () => {
  globalThis.fetch = async () => {
    throw new Error("must not fetch");
  };
  const result = await analyzeMealPhoto(input);
  assert.deepEqual(result.items, []);
  assert.equal(result.totals.calories, 0);
  assert.equal(result.scoringMode, "deterministic");
});
it("provider errors return no canned plate", async () => {
  process.env.DEEPSEEK_API_KEY = "test-key";
  globalThis.fetch = async () => new Response("Unavailable", { status: 503 });
  const result = await analyzeMealPhoto(input);
  assert.deepEqual(result.items, []);
  assert.equal(result.totals.proteinGrams, 0);
});
it("does not silently fall back to a different provider when the selected key is missing", async () => {
  process.env.MEAL_VISION_PROVIDER = "openai";
  process.env.DEEPSEEK_API_KEY = "test-key";
  let called = false;
  globalThis.fetch = async () => {
    called = true;
    throw new Error("unexpected call");
  };
  const result = await analyzeMealPhoto(input);
  assert.equal(called, false);
  assert.deepEqual(result.items, []);
});
it("preserves visible food identities and portion nutrition without promoting alternative candidates", async () => {
  process.env.DEEPSEEK_API_KEY = "test-key";
  const items = [
    {
      name: "Unidentified potato dish",
      candidates: [{ name: "paneer", confidence: 0.1 }],
    },
    { name: "Rice" },
    { name: "Puri" },
    { name: "Suji halwa" },
  ].map((item) => ({
    ...item,
    portion: "half serving",
    calories: 100,
    proteinGrams: 2,
    carbGrams: 15,
    fatGrams: 3,
  }));
  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(String(init?.body));
    assert.ok(
      body.messages[1].content.some(
        (part: { type: string }) => part.type === "image_url",
      ),
    );
    return new Response(
      JSON.stringify({
        choices: [{ message: { content: JSON.stringify({ items }) } }],
      }),
    );
  };
  const result = await analyzeMealPhoto(input);
  assert.equal(result.scoringMode, "vision");
  assert.deepEqual(
    result.items.map((item) => item.name),
    items.map((item) => item.name),
  );
  assert.equal(result.totals.calories, 400);
  assert.equal(result.items[3]?.sweet, true);
});

it("mobile fallback refuses to infer meals from photo filenames or diet", async () => {
  const { estimateMealLocal } =
    await import("../../mobile/src/mealEstimate.js");
  for (const uri of [
    "file:///plate.jpg",
    "file:///paneer-roti-curd.jpg",
    "content://photos/123",
  ]) {
    assert.equal(
      estimateMealLocal({ photoUri: uri, diet: "vegetarian" }),
      null,
    );
  }
  assert.match(
    estimateMealLocal({ photoUri: "sample-plate" })!.summary,
    /Demo only/,
  );
});
