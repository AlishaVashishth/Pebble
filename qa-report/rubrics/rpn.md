# Quality Rubric — D. Reverse Polish Notation (RPN)

- **Source**: `live-java-tracer` (`fixtures_p2_live.json#rpn_java`) & `live-python-tracer` (`rpn_py`)
- **8 Binary Checks**:
  1. Input visible (`input-card` with `tokens = ["2", "1", "+", "3", "*"]`): **PASS** (DOM)
  2. Hero structure correct (`panel-array` tokens with `i` pointer): **PASS** (DOM)
  3. Secondary structures visible (`panel-stack` `st` with `TOP` marker): **PASS** (DOM)
  4. States change (`push`, `pop`, `i` pointer move across 23 steps): **PASS** (DOM)
  5. Captions have real values: **PASS** (DOM)
  6. No forbidden text (`[object`, `$id`, `@`): **PASS** (DOM)
  7. Output shown at the end (`output-card` with `9`): **PASS** (DOM)
  8. No layout overflow: **PASS**
