# Quality Rubric — E. Longest Substring Without Repeating Characters

- **Source**: `live-java-tracer` (`fixtures_p2_live.json#longest_substring_java`) & `live-python-tracer` (`longest_substring_py`)
- **8 Binary Checks**:
  1. Input visible (`input-card` with `s = "abcabcbb"`): **PASS** (DOM)
  2. Hero structure correct (`panel-string` indexed character cells + window + `left`/`right` pointers + `best-length-chip`): **PASS** (DOM + Playwright `string_1440x900.png`)
  3. Secondary structures visible (`panel-hashmap` `seen` map): **PASS** (DOM)
  4. States change (`in-window` cells grow/shrink, `best length so far` updates): **PASS** (DOM)
  5. Captions have real values: **PASS** (DOM)
  6. No forbidden text (`[object`, `$id`, `@`): **PASS** (DOM)
  7. Output shown at the end (`output-card` with `3`): **PASS** (DOM)
  8. No layout overflow (`1440x900` Playwright): **PASS**
