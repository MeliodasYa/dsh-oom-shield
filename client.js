/**
 * dsh-oom-shield — Browser UI (Apple HIG Memory & Backpressure Workbench, zero external deps).
 */
window.__ModuleLoader__.load({
  id: "dsh-oom-shield",
  factory: (require) => {
    const React = require("react");
    const { useState, useEffect, useCallback } = React;
    const h = React.createElement;

    const PANEL_ID = "dsh-oom-shield-panel";
    const SIDE_ID = "dsh-oom-shield-side";
    const API_BASE = "/dsh-oom-shield/api";
    const STYLE_ID = "dsh-oom-shield-style";

    const I18N = {
      en: {
        title: "OOM Shield",
        subtitle: "Unbounded Caches · Full-Table ORM · Handler RAM Buffering · Unthrottled Fanout · Listener Leaks",
        auditTab: "Memory Risks",
        helpersTab: "Bounded Helpers",
        filesScanned: "Files Scanned",
        hits: "OOM Hazards",
        critical: "Critical (Leaks)",
        liveAlerts: "Live Alerts",
        scanBtn: "Scan Memory Risks",
        scanning: "Scanning...",
        genBtn: "Generate LRU & Pool Helpers",
        noScan: "Click Scan Memory Risks to uncover unbounded Map caches, ORM findMany() loads, and per-request listener leaks.",
        cleanMsg: "Zero unbounded caches, ORM dumps, RAM buffers, or handler listener leaks detected.",
      },
      zh: {
        title: "OOM Shield 内存防爆盾",
        subtitle: "无界 Map 缓存 · 整表查库 · 全文件读入内存 · 无并发上限与请求内监听器泄漏",
        auditTab: "内存泄漏隐患",
        helpersTab: "限流/LRU 模板",
        filesScanned: "已扫文件",
        hits: "OOM 隐患",
        critical: "高危 (句柄泄漏)",
        liveAlerts: "写入告警",
        scanBtn: "扫描内存隐患",
        scanning: "正在诊断...",
        genBtn: "生成 LRU 与并发池代码",
        noScan: "点击「扫描内存隐患」，抓出越积越胖的全局 Map、不分页查库与接口内泄漏监听。",
        cleanMsg: "未发现无界缓存、全表加载、非流式大文件缓冲或请求监听器泄漏！",
      },
    };

    const CSS = `
.om-root { --om-bg:#f5f5f7; --om-surface:#ffffff; --om-glass:rgba(255,255,255,0.78); --om-fill:rgba(118,118,128,0.12); --om-border:rgba(60,60,67,0.12); --om-text:#1d1d1f; --om-text-2:rgba(29,29,31,0.68); --om-blue:#0071e3; --om-green:#248a3d; --om-red:#d70015; --om-red-tint:rgba(255,59,48,0.14); --om-font:-apple-system,BlinkMacSystemFont,"SF Pro Display","SF Pro Text","PingFang SC",sans-serif; --om-mono:ui-monospace,"SF Mono",Menlo,Consolas,monospace; font-family:var(--om-font); color:var(--om-text); background:var(--om-bg); height:100%; display:flex; flex-direction:column; overflow:hidden; -webkit-font-smoothing:antialiased; }
html.dark .om-root,[data-theme="dark"] .om-root,[data-color-mode="dark"] .om-root { --om-bg:#000000; --om-surface:#1c1c1e; --om-glass:rgba(28,28,30,0.78); --om-fill:rgba(118,118,128,0.24); --om-border:rgba(255,255,255,0.12); --om-text:#f5f5f7; --om-text-2:rgba(245,245,247,0.70); --om-blue:#0a84ff; --om-green:#30d158; --om-red:#ff453a; --om-red-tint:rgba(255,69,58,0.18); }
@media (prefers-color-scheme:dark) { .om-root { --om-bg:#000000; --om-surface:#1c1c1e; --om-glass:rgba(28,28,30,0.78); --om-fill:rgba(118,118,128,0.24); --om-border:rgba(255,255,255,0.12); --om-text:#f5f5f7; --om-text-2:rgba(245,245,247,0.70); --om-blue:#0a84ff; --om-green:#30d158; --om-red:#ff453a; --om-red-tint:rgba(255,69,58,0.18); } }
.om-num { font-variant-numeric:tabular-nums; }
.om-bar { display:flex; align-items:center; justify-content:space-between; gap:10px; padding:12px 16px; background:var(--om-glass); backdrop-filter:blur(20px) saturate(180%); border-bottom:1px solid var(--om-border); flex-wrap:wrap; }
.om-seg { display:inline-flex; padding:2px; gap:2px; background:var(--om-fill); border-radius:10px; }
.om-seg button { border:0; background:transparent; color:var(--om-text-2); font-size:12px; font-weight:500; padding:4px 10px; border-radius:8px; cursor:pointer; }
.om-seg button[aria-selected="true"] { background:var(--om-surface); color:var(--om-text); box-shadow:0 1px 3px rgba(0,0,0,0.12); }
.om-btn { border:0; border-radius:9999px; font-size:12px; font-weight:500; padding:6px 13px; cursor:pointer; background:var(--om-fill); color:var(--om-text); }
.om-btn-primary { background:var(--om-blue); color:#fff; }
.om-body { flex:1; overflow-y:auto; padding:14px 16px; display:flex; flex-direction:column; gap:12px; }
.om-bento { display:grid; grid-template-columns:repeat(auto-fit,minmax(135px,1fr)); gap:10px; }
.om-card { background:var(--om-surface); border:1px solid var(--om-border); border-radius:14px; padding:13px 15px; }
.om-kpi-label { font-size:11px; color:var(--om-text-2); font-weight:500; }
.om-kpi-val { font-size:21px; font-weight:600; letter-spacing:-0.025em; margin-top:3px; }
.om-pill { display:inline-flex; align-items:center; gap:6px; padding:3px 9px; border-radius:9999px; font-size:11px; font-weight:600; border:1px solid var(--om-border); background:var(--om-fill); cursor:pointer; }
.om-badge { display:inline-flex; align-items:center; padding:2px 8px; border-radius:9999px; font-size:11px; font-weight:600; }
`;

    function ensureStyle() { if (typeof document !== "undefined" && !document.getElementById(STYLE_ID)) { const el = document.createElement("style"); el.id = STYLE_ID; el.textContent = CSS; document.head.appendChild(el); } }
    function ChipIcon({ size = 18 }) {
      return h("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.75, strokeLinecap: "round", strokeLinejoin: "round" },
        h("rect", { x: 5, y: 5, width: 14, height: 14, rx: 3 }), h("path", { d: "M9 12h6M9 9h6M9 15h4" })
      );
    }
    async function apiFetch(route, opts = {}) { const res = await fetch(`${API_BASE}${route}`, { headers: { "Content-Type": "application/json", ...(opts.headers || {}) }, ...opts }); return res.json(); }
    class ErrorBoundary extends React.Component {
      constructor(props) { super(props); this.state = { error: null }; }
      static getDerivedStateFromError(error) { return { error }; }
      render() { return this.state.error ? h("div", { className: "om-root", style: { padding: 16 } }, String(this.state.error.message || this.state.error)) : this.props.children; }
    }

    function OomShieldPanel({ defaultLang = "zh" }) {
      const [lang, setLang] = useState(defaultLang);
      const t = I18N[lang] || I18N.en;
      const [tab, setTab] = useState("audit");
      const [state, setState] = useState(null);
      const [scan, setScan] = useState(null);
      const [helpers, setHelpers] = useState(null);
      const [busy, setBusy] = useState(false);

      useEffect(() => { ensureStyle(); }, []);
      const refresh = useCallback(async () => { try { const r = await apiFetch("/state"); if (r?.ok) { setState(r); if (r.lastScan) setScan(r.lastScan); } } catch {} }, []);
      useEffect(() => { refresh(); }, [refresh]);

      async function runScan() { setBusy(true); try { const r = await apiFetch("/scan", { method: "POST", body: JSON.stringify({}) }); if (r?.ok) setScan(r); } finally { setBusy(false); } }
      async function runHelpers() { setBusy(true); try { setHelpers(await apiFetch("/helpers", { method: "POST", body: JSON.stringify({ lang: "js" }) })); } finally { setBusy(false); } }

      return h("div", { className: "om-root" },
        h("div", { className: "om-bar" },
          h("div", { style: { display: "flex", alignItems: "center", gap: 10 } }, h(ChipIcon, { size: 19 }),
            h("div", null, h("div", { style: { fontSize: 14, fontWeight: 600, letterSpacing: "-0.02em" } }, t.title), h("div", { style: { fontSize: 11, color: "var(--om-text-2)" } }, t.subtitle))
          ),
          h("div", { style: { display: "flex", alignItems: "center", gap: 8 } },
            h("div", { className: "om-seg" },
              h("button", { "aria-selected": tab === "audit", onClick: () => setTab("audit") }, t.auditTab),
              h("button", { "aria-selected": tab === "helpers", onClick: () => setTab("helpers") }, t.helpersTab)
            ),
            h("button", { className: "om-btn", onClick: () => setLang(lang === "zh" ? "en" : "zh") }, lang === "zh" ? "EN" : "中文"),
            h("button", { className: "om-btn om-btn-primary", disabled: busy, onClick: runScan }, busy ? t.scanning : t.scanBtn)
          )
        ),
        h("div", { className: "om-body" },
          h("div", { className: "om-bento om-num" },
            h("div", { className: "om-card" }, h("div", { className: "om-kpi-label" }, t.filesScanned), h("div", { className: "om-kpi-val" }, scan?.filesScanned ?? 0)),
            h("div", { className: "om-card" }, h("div", { className: "om-kpi-label" }, t.hits), h("div", { className: "om-kpi-val", style: { color: (scan?.totalFindings || 0) > 0 ? "var(--om-red)" : "var(--om-green)" } }, scan?.totalFindings ?? 0)),
            h("div", { className: "om-card" }, h("div", { className: "om-kpi-label" }, t.critical), h("div", { className: "om-kpi-val", style: { color: (scan?.criticalCount || 0) > 0 ? "var(--om-red)" : "var(--om-text)" } }, scan?.criticalCount ?? 0)),
            h("div", { className: "om-card" }, h("div", { className: "om-kpi-label" }, t.liveAlerts), h("div", { className: "om-kpi-val" }, state?.liveAlerts?.length ?? 0))
          ),
          tab === "audit" && (!scan ? h("div", { className: "om-card", style: { color: "var(--om-text-2)", fontSize: 13 } }, t.noScan)
            : scan.totalFindings === 0 ? h("div", { className: "om-card", style: { color: "var(--om-green)", fontSize: 13, fontWeight: 500 } }, t.cleanMsg)
            : h("div", { style: { display: "flex", flexDirection: "column", gap: 8 } },
                ...scan.findings.slice(0, 60).map((f, idx) => h("div", { key: idx, className: "om-card" },
                  h("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center" } },
                    h("span", { style: { fontFamily: "var(--om-mono)", fontWeight: 600, fontSize: 12.5 } }, `${f.file}:${f.line}`),
                    h("span", { className: "om-badge", style: { background: "var(--om-red-tint)", color: "var(--om-red)" } }, `${f.severity} · ${f.ruleId}`)
                  ),
                  h("div", { style: { fontSize: 12, color: "var(--om-text-2)", marginTop: 4 } }, f.message),
                  h("div", { style: { fontSize: 11.5, color: "var(--om-green)", marginTop: 4 } }, f.fixHint)
                )))),
          tab === "helpers" && h("div", { className: "om-card", style: { display: "flex", flexDirection: "column", gap: 10 } },
            h("div", null, h("button", { className: "om-btn om-btn-primary", disabled: busy, onClick: runHelpers }, t.genBtn)),
            helpers && h("pre", { style: { fontFamily: "var(--om-mono)", fontSize: 11.5, background: "var(--om-fill)", padding: "8px 10px", borderRadius: 10, margin: 0, overflowX: "auto" } }, helpers.code)
          )
        )
      );
    }

    function HeaderPill({ onClick }) {
      const [scan, setScan] = useState(null);
      useEffect(() => { ensureStyle(); let a = true; const l = async () => { try { const r = await apiFetch("/state"); if (a && r?.ok) setScan(r.lastScan); } catch {} }; l(); const t = setInterval(l, 15000); return () => { a = false; clearInterval(t); }; }, []);
      const c = scan?.totalFindings ?? 0;
      return h("button", { className: "om-pill om-num", onClick, title: "Open OOM Shield" },
        h("span", { style: { width: 7, height: 7, borderRadius: "50%", background: !scan ? "#8e8e93" : c > 0 ? "#ff3b30" : "#34c759", display: "inline-block" } }),
        h("span", null, scan ? `OOM · ${c} risks` : "OOM · Ready")
      );
    }

    function apply(ctx) {
      const lang = String(ctx?.locale?.current || (typeof navigator !== "undefined" ? navigator.language : "zh")).toLowerCase().startsWith("zh") ? "zh" : "en";
      const wrap = () => () => h(ErrorBoundary, null, h(OomShieldPanel, { defaultLang: lang }));
      try {
        ctx.slots?.inject?.("main", function* () { yield ctx.slots.register({ name: "main", key: PANEL_ID }, wrap()); });
        ctx.slots?.inject?.("sidebar.panellist", () => ctx.slots.register({ name: "sidebar.panellist", id: PANEL_ID, order: 69, label: () => "OOM Shield" }, () => h(ChipIcon, { size: 18 })));
      } catch {}
      try {
        ctx.effect?.(() => ctx.sidebarRightTabs?.register?.({
          id: SIDE_ID, kind: SIDE_ID, priority: "extension", title: () => "OOM Shield",
          guide: [{ id: "oomshield", order: 59, title: () => "OOM Shield", description: () => "Memory Leak & Backpressure Auditor" }],
        }), "dsh-oom-shield: side tab");
        ctx.slots?.inject?.("sidebar.right.pane.tab", () => ctx.slots.register({ name: "sidebar.right.pane.tab", key: SIDE_ID }, wrap()));
        ctx.slots?.inject?.("conversation.session.header.utilities", () => ctx.slots.register({ name: "conversation.session.header.utilities", id: "dsh-oom-shield-hdr", order: 41 }, () =>
          h(HeaderPill, { onClick: () => ctx.sidebarRight?.open?.({ kind: SIDE_ID }) || ctx.layout?.openPanel?.(PANEL_ID) })
        ));
      } catch {}
    }

    return { apply, inject: ["slots", "locale", "sidebarRightTabs", "sidebarRight", "layout"] };
  },
});
