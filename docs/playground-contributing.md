# Contributing to Pebble Playground

## Add-a-New-Case Workflow
When a user reports a program that visualizes poorly:
1. Add a JSON case to `tests/playground/catalog/<id>.json` with `code`, `sampleInput`, `language`, `expectedPanels`, `expectedOutput`, and `expectedChip`.
2. Run `cd Pebble/frontend && npm run playground:qa`.
3. Observe the failing check and screenshot in `qa-report/REPORT.md` and `qa-report/index.html`.
4. Fix the **general** rule in the pipeline (never key logic on a program name).
5. Re-run `npm run playground:qa` and confirm all 55+ catalog items pass.

## One-Page Architecture
1. **Tracers** (`api/backend/app/execution/tracer.py`, `java_tracer.py`): emit `PEBBLE_TRACE` JSON steps with `local_vars`, `call_stack` frames, stable `$id`/`$ref` node identities, and typed collections (`queue`, `stack`, `heap`, `set`).
2. **Trace IR v2** (`frontend/src/features/playground/trace/ir.ts`, `ir.py`): normalizes Python/Java/Problem-mode steps into `{ line, structures, frames, events, vars }`.
3. **Event Inference** (`trace/inferEvents.ts`): diffs consecutive IR steps to infer `enqueue`, `dequeue`, `push`, `pop`, `visit`, `swap`, `compare`, `pointer_move`, `map_put`, `map_get`, `set_add`, `cell_write`, `call`, `return`, `relax_edge`, `window_move`.
4. **State Accumulator** (`trace/stateAccumulator.ts`): precomputes monotonic display states per step so Prev/Next scrubbing is deterministic.
5. **Pattern Detector** (`trace/patternDetector.ts`): scores evidence from structures, frames, and events; never defaults to `Recursion` without recursive frames.
6. **Panel Registry** (`components/panelRegistry.ts`): selects hero + up to 3 secondary panels strictly from IR data.
7. **Renderers** (`visuals/*.tsx`): pure views consuming `data-state` CSS variables and stable React keys.

## Node States & Colors
| `data-state` | Fill CSS Var | Fill Hex | Border Hex | Meaning |
|---|---|---|---|---|
| `unvisited` | `--node-unvisited-bg` | `#F4F4F5` | `#D4D4D8` | Not yet reached |
| `waiting` | `--node-waiting-bg` | `#FEF3C7` | `#F59E0B` | In queue / stack / PQ |
| `current` | `--node-current-bg` | `#2563EB` | `#1D4ED8` | Actively processed at this step |
| `visited` | `--node-visited-bg` | `#6EE7B7` | `#10B981` | Visited in traversal |
| `finalized` | `--node-finalized-bg` | `#059669` | `#047857` | Popped from PQ & settled |

## 10-Step Guides

### Adding a New Structure View
1. Add the kind to `IRStructureKind` in `trace/ir.ts` and `ir.py`.
2. Add it to `StructureType` and `STRUCTURE_TYPES` in `trace/schema.ts`.
3. Detect/emit it in `rawStepToIRv2()` (`trace/ir.ts`).
4. Add state tracking in `trace/stateAccumulator.ts`.
5. Add its `PanelKind` and priority in `components/panelRegistry.ts`.
6. Create `visuals/<Name>View.tsx` with `data-testid="panel-<kind>"` and `data-state` attributes.
7. Export it from `visuals/index.ts`.
8. Add a `case '<kind>':` in `components/StageRenderer.tsx`.
9. Add a unit test in `components/capabilities.test.ts`.
10. Add a catalog program in `tests/playground/catalog/` and run `npm run playground:qa`.

### Adding a New Pattern
1. Add the pattern name to `TracePattern` in `trace/schema.ts`.
2. Add scoring rules (from IR structures + events, never program names) in `trace/patternDetector.ts`.
3. Ensure `SCORE_THRESHOLD` prevents false-positive defaults.
4. Add its chip label in `detectPatternFromIR()` and `VisualizationStage.tsx`.
5. Add layout rules in `components/StageRenderer.tsx` if needed.
6. Add a unit test in `trace/golden.test.ts`.
7. Add a guardrail check in `trace/guardrails.test.ts`.
8. Add at least 3 catalog items in `tests/playground/catalog/`.
9. Run `npx tsx --test` across playground tests.
10. Run `npm run playground:qa` and verify screenshots.

### Adding a New Caption
1. Add the `IREventOp` to `trace/ir.ts` and `ir.py`.
2. Infer the event by diffing consecutive snapshots in `trace/inferEvents.ts`.
3. Add a unit test for the inference rule in `trace/inferEvents.test.ts`.
4. Add the `formatEventPhrase` branch in `trace/eventCaptions.ts`.
5. Ensure real values are formatted via `sanitizeDisplayText()` (never raw `@`/`[object`).
6. Ensure the `why` explanation describes the algorithmic reason.
7. Never mention an operation word (`Enqueue`, `Push`, `Swap`, etc.) unless that event is present.
8. Add a caption-event invariant check in `trace/guardrails.test.ts`.
9. Verify DOM rendering in `components/dom_live.test.ts`.
10. Run `npm run playground:qa` to confirm no forbidden text in screenshots.
