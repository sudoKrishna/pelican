import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { resetLooksMemory } from "./looks-data.js";
import { resetBillingMemory } from "./billing-store.js";
import { app } from "./app.js";

process.env.PELICAN_STORE = "memory";

type Json = Record<string, unknown>;

const SAMPLE_JPEG_BASE64 =
  "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAMCAgMCAgMDAwMEAwMDAwMGBQQEBAoKCwkJCQoMCwwLCwsLERISEhIYFBQUFBAUHCAsKCgoKCgoKCgoKCgoK/8QAtREAAgECBAQBAQEBAAAAAAAAAAcBAwQFBgcICQoLEAEREiMUFRYXGBka/9oADAMBAAIQAxAAAAGcP0d/eP/Z";

const originalFetch = globalThis.fetch;

async function request(
  path: string,
  init: RequestInit & { userId?: string; token?: string } = {},
) {
  const headers = new Headers(init.headers);
  headers.set("Content-Type", "application/json");
  if (init.userId) {
    headers.set("X-User-Id", init.userId);
  }
  if (init.token) {
    headers.set("Authorization", `Bearer ${init.token}`);
  }
  const response = await app.request(path, { ...init, headers });
  const body = (await response.json()) as Json;
  return { response, body };
}

async function signIn(email: string) {
  const { body } = await request("/api/v1/auth/session", {
    method: "POST",
    body: JSON.stringify({ email, displayName: "Glow" }),
  });
  return body as { userId: string; token: string };
}

async function startPro(token: string) {
  await request("/api/v1/billing/start-trial", {
    method: "POST",
    token,
    body: JSON.stringify({ plan: "pro" }),
  });
}

const onboarding = {
  displayName: "Glow",
  sex: "female",
  age: 27,
  heightCm: 168,
  weightKg: 62,
  targetWeightKg: 58,
  workoutFrequency: "3-5",
  goal: "lose",
  focusAreas: ["jawline", "leanness", "skin"],
  skinType: "combination",
  skinConcern: "dark-circles",
  sleepBand: "6-7",
  waterBand: "1.5-2.5",
};

function jsonResponse(content: unknown, status = 200) {
  return new Response(
    JSON.stringify({
      choices: [{ message: { content: JSON.stringify(content) } }],
    }),
    { status, headers: { "Content-Type": "application/json" } },
  );
}

function textResponse(content: string, status = 200) {
  return new Response(
    JSON.stringify({
      choices: [{ message: { content } }],
    }),
    { status, headers: { "Content-Type": "application/json" } },
  );
}

describe("deepseek provider", () => {
  beforeEach(() => {
    resetLooksMemory();
    resetBillingMemory();
    process.env.DEEPSEEK_API_KEY = "test-deepseek-key";
    process.env.DEEPSEEK_MODEL = "deepseek-flash";
    delete process.env.OPENAI_API_KEY;
    delete process.env.XAI_API_KEY;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    delete process.env.DEEPSEEK_API_KEY;
    delete process.env.DEEPSEEK_MODEL;
  });

  it("scores a face scan from mocked DeepSeek vision JSON", async () => {
    const calls: Array<{ url: string; body: Json }> = [];
    globalThis.fetch = (async (input, init) => {
      const url = String(input);
      const body = JSON.parse(String(init?.body ?? "{}")) as Json;
      calls.push({ url, body });
      assert.equal(url, "https://api.deepseek.com/chat/completions");
      assert.equal((init?.headers as Record<string, string>).Authorization, "Bearer test-deepseek-key");
      assert.equal(body.model, "deepseek-flash");
      return jsonResponse({
        overall: 7.4,
        potential: 8.5,
        jawline: 6.6,
        skin: 7.2,
        symmetry: 7.8,
        eyes: 7.1,
        hair: 7.0,
        harmony: 7.3,
        faceShape: "oval",
        bottleneckKey: "jawline",
        bottleneckTitle: "Sharpen jawline definition",
        bottleneckAdvice: "Debloat first, then run chin tucks.",
        notes: {
          jawline: { note: "Soft jaw right now.", guidance: "Chin tucks tonight." },
          skin: { note: "Even texture.", guidance: "Keep the short stack." },
          symmetry: { note: "Balanced.", guidance: "Keep lighting consistent." },
          eyes: { note: "Rested.", guidance: "Protect sleep." },
          hair: { note: "Clean frame.", guidance: "Keep the neckline tidy." },
          harmony: { note: "One lever left.", guidance: "Work the jaw first." },
        },
        concerns: [
          {
            type: "dark_circles",
            severity: "mild",
            confidence: 0.7,
            region: "under_eye_left",
            bbox: { x: 0.3, y: 0.36, w: 0.14, h: 0.08 },
            note: "A mild shadow under the left eye.",
          },
          {
            type: "not_a_concern",
            severity: "mild",
            confidence: 0.4,
            region: "chin",
            note: "Should be dropped.",
          },
        ],
      });
    }) as typeof fetch;

    const session = await signIn("scan-ai@pelican.test");
    await request("/api/v1/profile/onboarding", {
      method: "PUT",
      token: session.token,
      body: JSON.stringify(onboarding),
    });
    await startPro(session.token);

    const scan = await request("/api/v1/scans", {
      method: "POST",
      token: session.token,
      body: JSON.stringify({
        frontPhotoBase64: SAMPLE_JPEG_BASE64,
        sidePhotoBase64: SAMPLE_JPEG_BASE64,
        source: "camera",
      }),
    });

    assert.equal(scan.response.status, 201);
    assert.equal(scan.body.scoringMode, "vision");
    assert.equal(scan.body.overallScore, 7.4);
    assert.equal(scan.body.jawline, 6.6);
    assert.equal(scan.body.faceShape, "oval");
    assert.equal((scan.body.topBottleneck as Json).title, "Sharpen jawline definition");
    assert.equal(calls.length, 1);
    const messages = calls[0]?.body.messages as Array<{ content: unknown }>;
    const userContent = messages[1]?.content as Array<{ type: string }>;
    assert.equal(userContent.filter((part) => part.type === "image_url").length, 2);
    const concerns = scan.body.concerns as Array<{ type: string }>;
    assert.equal(concerns.length, 1);
    assert.equal(concerns[0]?.type, "dark_circles");

    const mapped = await request(`/api/v1/scans/${String(scan.body.id)}/concerns`, {
      token: session.token,
    });
    assert.equal(mapped.response.status, 200);
    assert.equal((mapped.body.concerns as unknown[]).length, 1);
    assert.match(String(mapped.body.disclaimer), /not medical advice/i);

    const added = await request("/api/v1/protocol/from-concern", {
      method: "POST",
      token: session.token,
      body: JSON.stringify({
        scanId: scan.body.id,
        concernType: "dark_circles",
        track: "natural",
      }),
    });
    assert.equal(added.response.status, 201);
    assert.ok(Array.isArray(added.body.items));
  });

  it("falls back to deterministic scan scoring when DeepSeek fails", async () => {
    globalThis.fetch = (async () => new Response("nope", { status: 500 })) as typeof fetch;

    const session = await signIn("scan-fallback@pelican.test");
    await request("/api/v1/profile/onboarding", {
      method: "PUT",
      token: session.token,
      body: JSON.stringify(onboarding),
    });
    await startPro(session.token);

    const scan = await request("/api/v1/scans", {
      method: "POST",
      token: session.token,
      body: JSON.stringify({
        frontPhotoBase64: SAMPLE_JPEG_BASE64,
        source: "camera",
      }),
    });

    assert.equal(scan.response.status, 201);
    assert.equal(scan.body.scoringMode, "deterministic");
    assert.equal(typeof scan.body.overallScore, "number");
  });

  it("returns a DeepSeek coach reply grounded in profile context", async () => {
    globalThis.fetch = (async (_input, init) => {
      const body = JSON.parse(String(init?.body ?? "{}")) as {
        messages?: Array<{ role: string; content: string }>;
      };
      const system = body.messages?.[0]?.content ?? "";
      assert.match(system, /looks coach/i);
      assert.match(system, /combination/);
      return textResponse("Drink water first, then finish the morning de-puff.");
    }) as typeof fetch;

    const session = await signIn("coach-ai@pelican.test");
    await request("/api/v1/profile/onboarding", {
      method: "PUT",
      token: session.token,
      body: JSON.stringify(onboarding),
    });
    await startPro(session.token);

    const posted = await request("/api/v1/coach/messages", {
      method: "POST",
      token: session.token,
      body: JSON.stringify({ content: "Why am I puffy today?" }),
    });
    assert.equal(posted.response.status, 201);
    assert.equal(posted.body.reply, "Drink water first, then finish the morning de-puff.");
  });

  it("falls back to the rule-based coach when DeepSeek times out", async () => {
    globalThis.fetch = (async () => {
      throw new Error("aborted");
    }) as typeof fetch;

    const session = await signIn("coach-fallback@pelican.test");
    await request("/api/v1/profile/onboarding", {
      method: "PUT",
      token: session.token,
      body: JSON.stringify(onboarding),
    });
    await startPro(session.token);

    const posted = await request("/api/v1/coach/messages", {
      method: "POST",
      token: session.token,
      body: JSON.stringify({ content: "Why am I puffy today?" }),
    });
    assert.equal(posted.response.status, 201);
    assert.match(String(posted.body.reply), /water|sodium|Puffiness/i);
  });

  it("estimates meal macros from a free-text description", async () => {
    globalThis.fetch = (async () =>
      jsonResponse({
        items: [
          {
            name: "dal",
            portion: "1 katori",
            calories: 180,
            proteinGrams: 9,
            carbGrams: 22,
            fatGrams: 5,
          },
        ],
        totals: {
          calories: 180,
          proteinGrams: 9,
          carbGrams: 22,
          fatGrams: 5,
          sodiumMg: 420,
        },
        sodiumMg: 420,
        bloatRisk: "moderate",
        summary: "You're eating dal, about 180 kcal and 9 g protein",
        suggestions: [{ text: "Add a bowl of curd", iconKey: "curd-bowl" }],
      })) as typeof fetch;

    const session = await signIn("meal-text@pelican.test");
    await request("/api/v1/profile/onboarding", {
      method: "PUT",
      token: session.token,
      body: JSON.stringify(onboarding),
    });
    await startPro(session.token);

    const meal = await request("/api/v1/meals", {
      method: "POST",
      token: session.token,
      body: JSON.stringify({ description: "dal tadka", diet: "vegetarian" }),
    });
    assert.equal(meal.response.status, 201);
    assert.equal((meal.body.meal as Json).calories, 180);
    assert.equal((meal.body.meal as Json).sodiumMg, 420);
  });

  it("analyzes a meal photo into items, totals, suggestions, and icon keys", async () => {
    globalThis.fetch = (async (_input, init) => {
      const body = JSON.parse(String(init?.body ?? "{}")) as {
        messages?: Array<{ content: unknown }>;
        response_format?: { type?: string };
      };
      assert.equal(body.response_format?.type, "json_object");
      const user = body.messages?.[1]?.content as Array<{ type: string }>;
      assert.ok(user.some((part) => part.type === "image_url"));
      return jsonResponse({
        items: [
          {
            name: "dal",
            portion: "1 katori",
            calories: 180,
            proteinGrams: 9,
            carbGrams: 22,
            fatGrams: 5,
          },
          {
            name: "rice",
            portion: "1 katori",
            calories: 200,
            proteinGrams: 4,
            carbGrams: 44,
            fatGrams: 1,
          },
          {
            name: "paneer",
            portion: "80 g",
            calories: 240,
            proteinGrams: 15,
            carbGrams: 4,
            fatGrams: 18,
          },
        ],
        totals: {
          calories: 620,
          proteinGrams: 28,
          carbGrams: 70,
          fatGrams: 24,
          sodiumMg: 740,
        },
        sodiumMg: 740,
        bloatRisk: "moderate",
        summary: "You're eating dal, rice and paneer, about 620 kcal and 28 g protein",
        suggestions: [
          { text: "Add paneer or tofu", iconKey: "paneer-tofu" },
          { text: "Add a glass of milk", iconKey: "milk-bottle" },
          { text: "Keep the next plate lighter on salt", iconKey: null },
        ],
      });
    }) as typeof fetch;

    const session = await signIn("meal-photo@pelican.test");
    await request("/api/v1/profile/onboarding", {
      method: "PUT",
      token: session.token,
      body: JSON.stringify(onboarding),
    });
    await startPro(session.token);

    const analyzed = await request("/api/v1/meals/analyze", {
      method: "POST",
      token: session.token,
      body: JSON.stringify({
        photoBase64: SAMPLE_JPEG_BASE64,
        diet: "vegetarian",
      }),
    });
    assert.equal(analyzed.response.status, 200);
    assert.equal(analyzed.body.scoringMode, "vision");
    assert.equal((analyzed.body.items as unknown[]).length, 3);
    assert.equal(typeof (analyzed.body.totals as Json).calories, "number");
    assert.ok(((analyzed.body.totals as Json).calories as number) > 0);
    assert.match(String(analyzed.body.summary), /dal, rice and paneer/);
    const suggestions = analyzed.body.suggestions as Array<{
      text: string;
      iconKey: string | null;
    }>;
    assert.equal(suggestions[0]?.iconKey, "paneer-tofu");
    assert.equal(suggestions[1]?.iconKey, "milk-bottle");
    assert.equal(suggestions[2]?.iconKey, null);

    const logged = await request("/api/v1/meals", {
      method: "POST",
      token: session.token,
      body: JSON.stringify({
        name: "Dal, rice, paneer",
        calories: 620,
        proteinGrams: 28,
        carbGrams: 70,
        fatGrams: 24,
        sodiumMg: 740,
      }),
    });
    assert.equal(logged.response.status, 201);
    assert.equal((logged.body.meal as Json).calories, 620);
  });

  it("accepts base64url meal photos and loose vision JSON", async () => {
    const calls: Array<{ body: Json }> = [];
    globalThis.fetch = (async (_input, init) => {
      const body = JSON.parse(String(init?.body ?? "{}")) as Json;
      calls.push({ body });
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  items: [
                    {
                      name: "dal",
                      portion: 1,
                      calories: "180",
                      proteinGrams: "9",
                      carbGrams: "22",
                      fatGrams: "5",
                    },
                  ],
                  totals: { calories: "180", proteinGrams: "9", carbGrams: "22", fatGrams: "5", sodiumMg: "400" },
                  summary: "You're eating dal, about 180 kcal and 9 g protein",
                  suggestions: [{ text: "Add a glass of milk", iconKey: "milk-bottle" }],
                }),
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }) as typeof fetch;

    const session = await signIn("meal-loose@pelican.test");
    await request("/api/v1/profile/onboarding", {
      method: "PUT",
      token: session.token,
      body: JSON.stringify(onboarding),
    });
    await startPro(session.token);

    const urlSafe = SAMPLE_JPEG_BASE64.replaceAll("+", "-").replaceAll("/", "_");
    const analyzed = await request("/api/v1/meals/analyze", {
      method: "POST",
      token: session.token,
      body: JSON.stringify({ photoBase64: urlSafe }),
    });
    assert.equal(analyzed.response.status, 200);
    assert.equal(analyzed.body.scoringMode, "vision");
    assert.equal((analyzed.body.items as Array<{ portion: string }>)[0]?.portion, "1");
    const messages = calls[0]?.body.messages as Array<{ content: Array<{ image_url?: { url: string } }> }>;
    const imageUrl = messages[1]?.content.find((part) => part.image_url)?.image_url?.url ?? "";
    assert.match(imageUrl, /^data:image\/jpeg;base64,/);
    assert.equal(imageUrl.includes("-"), false);
  });

  it("falls back when meal photo analysis cannot use DeepSeek", async () => {
    globalThis.fetch = (async () => new Response("fail", { status: 503 })) as typeof fetch;

    const session = await signIn("meal-photo-fallback@pelican.test");
    await request("/api/v1/profile/onboarding", {
      method: "PUT",
      token: session.token,
      body: JSON.stringify(onboarding),
    });
    await startPro(session.token);

    const analyzed = await request("/api/v1/meals/analyze", {
      method: "POST",
      token: session.token,
      body: JSON.stringify({ photoBase64: SAMPLE_JPEG_BASE64 }),
    });
    assert.equal(analyzed.response.status, 200);
    assert.equal(analyzed.body.scoringMode, "deterministic");
    assert.ok(Array.isArray(analyzed.body.suggestions));
    const suggestions = analyzed.body.suggestions as Array<{ iconKey: string | null }>;
    assert.ok(suggestions.every((item) => item.iconKey === null || typeof item.iconKey === "string"));
  });
});
