# Performance

Tedditor keeps the document pipeline separate from the DOM so parsing, sanitizing and serializing
can be measured without a browser.

## Running the document benchmark

```sh
pnpm bench
```

`packages/core/bench/document.bench.ts` uses Vitest's benchmark runner. It exercises:

- sanitizing and parsing a 1 MB HTML document;
- serializing the resulting document;
- parsing 5,000 short blocks;
- parsing and serializing 100 tables.

These are synthetic worst cases for paste and storage conversions, not a typing benchmark. Run the
command on the machine you deploy from; absolute numbers vary by CPU and Node version.

## Reference run

One Apple Silicon development machine (Node 24) produced the following mean times:

| Case                 | Mean   |
| -------------------- | ------ |
| Sanitize 1 MB        | 246 ms |
| Parse 1 MB           | 534 ms |
| Serialize 1 MB       | 101 ms |
| Parse 5,000 blocks   | 134 ms |
| Parse 100 tables     | 26 ms  |
| Serialize 100 tables | 3.3 ms |

Treat these as a regression baseline, not a service-level objective. A change that doubles one of
these numbers should include a note in the pull request.

## Browser benchmark

```sh
pnpm bench:browser
```

`e2e/performance.spec.ts` runs Chromium against `apps/playground/bench.html` and measures:

- input latency: 60 character insertions at the end of a 5,000-paragraph document, reported as p50,
  p95 and max from transaction dispatch through the next animation frame;
- heap used by the editor after creation;
- heap retained after `editor.destroy()` and garbage collection across a warmed cycle.

The test is opt-in because shared CI runners are noisy. It fails when p95 input latency exceeds
100 ms or when teardown retains more than 2 MB across cycles. Those are regression budgets, not
hard product limits.

One Apple Silicon development machine (Chromium 159) produced:

| Metric                         | Result |
| ------------------------------ | ------ |
| Input latency p50              | 30 ms  |
| Input latency p95              | 33 ms  |
| Heap with 5,000 blocks         | +15 MB |
| Retained across create/destroy | 0.4 MB |
| Freed on `destroy()`           | 4.7 MB |

The retained number is the important one: the first cycle keeps V8 allocator pages, but a second
cycle should not grow the heap. The benchmark warms up once before measuring so it detects leaks
rather than allocator warm-up.

## What is not covered

- OS key delivery and composition input; the browser benchmark starts at the editor transaction.
- Peak memory while typing, as opposed to heap after creation and after destroy.
- Mobile CPU throttling and virtual-keyboard resize behavior.

Measure those with the browser profiler when changing the editor view, node views or toolbar
rendering.

## Practical guidance

- Paste and `setHTML()` run the sanitizer and parser once. Avoid re-parsing the same HTML on every
  keystroke; store the document and use commands for edits.
- Large tables are the most expensive block type to parse. Prefer `setContent()`/`setHTML()` once
  after loading a document instead of rebuilding it repeatedly.
- Keep custom node views small. The core pipeline is rarely the bottleneck; DOM work usually is.
