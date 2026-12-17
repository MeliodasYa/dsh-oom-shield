/**
 * dsh-oom-shield — Host Entry (Cordis plugin).
 */
import { ownerAdmission, sendJson } from "./server/auth.mjs";
import { createOomShieldService } from "./server/service.mjs";

export const name = "dsh-oom-shield";
const API_PREFIX = "/dsh-oom-shield/api";

export function apply(ctx) {
  const service = createOomShieldService({ ctx });

  ctx.on?.("fs/write-intent", (payload) => {
    try {
      const target = payload?.path || payload?.filePath || "";
      const content = payload?.content || payload?.new_content || "";
      if (target && content) service.observeWriteIntent(target, content);
    } catch {}
  });

  ctx.inject?.(["tools"], (toolCtx) => {
    const tools = toolCtx?.tools;
    if (!tools?.register) return;
    tools.register({
      name: "oom_shield_scan",
      description: "Scan JS/TS and Python code for unbounded Map/Set caches, unpaginated ORM findMany()/objects.all(), whole-file RAM buffering inside handlers, unthrottled Promise.all/asyncio.gather fan-outs, and per-request listener/timer leaks.",
      parameters: { type: "object", properties: { files: { type: "array", items: { type: "string" } } } },
      output: { schema: { type: "string" }, render: (_args, value) => [{ type: "text", text: String(value) }] },
      async execute(args = {}) { return JSON.stringify(service.scanWorkspace(args), null, 2); },
    });
    tools.register({
      name: "oom_shield_generate_helpers",
      description: "Generate zero-dependency BoundedLruMap and mapWithConcurrency helpers in JS or Python.",
      parameters: { type: "object", properties: { lang: { type: "string", enum: ["js", "python"] } } },
      output: { schema: { type: "string" }, render: (_args, value) => [{ type: "text", text: String(value) }] },
      async execute(args = {}) { return JSON.stringify(service.generateHelpers(args), null, 2); },
    });
  });

  ctx.inject?.(["connection", "webServer"], (webCtx) => {
    const registerFn = () =>
      webCtx.webServer.register({
        kind: "prefix",
        path: API_PREFIX,
        auth: "required",
        handler: async (req, res, peer) => {
          const admission = ownerAdmission(webCtx.connection, req, peer);
          if (!admission.ok) { sendJson(res, admission.status, { ok: false, error: "unauthorized" }); return; }
          let url;
          try { url = new URL(req.url || "/", "http://localhost"); }
          catch { sendJson(res, 400, { ok: false, error: "invalid-url" }); return; }
          const route = url.pathname.slice(API_PREFIX.length) || "/";
          try { await service.handleHttp(req, res, { route, url, method: req.method || "GET" }); }
          catch (error) {
            ctx.logger?.warn?.(`[dsh-oom-shield] API error: ${String(error?.message || error)}`);
            sendJson(res, 500, { ok: false, error: "internal", message: String(error?.message || error) });
          }
        },
      });
    if (typeof webCtx.effect === "function") webCtx.effect(registerFn, "dsh-oom-shield: API routes");
    else registerFn();
  });
}

export default { name, apply };
