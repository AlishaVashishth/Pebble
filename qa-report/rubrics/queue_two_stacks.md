# Quality Rubric — B. Queue Using Two Stacks

- **Source**: `live-java-tracer` (`fixtures_p2_live.json#queue_two_stacks_java`)
- **8 Binary Checks**:
  1. Input visible (`input-card`): **PASS** (DOM)
  2. Hero / primary stacks visible (`inStack` & `outStack` side-by-side `panel-stack`): **PASS** (DOM)
  3. Derived Queue view visible (`panel-queue` `FRONT .. BACK`): **PASS** (DOM)
  4. States change (`push` / `pop` / transfer across 13 steps): **PASS** (DOM)
  5. Captions have real values: **PASS** (DOM)
  6. No forbidden text (`[object`, `$id`, `@`): **PASS** (DOM)
  7. Output shown at the end (`output-card`): **PASS** (DOM)
  8. No layout overflow: **PASS**
