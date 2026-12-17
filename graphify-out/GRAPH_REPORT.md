# Graph Report - echo-show-roberto-ai  (2026-12-16)

## Corpus Check
- 42 files · ~39,004 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 3 file(s) not represented in the graph (top: (none) 2, .ttf 1)

## Summary
- 491 nodes · 679 edges · 33 communities (30 shown, 3 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 26 edges (avg confidence: 0.92)
- Token cost: 102,711 input · 0 output

## Graph Freshness
- Built from commit: `8d370143`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Eval fake server
- test-deploy-card-update.sh
- Pi Docker stack
- Uptime Kuma 2 (via HA integration)
- Eyes design and preview
- Roadmap: Jarvis
- HA homelab config
- then
- jarvis_show
- Fake server handler
- Restart script
- Pi eval runner
- resume_keys
- Hermes Agent (OpenAI-style API on :8642)
- jarvis_tv_find
- Jarvis error log
- jarvis-eyes-card.js
- Home Assistant (host networking on Pi 5)
- Jarvis idle home screen (rotating cards) — design
- rest
- test_home_screen.py
- Persona rule scoring (max 4 sentences, no lists/URLs/Markdown)
- variables
- deploy-card-update.sh
- test-deploy-homescreen.sh
- deploy-homescreen.sh
- Home screen v2: backend data (2026-12-16)
- Home screen v2: front-end feasibility (2026-12-16)
- kuma-status-page.py
- Home screen v2: design notes (2026-12-16)
- deploy-homescreen-v2.sh
- test-deploy-homescreen-v2.sh
- plan.md

## God Nodes (most connected - your core abstractions)
1. `JarvisEyesCard` - 22 edges
2. `TestScoring` - 20 edges
3. `Jarvis error log` - 17 edges
4. `check_persona()` - 13 edges
5. `score_answer()` - 11 edges
6. `then` - 11 edges
7. `activeCards()` - 10 edges
8. `Home screen v2: backend data (2026-12-16)` - 10 edges
9. `variables` - 9 edges
10. `TestEndToEnd` - 8 edges

## Surprising Connections (you probably didn't know these)
- `5. Risks` --references--> `showCards()`  [INFERRED]
  docs/design/home-screen-v2/frontend.md → card/jarvis-eyes-card.js
- `Homelab card (Uptime Kuma)` --references--> `kumaSummary()`  [INFERRED]
  docs/design/home-screen-v2/backend.md → card/jarvis-eyes-card.js
- `Task 2: Pure helpers for the cards` --references--> `moodFor()`  [INFERRED]
  docs/superpowers/plans/2026-12-16-idle-home-screen.md → card/jarvis-eyes-card.js
- `4. Structuring the card (keep it testable, files under 500 lines)` --references--> `newestMovie()`  [INFERRED]
  docs/design/home-screen-v2/frontend.md → card/jarvis-eyes-card.js
- `4. Structuring the card (keep it testable, files under 500 lines)` --references--> `activeCards()`  [INFERRED]
  docs/design/home-screen-v2/frontend.md → card/jarvis-eyes-card.js

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Eval harness components** — evals_run_eval, evals_readme_questions_json, evals_readme_fake_server, evals_run_on_pi, evals_readme_persona_rules_scoring [EXTRACTED 1.00]
- **Voice pipeline: Echo wake word to Whisper, Hermes, Piper** — readme_esphome_device, readme_home_assistant, readme_wyoming_whisper, readme_extended_openai_conversation, readme_hermes_agent, readme_wyoming_piper [EXTRACTED 1.00]
- **Jarvis Eyes display stack** — readme_jarvis_eyes_card, docs_superpowers_plans_2026_12_08_jarvis_eyes_moodfor, docs_superpowers_plans_2026_12_08_jarvis_eyes_kumasummary, readme_dashcast, card_preview_preview_page [INFERRED 0.85]

## Communities (33 total, 3 thin omitted)

### Community 0 - "Eval fake server"
Cohesion: 0.06
Nodes (14): run_server(), questions.json (30 cases, 5 categories), check_must_contain(), check_persona(), load_questions(), main(), print_summary(), render_prompt() (+6 more)

### Community 1 - "test-deploy-card-update.sh"
Cohesion: 0.60
Nodes (5): check(), run(), setup(), test-deploy-card-update.sh script, writes()

### Community 2 - "Pi Docker stack"
Cohesion: 0.08
Nodes (23): TZ, container_name, environment, image, network_mode, restart, volumes, command (+15 more)

### Community 3 - "Uptime Kuma 2 (via HA integration)"
Cohesion: 0.29
Nodes (8): Fake hass object with mood query param, kumaSummary(hass), sensor.kuma_down_count template sensor, Outage alerts (red eyes, spoken by day, silent at night), Worried mood (alert beats sleepy), fake_server.py (OpenAI-compatible test server), Uptime Kuma /metrics needs API key, Uptime Kuma 2 (via HA integration)

### Community 4 - "Eyes design and preview"
Cohesion: 0.21
Nodes (8): Eyes card preview page (fake hass), moodFor(satState, night), Jarvis Eyes Implementation Plan, Chives build (inspiration, art not copied), Jarvis eyes: design spec, dashcast (headless Chrome streaming), Jarvis Eyes card (jarvis-eyes-card.js), Satellite state to eye mood mapping

### Community 5 - "Roadmap: Jarvis"
Cohesion: 0.18
Nodes (12): First baseline 27/30 (2026-12-08), Echo Show 8 2nd gen (athena, A8H3N2), Echo Show 8 to a local voice assistant, Echo as ESPHome device (port 6053), saiyaku-athena unlock + TWRP, TECHO5 (64-bit Linux for Echo), Roadmap: Jarvis, Project 1: document assistant (RAG over Obsidian) (+4 more)

### Community 6 - "HA homelab config"
Cohesion: 0.12
Nodes (15): names, total, input_text, jarvis_pending_restart, max, name, attributes, icon (+7 more)

### Community 7 - "then"
Cohesion: 0.09
Nodes (33): app, command, source, text, value, seconds, condition, entity_id (+25 more)

### Community 8 - "jarvis_show"
Cohesion: 0.07
Nodes (28): path, seconds, page, seconds, jarvis_show, alias, description, fields (+20 more)

### Community 10 - "Restart script"
Cohesion: 0.47
Nodes (4): jarvis-restart.sh script, check(), run(), test-jarvis-restart.sh script

### Community 12 - "resume_keys"
Cohesion: 0.06
Nodes (37): description, example, required, selector, app, remember, show, fields (+29 more)

### Community 13 - "Hermes Agent (OpenAI-style API on :8642)"
Cohesion: 0.33
Nodes (4): Homelab voice control: design spec, Hermes Agent (OpenAI-style API on :8642), Homelab voice control, Troubleshooting: Jarvis hears but no answer (mic mute, volume)

### Community 14 - "jarvis_tv_find"
Cohesion: 0.11
Nodes (19): jarvis_tv_find, alias, description, mode, variables, Disney+, HBO Max, Hulu (+11 more)

### Community 15 - "Jarvis error log"
Cohesion: 0.11
Nodes (17): 10. "Resume my show" on Hulu picked a different profile, 11. "Pull up Uptime Kuma" -> Jarvis turned on the TV by itself, 12. Panel review of the #11 fix (6 AIs, 2026-12-15), 13. Home screen deploy could leave HA off (2026-12-16), 14. Linking Music Assistant to Home Assistant ended on a 404 (2026-12-16), 1. Jarvis didn't answer all day, 2. "I can't see anything on the network", 3. "Show Kuma" script crashed when Hermes called it (+9 more)

### Community 16 - "jarvis-eyes-card.js"
Cohesion: 0.06
Nodes (47): activeCards(), CARD_MS, CONDITIONS, condText(), DEFAULTS, fitSize(), GONE, JarvisEyesCard (+39 more)

### Community 17 - "Home Assistant (host networking on Pi 5)"
Cohesion: 0.29
Nodes (6): Extended OpenAI Conversation, Home Assistant (host networking on Pi 5), Raspberry Pi 5 server (Docker), Wyoming Piper (text to speech), Wyoming Whisper (speech to text), Project 2: voice receptionist, calendar edition

### Community 18 - "Jarvis idle home screen (rotating cards) — design"
Cohesion: 0.22
Nodes (8): Anti-goals, Approaches, Constraints, Goals, Jarvis idle home screen (rotating cards) — design, Left to the builder, Non-goals, Why

### Community 19 - "rest"
Cohesion: 0.15
Nodes (12): Authorization, rest, headers, resource, scan_interval, sensor, timeout, icon (+4 more)

### Community 20 - "test_home_screen.py"
Cohesion: 0.28
Nodes (8): movie_rest(), render(), SecretLoader, test_keeps_item_list_for_the_card(), test_movie_template_none_when_nothing_safe(), test_movie_template_picks_first_rated(), test_movie_template_skips_unrated(), test_resource_uses_secrets_only()

### Community 21 - "Persona rule scoring (max 4 sentences, no lists/URLs/Markdown)"
Cohesion: 0.33
Nodes (5): Jarvis Evaluation Harness, Persona rule scoring (max 4 sentences, no lists/URLs/Markdown), Task: build the Jarvis test harness, Persona rules in task spec (max 2 sentences), Project 5: test harness (LLM evaluation)

### Community 22 - "variables"
Cohesion: 0.20
Nodes (10): variables, Hulu, current, keep, pos, profile_apps, profile_position, profile_wait (+2 more)

### Community 23 - "deploy-card-update.sh"
Cohesion: 0.60
Nodes (3): pick(), restore_files(), deploy-card-update.sh script

### Community 24 - "test-deploy-homescreen.sh"
Cohesion: 0.70
Nodes (4): check(), run(), setup(), test-deploy-homescreen.sh script

### Community 25 - "deploy-homescreen.sh"
Cohesion: 0.60
Nodes (3): pick(), restore(), deploy-homescreen.sh script

### Community 28 - "Home screen v2: backend data (2026-12-16)"
Cohesion: 0.18
Nodes (10): Clock extras: sun and moon, Home screen v2: backend data (2026-12-16), Homelab card (Uptime Kuma), Movie card (Jellyfin), Other cheap items, Risks and things not checked, Security verdict first: how the poster is fetched, Summary table (+2 more)

### Community 31 - "Home screen v2: front-end feasibility (2026-12-16)"
Cohesion: 0.29
Nodes (6): 1. What renders the dashboard (answered, with evidence), 2. Limits: animation, frame rate, effects, video, 3. Fonts, 5. Risks, Home screen v2: front-end feasibility (2026-12-16), Rules for the designer

### Community 34 - "kuma-status-page.py"
Cohesion: 0.60
Nodes (3): create(), exists(), self_test()

### Community 35 - "Home screen v2: design notes (2026-12-16)"
Cohesion: 0.40
Nodes (4): Direction A: Afterglow, Direction B: Signal Blocks, Home screen v2: design notes (2026-12-16), Notes for the merge

### Community 37 - "deploy-homescreen-v2.sh"
Cohesion: 0.60
Nodes (3): pick(), restore_files(), deploy-homescreen-v2.sh script

### Community 38 - "test-deploy-homescreen-v2.sh"
Cohesion: 0.70
Nodes (4): check(), run(), setup(), test-deploy-homescreen-v2.sh script

## Ambiguous Edges - Review These
- `Persona rule scoring (max 4 sentences, no lists/URLs/Markdown)` → `Persona rules in task spec (max 2 sentences)`  [AMBIGUOUS]
  evals/README.md · relation: semantically_similar_to

## Knowledge Gaps
- **13 isolated node(s):** `questions.json (30 cases, 5 categories)`, `Troubleshooting: Jarvis hears but no answer (mic mute, volume)`, `Raspberry Pi 5 server (Docker)`, `Wyoming Piper (text to speech)`, `Wyoming Whisper (speech to text)` (+8 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 238 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **3 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Hermes Agent (OpenAI-style API on :8642)` connect `Hermes Agent (OpenAI-style API on :8642)` to `Eval fake server`, `Home Assistant (host networking on Pi 5)`, `Persona rule scoring (max 4 sentences, no lists/URLs/Markdown)`?**
  _High betweenness centrality (0.023) - this node is a cross-community bridge._
- **What connects `questions.json (30 cases, 5 categories)`, `Troubleshooting: Jarvis hears but no answer (mic mute, volume)`, `Raspberry Pi 5 server (Docker)` to the rest of the system?**
  _13 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Eval fake server` be split into smaller, more focused modules?**
  _Cohesion score 0.05874125874125874 - nodes in this community are weakly interconnected._
- **Why does `jarvis_tv_find` connect `jarvis_tv_find` to `resume_keys`, `then`?**
  _High betweenness centrality (0.016) - this node is a cross-community bridge._
- **Should `Pi Docker stack` be split into smaller, more focused modules?**
  _Cohesion score 0.08333333333333333 - nodes in this community are weakly interconnected._
- **Why does `fake_server.py (OpenAI-compatible test server)` connect `Uptime Kuma 2 (via HA integration)` to `Eval fake server`?**
  _High betweenness centrality (0.016) - this node is a cross-community bridge._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `Persona rule scoring (max 4 sentences, no lists/URLs/Markdown)` and `Persona rules in task spec (max 2 sentences)`?**
  _Edge tagged AMBIGUOUS (relation: semantically_similar_to) - confidence is low._