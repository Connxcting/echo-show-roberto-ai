# Graph Report - echo-show-roberto-ai  (2026-12-08)

## Corpus Check
- Corpus is ~10,931 words - fits in a single context window. You may not need a graph.

## Summary
- 198 nodes · 290 edges · 12 communities (9 shown, 3 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 12 edges (avg confidence: 0.88)
- Token cost: 102,711 input · 0 output

## Community Hubs (Navigation)
- Eval fake server
- Eyes card code
- Pi Docker stack
- Eval scoring
- Eyes design and preview
- Voice pipeline overview
- HA homelab config
- Homelab control and eval specs
- Eval end-to-end tests
- Fake server handler
- Restart script
- Pi eval runner

## God Nodes (most connected - your core abstractions)
1. `TestScoring` - 20 edges
2. `check_persona()` - 13 edges
3. `JarvisEyesCard` - 11 edges
4. `score_answer()` - 11 edges
5. `check_must_contain()` - 8 edges
6. `main()` - 8 edges
7. `TestEndToEnd` - 8 edges
8. `homeassistant` - 7 edges
9. `whisper` - 7 edges
10. `piper` - 7 edges

## Surprising Connections (you probably didn't know these)
- `Fake hass object with mood query param` --semantically_similar_to--> `fake_server.py (OpenAI-compatible test server)`  [INFERRED] [semantically similar]
  card/preview.html → evals/README.md
- `Chosen approach: custom HA dashboard card streamed by dashcast` --rationale_for--> `Jarvis Eyes card (jarvis-eyes-card.js)`  [INFERRED]
  docs/superpowers/specs/2026-12-08-jarvis-eyes-design.md → README.md
- `sensor.kuma_down_count template sensor` --shares_data_with--> `Uptime Kuma 2 (via HA integration)`  [INFERRED]
  docs/superpowers/specs/2026-12-09-homelab-voice-control-design.md → README.md
- `Jarvis eyes: design spec` --references--> `TECHO5 (64-bit Linux for Echo)`  [EXTRACTED]
  docs/superpowers/specs/2026-12-08-jarvis-eyes-design.md → README.md
- `Two-step 'confirm restart' voice flow (input_text helper)` --references--> `Hermes Agent (OpenAI-style API on :8642)`  [EXTRACTED]
  docs/superpowers/specs/2026-12-09-homelab-voice-control-design.md → README.md

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Voice pipeline: Echo wake word to Whisper, Hermes, Piper** — readme_esphome_device, readme_home_assistant, readme_wyoming_whisper, readme_extended_openai_conversation, readme_hermes_agent, readme_wyoming_piper [EXTRACTED 1.00]
- **Jarvis Eyes display stack** — readme_jarvis_eyes_card, docs_superpowers_plans_2026_12_08_jarvis_eyes_moodfor, docs_superpowers_plans_2026_12_08_jarvis_eyes_kumasummary, readme_dashcast, card_preview_preview_page [INFERRED 0.85]
- **Eval harness components** — evals_run_eval, evals_readme_questions_json, evals_readme_fake_server, evals_run_on_pi, evals_readme_persona_rules_scoring [EXTRACTED 1.00]

## Communities (12 total, 3 thin omitted)

### Community 0 - "Eval fake server"
Cohesion: 0.11
Nodes (9): run_server(), questions.json (30 cases, 5 categories), load_questions(), main(), print_summary(), render_prompt(), run_eval(), save_results() (+1 more)

### Community 1 - "Eyes card code"
Cohesion: 0.14
Nodes (11): CONDITIONS, DEFAULTS, JarvisEyesCard, kumaSummary(), moodFor(), MOODS, num(), piSummary() (+3 more)

### Community 2 - "Pi Docker stack"
Cohesion: 0.08
Nodes (23): TZ, container_name, environment, image, network_mode, restart, volumes, command (+15 more)

### Community 3 - "Eval scoring"
Cohesion: 0.15
Nodes (4): check_must_contain(), check_persona(), score_answer(), TestScoring

### Community 4 - "Eyes design and preview"
Cohesion: 0.14
Nodes (16): Fake hass object with mood query param, Eyes card preview page (fake hass), kumaSummary(hass), moodFor(satState, night), Jarvis Eyes Implementation Plan, Chives build (inspiration, art not copied), Jarvis eyes: design spec, sensor.kuma_down_count template sensor (+8 more)

### Community 5 - "Voice pipeline overview"
Cohesion: 0.12
Nodes (18): First baseline 27/30 (2026-12-08), Echo Show 8 2nd gen (athena, A8H3N2), Echo Show 8 to a local voice assistant, Echo as ESPHome device (port 6053), Extended OpenAI Conversation, Home Assistant (host networking on Pi 5), Raspberry Pi 5 server (Docker), saiyaku-athena unlock + TWRP (+10 more)

### Community 6 - "HA homelab config"
Cohesion: 0.12
Nodes (15): names, total, input_text, jarvis_pending_restart, max, name, attributes, icon (+7 more)

### Community 7 - "Homelab control and eval specs"
Cohesion: 0.17
Nodes (9): Homelab voice control: design spec, Jarvis Evaluation Harness, Persona rule scoring (max 4 sentences, no lists/URLs/Markdown), Task: build the Jarvis test harness, Persona rules in task spec (max 2 sentences), Hermes Agent (OpenAI-style API on :8642), Homelab voice control, Troubleshooting: Jarvis hears but no answer (mic mute, volume) (+1 more)

### Community 10 - "Restart script"
Cohesion: 0.47
Nodes (4): jarvis-restart.sh script, check(), run(), test-jarvis-restart.sh script

## Ambiguous Edges - Review These
- `Persona rule scoring (max 4 sentences, no lists/URLs/Markdown)` → `Persona rules in task spec (max 2 sentences)`  [AMBIGUOUS]
  evals/README.md · relation: semantically_similar_to

## Knowledge Gaps
- **13 isolated node(s):** `saiyaku-athena unlock + TWRP`, `Raspberry Pi 5 server (Docker)`, `Wyoming Whisper (speech to text)`, `Wyoming Piper (text to speech)`, `Troubleshooting: Jarvis hears but no answer (mic mute, volume)` (+8 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 78 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **3 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Hermes Agent (OpenAI-style API on :8642)` connect `Homelab control and eval specs` to `Eval fake server`, `Voice pipeline overview`?**
  _High betweenness centrality (0.118) - this node is a cross-community bridge._
- **What connects `saiyaku-athena unlock + TWRP`, `Raspberry Pi 5 server (Docker)`, `Wyoming Whisper (speech to text)` to the rest of the system?**
  _13 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Eval fake server` be split into smaller, more focused modules?**
  _Cohesion score 0.11051693404634581 - nodes in this community are weakly interconnected._
- **Why does `fake_server.py (OpenAI-compatible test server)` connect `Eyes design and preview` to `Eval fake server`?**
  _High betweenness centrality (0.079) - this node is a cross-community bridge._
- **Should `Eyes card code` be split into smaller, more focused modules?**
  _Cohesion score 0.14333333333333334 - nodes in this community are weakly interconnected._
- **Should `Pi Docker stack` be split into smaller, more focused modules?**
  _Cohesion score 0.08333333333333333 - nodes in this community are weakly interconnected._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `Persona rule scoring (max 4 sentences, no lists/URLs/Markdown)` and `Persona rules in task spec (max 2 sentences)`?**
  _Edge tagged AMBIGUOUS (relation: semantically_similar_to) - confidence is low._