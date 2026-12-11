# Quality Rubric — F. Two Sum

- **Source**: `live-java-tracer` (`fixtures_java_trace.json#two_sum`) & `live-python-tracer` (`fixtures_step0.json#two_sum_py`)
- **8 Binary Checks**:
  1. Input visible (`input-card` with `nums = [2, 7, 11, 15]`, `target = 9`): **PASS** (DOM)
  2. Hero structure correct (`panel-array` with `i` pointer and `need = target - nums[i]` math line): **PASS** (DOM)
  3. Secondary structures visible (`panel-hashmap` `seen` ONLY — no `panel-stack`, no `panel-callStack`): **PASS** (DOM)
  4. States change (`map_set`, `foundIndices` highlighted): **PASS** (DOM)
  5. Captions have real values: **PASS** (DOM)
  6. No forbidden text (`[object`, `$id`, `@`): **PASS** (DOM)
  7. Output shown at the end (`output-card` with `[0, 1]`): **PASS** (DOM)
  8. No layout overflow: **PASS**
