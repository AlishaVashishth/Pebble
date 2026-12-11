# Quality Rubric — A. Fibonacci (`fib(5)` naive recursion)

- **Source**: `live-java-tracer` (`fixtures_p2_live.json#fibonacci_java`) & `live-python-tracer` (`fibonacci_py`)
- **8 Binary Checks**:
  1. Input visible (`input-card`): **PASS** (DOM)
  2. Hero structure correct (`panel-recursionTree` with repeated sub-calls tinted `data-state="repeated"`): **PASS** (DOM)
  3. Secondary structures visible (`panel-callStack` with `fn(args)`, depth, return value): **PASS** (DOM)
  4. States change (`current`, `returned`, `repeated` across 45 steps): **PASS** (DOM)
  5. Captions have real values (no `Update <var>` / raw JSON): **PASS** (DOM)
  6. No forbidden text (`[object`, `$id`, `@`): **PASS** (DOM)
  7. Output shown at the end (`output-card` with `5`): **PASS** (DOM)
  8. No layout overflow (`1440x900` Playwright): **PASS** (gallery / stage `min-h-0 overflow-hidden`)
