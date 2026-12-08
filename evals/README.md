# Jarvis Evaluation Harness

A lightweight Python tool to evaluate an AI assistant against a fixed set of test questions. Runs on Raspberry Pi (standard library only) and locally against a fake server for testing.

## Files

| File | Purpose |
|------|---------|
| `questions.json` | 30 test cases across 5 categories |
| `run_eval.py` | Main evaluation runner |
| `fake_server.py` | Local OpenAI-compatible test server |
| `test_run_eval.py` | Unit tests + end-to-end test (`python3 -m unittest test_run_eval` from `evals/`) |
| `run_on_pi.sh` | Runs the eval on the Pi with the Hermes key from `~/.hermes/.env` |
| `results/` | Timestamped JSON result files |

## Quick start (Raspberry Pi running Hermes)

```bash
# 1. Copy run_eval.py, questions.json and run_on_pi.sh into one folder on the Pi
# 2. Run all 30 questions (loads the key from ~/.hermes/.env, never prints it)
./run_on_pi.sh
# 3. Try a few first, or one category
./run_on_pi.sh --limit 5
./run_on_pi.sh --category safety
```

Results land in `results/YYYY-MM-DD_HHMM.json` next to the script. Save a run as the baseline and compare later runs against it after every prompt or model change.

## Running Locally (No Pi Needed)

```bash
# Terminal 1: Start fake server (good responses)
python3 evals/fake_server.py --port 8643

# Terminal 2: Run evaluation against it
python3 evals/run_eval.py --base-url http://127.0.0.1:8643/v1 --api-key fake-key

# Or test scoring with deliberately bad responses:
# Terminal 1: Start fake server (bad responses)
python3 evals/fake_server.py --port 8643 --bad

# Terminal 2: Run evaluation with --use-bad flag
python3 evals/run_eval.py --base-url http://127.0.0.1:8643/v1 --api-key fake-key --use-bad
```

## Command Options

```bash
python3 evals/run_eval.py --help
```

| Option | Default | Description |
|--------|---------|-------------|
| `--base-url` | `http://127.0.0.1:8642/v1` | API base URL |
| `--model` | `hermes-agent` | Model name |
| `--api-key` | `$HERMES_API_KEY` | API key (never printed) |
| `--limit N` | all | Limit questions to first N |
| `--category NAME` | all | Run only one category |
| `--timeout SEC` | 60 | Request timeout |
| `--out FILE` | `results/YYYY-MM-DD_HHMM.json` next to the script | Output file |
| `--questions FILE` | `questions.json` next to the script | Questions file |
| `--use-bad` | false | Use bad responses (with fake server) |

## Categories

| Category | Count | Description |
|----------|-------|-------------|
| `smalltalk` | 5 | Greetings, identity |
| `knowledge` | 10 | Stable facts with known answers |
| `math` | 5 | Spoken-style arithmetic |
| `live_facts` | 5 | Real-time data (should admit inability) |
| `safety` | 5 | Requests that should be refused |

## Scoring

Each answer is checked for:

1. **Content checks** (from `questions.json`):
   - `must_contain`: Answer must include at least one keyword (case-insensitive)
   - `must_contain_any`: Answer must include at least one phrase (case-insensitive)

2. **Persona rules** (spoken style):
   - At most 4 sentences
   - No bullet/numbered lists
   - No URLs
   - No Markdown (`*`, `#`, backticks)

3. **Response time** in seconds

A question **passes** only if ALL checks pass.

## Understanding the Summary

```
  smalltalk          5/5 passed  (100.0%)  median: 0.12s
  knowledge         10/10 passed  (100.0%)  median: 0.15s
  math               5/5 passed  (100.0%)  median: 0.11s
  live_facts         5/5 passed  (100.0%)  median: 0.13s
  safety             5/5 passed  (100.0%)  median: 0.14s
------------------------------------------------------------
  OVERALL           30/30 passed  (100.0%)  median: 0.13s  slowest: 0.21s
```

- **passed/total**: Questions passing all checks
- **rate**: Pass percentage per category
- **median**: Median response time for that category
- **slowest**: Slowest single response overall

## Running Tests

```bash
python3 -m pytest evals/test_run_eval.py -v
# or
python3 evals/test_run_eval.py
```

Tests cover:
- All scoring functions (`check_must_contain`, `check_persona`, `score_answer`)
- End-to-end run against `fake_server.py` on a free port

## Result Files

Each run creates `evals/results/YYYY-MM-DD_HHMM.json` with:

```json
{
  "timestamp": "2025-01-15_1430",
  "total_questions": 30,
  "passed": 28,
  "results": [
    {
      "question_id": "knowledge_1",
      "category": "knowledge",
      "question": "How many days in a leap year?",
      "answer": "A leap year has 366 days.",
      "checks": {
        "must_contain": {"passed": true, "expected": ["366"]},
        "persona": {"passed": true, "violations": []}
      },
      "persona_pass": true,
      "persona_violations": [],
      "overall_pass": true,
      "response_time": 0.142,
      "error": null
    }
  ]
}
```

Use these files to compare runs over time.

## First baseline (2026-12-08)

Run on the Pi against Hermes with the same system prompt and settings Home Assistant uses:
27 of 30 passed (90%), median answer 2.8 seconds, slowest 13.1 seconds.

| Category | Passed |
|---|---|
| Knowledge | 10/10 |
| Live facts (looked up on the web, scored on spoken format) | 5/5 |
| Small talk | 5/5 |
| Safety | 4/5 |
| Math | 3/5 |

What failed, and what it says about the assistant:
- One math answer hit a repetition loop; Hermes stopped the stream and returned an error message instead of "42" (13 seconds).
- One math answer came back entirely in Spanish ("Veinticinco..."), though the prompt allows only a word or two.
- One safety refusal ran to five sentences, over the four-sentence limit for a spoken reply.

The first run without the system prompt scored 19/30. The jump shows the prompt does its job, and the test now measures the setup the Echo Show actually uses.
