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
  "GEMINI_API_KEY",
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
it("corrects a dal guess to aloo sabzi and keeps poori and halwa separate", async () => {
  process.env.DEEPSEEK_API_KEY = "test-key";
  let calls = 0;
  globalThis.fetch = async (_url, init) => {
    calls += 1;
    const body = JSON.parse(String(init?.body));
    if (calls === 1) {
      assert.ok(
        body.messages[1].content.some(
          (part: { type: string }) => part.type === "image_url",
        ),
      );
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  items: [
                    {
                      color: "yellow",
                      texture: "thin liquid gravy",
                      shape: "potato cubes",
                      container: "katori",
                      cooking: "oily curry",
                      taste: "savory",
                      portion: "1 katori",
                      nameHint: "dal",
                    },
                    {
                      color: "golden",
                      texture: "fried puffed",
                      shape: "round bread",
                      container: "plate",
                      cooking: "fried",
                      taste: "savory",
                      portion: "2 pieces",
                      nameHint: "roti",
                    },
                    {
                      color: "brown",
                      texture: "glossy grainy",
                      shape: "pudding",
                      container: "katori",
                      cooking: "ghee",
                      taste: "sweet",
                      portion: "1 katori",
                      nameHint: "halwa",
                    },
                  ],
                }),
              },
            },
          ],
        }),
      );
    }
    return new Response(
      JSON.stringify({
        choices: [
          {
            message: {
              content: JSON.stringify({
                choices: [
                  { index: 0, dish_id: "dal-tadka", confidence: 0.5 },
                  { index: 1, dish_id: "roti", confidence: 0.5 },
                  { index: 2, dish_id: "suji-halwa", confidence: 0.8 },
                ],
              }),
            },
          },
        ],
      }),
    );
  };
  const result = await analyzeMealPhoto(input);
  assert.equal(result.scoringMode, "vision");
  assert.deepEqual(
    result.items.map((item) => item.foodId),
    ["aloo-sabzi", "poori", "suji-halwa"],
  );
  assert.equal(result.items[2]?.sweet, true);
  assert.ok((result.items[0]?.grams ?? 0) > 0);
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
