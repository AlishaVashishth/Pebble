# Quality Rubric — C. Dijkstra Shortest Path

- **Source**: `live-java-tracer` (`fixtures_java_trace.json#dijkstra`) & `live-python-tracer` (`fixtures_step0.json#dijkstra_py`)
- **8 Binary Checks**:
  1. Input visible (`input-card`): **PASS** (DOM)
  2. Hero structure correct (`panel-graph` with 5-state CSS variable colors): **PASS** (DOM + Playwright `getComputedStyle`)
  3. Secondary structures visible (`panel-pq` Priority Queue + `DistanceTable`): **PASS** (DOM)
  4. States change (`unvisited` -> `waiting` -> `current` -> `finalized`): **PASS** (DOM + Playwright)
  5. Captions have real values: **PASS** (DOM)
  6. No forbidden text (`[object`, `$id`, `@`): **PASS** (DOM)
  7. Output shown at the end (`output-card` with final `dist[]`): **PASS** (DOM)
  8. No layout overflow (`1440x900` Playwright `graph_1440x900.png`): **PASS**
