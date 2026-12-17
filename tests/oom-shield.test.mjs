import assert from "node:assert/strict";
import test from "node:test";
import { apply as applyPlugin } from "../index.mjs";
import { scanOomText } from "../server/scanner.mjs";
import { generateBoundedHelpers } from "../server/templates.mjs";

test("Catches all 5 OOM & listener leak patterns in JS/TS and Python", () => {
  const leakyJs = `
const userCache = new Map();
export function GET(req, res) {
  userCache.set(req.id, { big: 1 });
  emitter.on("tick", () => res.write("hi"));
  const data = fs.readFileSync("huge.bin");
  return prisma.logs.findMany();
}
export async function syncAll(ids) {
  return Promise.all(ids.map((id) => fetchItem(id)));
}
`;
  const rules = new Set(scanOomText(leakyJs, "routes/export.ts").map((f) => f.ruleId));
  assert.ok(rules.has("UNBOUNDED_MODULE_CACHE"));
  assert.ok(rules.has("PER_REQUEST_LISTENER_OR_TIMER_LEAK"));
  assert.ok(rules.has("WHOLE_FILE_RAM_BUFFERING_IN_HANDLER"));
  assert.ok(rules.has("UNBOUNDED_ORM_QUERY_ALL"));
  assert.ok(rules.has("UNTHROTTLED_CONCURRENT_FANOUT"));

  const pyRules = new Set(scanOomText("async def run(xs):\n  return await asyncio.gather(*[go(x) for x in xs])\n", "jobs.py").map((f) => f.ruleId));
  assert.ok(pyRules.has("UNTHROTTLED_CONCURRENT_FANOUT"));
});

test("Bounded helpers template passes self-audit cleanly", () => {
  const js = generateBoundedHelpers({ lang: "js" });
  assert.equal(scanOomText(js.code, "helpers.mjs").length, 0);
});

test("Cordis plugin registration enforces ownerAdmission 403/200", async () => {
  const routes = []; const tools = [];
  applyPlugin({
    inject(deps, fn) {
      if (deps.includes("tools")) fn({ tools: { register: (t) => tools.push(t) } });
      if (deps.includes("webServer")) fn({ connection: { admit: () => ({ peer: { principal: { kind: "owner" } } }) }, webServer: { register: (r) => routes.push(r) } });
    },
  });
  assert.equal(tools.length, 2);
  let status = 0;
  const res = { headersSent: false, writeHead(s) { status = s; }, end() {} };
  await routes[0].handler({ url: "/dsh-oom-shield/api/state", method: "GET" }, res, { principal: { kind: "guest" } });
  assert.equal(status, 403);
  await routes[0].handler({ url: "/dsh-oom-shield/api/state", method: "GET" }, res, { principal: { kind: "owner" } });
  assert.equal(status, 200);
});
