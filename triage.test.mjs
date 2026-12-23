import assert from "node:assert/strict";
import { once } from "node:events";
import { after, test } from "node:test";

process.env.PORT = "0";
const { server } = await import("./server.mjs");
after(() => server.close());
if (!server.listening) await once(server, "listening");
const url = `http://127.0.0.1:${server.address().port}/api/triage`;

async function check(body, code, expected) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
  });
  assert.equal(response.status, code);
  assert.deepEqual(await response.json(), expected);
}

for (const body of ["", "{", "null", "{}", '{"text":42}', '{"text":""}', '{"text":"  "}']) {
  test(`invalid input: ${body}`, () => check(body, 400, { status: "invalid_input" }));
}

for (const [text, topic] of [["Доставка", "delivery"], ["Цена", "pricing"], ["Здравствуйте", "other"]]) {
  test(topic, () => check(JSON.stringify({ text }), 200, {
    status: "ready", topic, draft: "Спасибо за обращение. Уточним детали заявки.",
  }));
}

for (const text of ["[error]", "[bad-json]", "[bad-topic]", "[empty-draft]", "[timeout]"]) {
  test(text, async () => {
    const start = performance.now();
    await check(JSON.stringify({ text }), 200, {
      status: "manual_review", topic: null, draft: null,
    });
    if (text === "[timeout]") assert.ok(performance.now() - start < 900);
  });
}
