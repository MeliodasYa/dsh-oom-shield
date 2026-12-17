/**
 * OOM, unbounded cache, full-table ORM load, unthrottled fanout & listener leak scanner.
 */
import path from "node:path";

const ELIGIBLE_EXTS = new Set([".js", ".mjs", ".cjs", ".jsx", ".ts", ".mts", ".cts", ".tsx", ".py"]);

export function isEligibleOomFile(filePath) {
  return ELIGIBLE_EXTS.has(path.extname(String(filePath || "")).toLowerCase());
}

function stripCommentsPreserveLines(code, isPy) {
  if (isPy) return String(code || "").split("\n").map((l) => l.replace(/#.*$/, "")).join("\n");
  return String(code || "")
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "))
    .replace(/\/\/[^\n]*/g, "");
}

export function scanOomText(rawText, fileLabel = "service.ts") {
  const isPy = fileLabel.toLowerCase().endsWith(".py");
  const cleaned = stripCommentsPreserveLines(rawText, isPy);
  const lines = cleaned.split(/\r?\n/);
  const findings = [];

  const push = ({ ruleId, severity, line, snippet, message, fixHint }) => {
    findings.push({ ruleId, severity, file: fileLabel, line, snippet: String(snippet || "").trim().slice(0, 140), message, fixHint });
  };

  // 1. Unbounded module-level Map/Set cache (grows forever via .set/.add with zero eviction/delete/max)
  if (!isPy) {
    const cacheVarRe = /(?:const|let)\s+([A-Za-z0-9_$]*(?:cache|store|memo|seen|sessions|history)[A-Za-z0-9_$]*)\s*=\s*new\s+(?:Map|Set)\s*\(/gi;
    let m;
    while ((m = cacheVarRe.exec(cleaned)) !== null) {
      const varName = m[1];
      const lineNum = cleaned.slice(0, m.index).split("\n").length;
      const mutates = new RegExp(`\\b${varName}\\.(?:set|add)\\s*\\(`).test(cleaned);
      const hasEviction = new RegExp(`\\b${varName}\\.(?:delete|clear)\\b|MAX_|maxSize|BoundedLru`, "i").test(cleaned);
      if (mutates && !hasEviction) {
        push({
          ruleId: "UNBOUNDED_MODULE_CACHE",
          severity: "HIGH",
          line: lineNum,
          snippet: lines[lineNum - 1] || varName,
          message: `In-memory cache '${varName}' grows indefinitely with .set()/.add() and lacks size limit or eviction.`,
          fixHint: "Replace with a bounded LRU + TTL cache (maxEntries cap) or external Redis/store.",
        });
      }
    }
  }

  let inHandlerScope = false;
  let handlerBrace = 0;
  let braceDepth = 0;

  for (let i = 0; i < lines.length; i += 1) {
    const lineNum = i + 1;
    const line = lines[i];
    if (!line.trim()) continue;
    const win = `${line}\n${lines[i + 1] || ""}\n${lines[i + 2] || ""}`;

    if (/(?:app\.(?:get|post|put|delete|use)|router\.(?:get|post)|createServer|export\s+(?:async\s+)?function\s+(?:GET|POST|handler)|def\s+\w+\([^)]*request)/.test(line)) {
      inHandlerScope = true;
      handlerBrace = braceDepth;
    }

    // 2. Unbounded ORM query loading all rows into RAM
    const ormM = /\.(?:findMany|find)\s*\(\s*(?:\{\s*\})?\s*\)/.exec(line) || /\.(?:objects\.all|all)\s*\(\s*\)/.exec(line);
    if (ormM && !/\b(?:take|limit|slice|paginate|first)\b/i.test(win)) {
      push({
        ruleId: "UNBOUNDED_ORM_QUERY_ALL",
        severity: "HIGH",
        line: lineNum,
        snippet: line,
        message: "Unpaginated ORM query loads entire table into process heap at once (OOM under table growth).",
        fixHint: "Pass cursor/keyset pagination (`take`/`limit`) or stream batches cleanly.",
      });
    }

    // 3. Whole-file RAM buffering inside request handler
    if (inHandlerScope) {
      const readAllM = /\b(?:fs\.readFileSync|readFileSync|fs\.promises\.readFile|await\s+readFile|\.arrayBuffer\s*\(\))\b/.exec(line);
      if (readAllM) {
        push({
          ruleId: "WHOLE_FILE_RAM_BUFFERING_IN_HANDLER",
          severity: "HIGH",
          line: lineNum,
          snippet: line,
          message: `Whole-file RAM buffering (${readAllM[0]}) inside HTTP handler spikes heap per concurrent upload/download.`,
          fixHint: "Stream payloads using `fs.createReadStream` + `stream/promises.pipeline()`.",
        });
      }

      // 5. Per-request listener or interval leak
      const leakM = /\b(?:process\.on|emitter\.on|\.addListener)\s*\(/.exec(line) || /\bsetInterval\s*\(/.exec(line);
      if (leakM && !/\b(?:clearInterval|removeListener|off\b|\bonce\s*\()/.test(win)) {
        push({
          ruleId: "PER_REQUEST_LISTENER_OR_TIMER_LEAK",
          severity: "CRITICAL",
          line: lineNum,
          snippet: line,
          message: "Registering persistent EventEmitter listener or uncleaned setInterval inside request handler causes MaxListenersExceeded & OOM.",
          fixHint: "Use `.once()` + guaranteed `clearInterval`/cleanup on `req.on('close')`, or hoist listener to startup.",
        });
      }
    }

    // 4. Unthrottled concurrent fanout (Promise.all(arr.map(...)) / asyncio.gather(*[...]))
    const fanoutM = isPy
      ? /\basyncio\.gather\s*\(\s*\*\s*\[/.exec(line)
      : /Promise\.all\s*\(\s*[A-Za-z0-9_$.]+\.map\s*\(/.exec(line);
    if (fanoutM && !/(?:limit|concurrency|Semaphore|pLimit|chunk|batch)/i.test(cleaned)) {
      push({
        ruleId: "UNTHROTTLED_CONCURRENT_FANOUT",
        severity: "HIGH",
        line: lineNum,
        snippet: line,
        message: "Unthrottled fan-out fires all concurrent promises/coroutines at once, risking socket/heap exhaustion.",
        fixHint: "Bound concurrency with a worker pool (`mapWithConcurrency(items, 5, fn)`) or `asyncio.Semaphore(5)`.",
      });
    }

    for (const ch of line) {
      if (ch === "{") braceDepth += 1;
      else if (ch === "}") {
        braceDepth = Math.max(0, braceDepth - 1);
        if (inHandlerScope && braceDepth <= handlerBrace) inHandlerScope = false;
      }
    }
  }

  return findings;
}
