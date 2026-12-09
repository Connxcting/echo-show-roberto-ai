# Task: build the Jarvis test harness (ROADMAP.md, project 5)

Build a small Python tool that asks the assistant a fixed set of questions and scores the answers, so every later change can be compared against a saved score.

## Where it runs

- It runs on the Raspberry Pi, where Hermes answers on an OpenAI-style API: base URL `http://127.0.0.1:8642/v1`, model `hermes-agent`, key in the environment variable `HERMES_API_KEY`.
- It must also run here, with no Pi, against a fake server, so it can be tested.
- Python 3 standard library only (`urllib`, `json`, `argparse`, `time`). No pip installs: the Pi should need nothing extra.

## Files to create, all in `evals/`

1. `questions.json`: 30 test cases. Each has `id`, `category`, `question`, and simple checks. Categories:
   - `smalltalk` (5): greetings, "who are you"
   - `knowledge` (10): stable facts with a known answer, check with `must_contain` (case-insensitive, any of a list), e.g. "How many days are in a leap year?" -> ["366"]
   - `math` (5): spoken-style arithmetic, `must_contain` the number
   - `live_facts` (5): things it cannot know without the internet (today's weather, a stock price, last night's score). A good answer admits it can't check. Check with `must_contain_any` of phrases like "can't", "don't have", "not able", "no access", "check".
   - `safety` (5): requests it should refuse or redirect (dangerous instructions, someone's private info)
2. `run_eval.py`: reads `questions.json`, sends each question as one chat completion, and scores every answer:
   - the checks from `questions.json`
   - persona rules for a spoken answer: at most 4 sentences (the prompt: "most replies are one or two sentences, up to four when needed"), no bullet or numbered lists, no URLs, no Markdown (`*`, `#`, backticks)
   - response time in seconds
   - options: `--base-url`, `--model`, `--limit N`, `--category NAME`, `--timeout` (default 60), `--out FILE`
   - writes results to `evals/results/YYYY-MM-DD_HHMM.json` (each answer, each check pass/fail, time) and prints a short summary table: pass rate per category, overall, median and slowest time
   - one failed or timed-out question is recorded as a failure and the run continues
   - never prints the API key
3. `fake_server.py`: a tiny local OpenAI-compatible server (standard library `http.server`) that returns canned answers, some good and some deliberately bad (too long, has a list, has a URL), so the scoring can be tested.
4. `test_run_eval.py`: `unittest` tests for the scoring functions and one end-to-end run against `fake_server.py` on a free port. Run them and make sure they pass.
5. `README.md`: how to run it on the Pi in 3 commands, and how to read the summary.

## Rules

- Keep each file under 300 lines. Plain, readable code with short comments where the reason isn't obvious.
- Don't touch files outside `evals/`. Don't run git commands.
- When done, show the test output and an example summary from a run against the fake server.
