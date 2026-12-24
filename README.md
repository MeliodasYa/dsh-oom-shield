# dsh-oom-shield

<p align="center">
  <a href="https://github.com/MeliodasYa/dsh-oom-shield/releases/latest">
    <img src="https://img.shields.io/github/v/release/MeliodasYa/dsh-oom-shield?label=Release&color=2563eb" alt="Latest Release" />
  </a>
  <a href="LICENSE">
    <img src="https://img.shields.io/github/license/MeliodasYa/dsh-oom-shield?label=License" alt="License" />
  </a>
  <img src="https://img.shields.io/badge/Dependencies-0-16a34a" alt="Zero Dependencies" />
  <img src="https://img.shields.io/badge/LLM%20Tokens-0-0071e3" alt="Zero Tokens" />
</p>

Zero-token, zero-dependency heap OOM and memory-leak auditor for JS/TS and Python in **DeepSeek Harness (`dsh`)**.

## Diagnostics / 诊断维度

1. **`UNBOUNDED_MODULE_CACHE`**: Flags module-level `Map`, `Set`, or `dict` caches that grow forever without size limits or eviction.
2. **`UNBOUNDED_ORM_QUERY_ALL`**: Catches unpaginated ORM queries (`findMany()`, `objects.all()`, `.find()`) loading entire tables into RAM.
3. **`WHOLE_FILE_RAM_BUFFERING_IN_HANDLER`**: Detects full-file `readFileSync` / `read()` buffering inside HTTP request handlers instead of streaming.
4. **`UNTHROTTLED_CONCURRENT_FANOUT`**: Flags unbounded `Promise.all(items.map(...))` and `asyncio.gather(...)` fan-outs lacking concurrency caps.
5. **`PER_REQUEST_LISTENER_OR_TIMER_LEAK`**: Catches event listeners or `setInterval` timers attached per request without cleanup.

## Registered Tools

| Tool | Purpose |
| :--- | :--- |
| `oom_shield_scan` | Scan JS/TS and Python source files for OOM traps, unbounded caches, and listener leaks. |
| `oom_shield_generate_helpers` | Generate zero-dependency `BoundedLruMap` and `mapWithConcurrency` helpers in JavaScript or Python. |

## Verification

```bash
npm run check
```

## License

Released under the [MIT License](LICENSE).
