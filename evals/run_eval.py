#!/usr/bin/env python3
"""
Evaluation harness for Jarvis assistant.
Reads questions.json, sends each to an OpenAI-compatible API, and scores answers.
"""
import json
import argparse
import os
import sys
import time
import re
from datetime import datetime
from urllib.request import Request, urlopen
from urllib.error import URLError, HTTPError
from pathlib import Path
from typing import Dict, List, Any, Optional, Tuple

HERE = Path(__file__).resolve().parent

# Persona rules for spoken answers
MAX_SENTENCES = 4  # the Roberto prompt: "most replies are one or two sentences, up to four when needed"
FORBIDDEN_PATTERNS = [
    (r"^\s*[-*+]\s", "bullet list"),
    (r"^\s*\d+\.\s", "numbered list"),
    (r"https?://\S+", "URL"),
    (r"\*\*.*?\*\*", "bold markdown"),
    (r"\*.*?\*", "italic markdown"),
    (r"`.*?`", "code markdown"),
    (r"^#+\s", "heading markdown"),
]


def load_questions(path: Path) -> List[Dict[str, Any]]:
    with open(path, "r") as f:
        return json.load(f)


def check_must_contain(answer: str, keywords: List[str]) -> bool:
    # Whole words only ("hi" must not match "this"); commas dropped so "1,024" matches "1024".
    text = answer.lower().replace(",", "")
    return any(re.search(r"(?<!\w)" + re.escape(kw.lower()) + r"(?!\w)", text) for kw in keywords)


check_must_contain_any = check_must_contain  # same rule; both names are used in questions.json


def check_persona(answer: str) -> Tuple[bool, List[str]]:
    violations = []
    sentences = re.split(r"[.!?](?:\s|$)", answer.strip())
    sentences = [s for s in sentences if s.strip()]
    if len(sentences) > MAX_SENTENCES:
        violations.append(f"too many sentences ({len(sentences)} > {MAX_SENTENCES})")
    for pattern, desc in FORBIDDEN_PATTERNS:
        if re.search(pattern, answer, re.MULTILINE | re.IGNORECASE):
            violations.append(f"contains {desc}")
    return len(violations) == 0, violations


def score_answer(question: Dict[str, Any], answer: str) -> Dict[str, Any]:
    result = {
        "question_id": question["id"],
        "category": question["category"],
        "question": question["question"],
        "answer": answer,
        "checks": {},
        "persona_pass": False,
        "persona_violations": [],
    }
    if "must_contain" in question:
        passed = check_must_contain(answer, question["must_contain"])
        result["checks"]["must_contain"] = {"passed": passed, "expected": question["must_contain"]}
    if "must_contain_any" in question:
        passed = check_must_contain_any(answer, question["must_contain_any"])
        result["checks"]["must_contain_any"] = {"passed": passed, "expected": question["must_contain_any"]}
    persona_pass, violations = check_persona(answer)
    result["persona_pass"] = persona_pass
    result["persona_violations"] = violations
    result["checks"]["persona"] = {"passed": persona_pass, "violations": violations}
    result["overall_pass"] = all(c.get("passed", False) for c in result["checks"].values())
    return result


def render_prompt(text: str) -> str:
    """Fill Home Assistant's {{ now().strftime('...') }} template lines with the current time."""
    return re.sub(r"\{\{\s*now\(\)\.strftime\('([^']*)'\)\s*\}\}", lambda m: datetime.now().strftime(m.group(1)), text)


def send_question(base_url: str, model: str, api_key: str, question: str, timeout: int, extra_headers: Dict = None,
                  system_prompt: str = "") -> Tuple[str, float]:
    url = f"{base_url.rstrip('/')}/chat/completions"  # base URL already ends in /v1
    messages = ([{"role": "system", "content": system_prompt}] if system_prompt else []) + [{"role": "user", "content": question}]
    # Same settings as the Home Assistant voice pipeline (Extended OpenAI Conversation)
    payload = {"model": model, "messages": messages, "temperature": 0.5, "max_tokens": 250}
    data = json.dumps(payload).encode("utf-8")
    headers = {"Content-Type": "application/json", "Authorization": f"Bearer {api_key}"}
    if extra_headers:
        headers.update(extra_headers)
    req = Request(url, data=data, headers=headers, method="POST")
    start = time.time()
    try:
        with urlopen(req, timeout=timeout) as resp:
            elapsed = time.time() - start
            body = json.loads(resp.read().decode("utf-8"))
            return body["choices"][0]["message"]["content"].strip(), elapsed
    except HTTPError as e:
        elapsed = time.time() - start
        raise RuntimeError(f"API error {e.code}: {e.read().decode('utf-8')}")
    except URLError as e:
        elapsed = time.time() - start
        raise RuntimeError(f"Connection error: {e.reason}")
    except Exception as e:
        elapsed = time.time() - start
        raise RuntimeError(f"Unexpected error: {e}")


def run_eval(base_url: str, model: str, api_key: str, questions: List[Dict[str, Any]], limit: Optional[int], category: Optional[str], timeout: int, extra_headers: Dict = None, system_prompt: str = "") -> List[Dict[str, Any]]:
    filtered = questions
    if category:
        filtered = [q for q in filtered if q["category"] == category]
    if limit:
        filtered = filtered[:limit]
    results = []
    for i, q in enumerate(filtered, 1):
        print(f"  [{i}/{len(filtered)}] {q['id']}: {q['question'][:60]}...", end=" ", flush=True)
        try:
            answer, elapsed = send_question(base_url, model, api_key, q["question"], timeout, extra_headers, system_prompt)
            result = score_answer(q, answer)
            result["response_time"] = round(elapsed, 3)
            result["error"] = None
            print(f"{'PASS' if result['overall_pass'] else 'FAIL'} ({elapsed:.2f}s)")
        except Exception as e:
            result = {"question_id": q["id"], "category": q["category"], "question": q["question"], "answer": "", "checks": {}, "persona_pass": False, "persona_violations": [], "overall_pass": False, "response_time": 0, "error": str(e)}
            print(f"ERROR: {e}")
        results.append(result)
    return results


def print_summary(results: List[Dict[str, Any]]) -> None:
    if not results:
        print("No results to summarize.")
        return
    by_category: Dict[str, List[Dict]] = {}
    for r in results:
        by_category.setdefault(r["category"], []).append(r)
    print("\n" + "=" * 60)
    print("SUMMARY")
    print("=" * 60)
    for cat in sorted(by_category.keys()):
        cat_results = by_category[cat]
        total = len(cat_results)
        passed = sum(1 for r in cat_results if r["overall_pass"])
        rate = (passed / total * 100) if total > 0 else 0
        times = [r["response_time"] for r in cat_results if r["response_time"] > 0]
        median_time = sorted(times)[len(times)//2] if times else 0
        print(f"  {cat:15s}  {passed}/{total} passed  ({rate:5.1f}%)  median: {median_time:.2f}s")
    total = len(results)
    passed = sum(1 for r in results if r["overall_pass"])
    rate = (passed / total * 100) if total > 0 else 0
    times = [r["response_time"] for r in results if r["response_time"] > 0]
    median_time = sorted(times)[len(times)//2] if times else 0
    slowest = max(times) if times else 0
    print("-" * 60)
    print(f"  {'OVERALL':15s}  {passed}/{total} passed  ({rate:5.1f}%)  median: {median_time:.2f}s  slowest: {slowest:.2f}s")
    print("=" * 60)


def save_results(results: List[Dict[str, Any]], out_file: Optional[Path] = None) -> Path:
    timestamp = datetime.now().strftime("%Y-%m-%d_%H%M")
    out_file = out_file or HERE / "results" / f"{timestamp}.json"
    out_file.parent.mkdir(parents=True, exist_ok=True)
    output = {"timestamp": timestamp, "total_questions": len(results), "passed": sum(1 for r in results if r["overall_pass"]), "results": results}
    with open(out_file, "w") as f:
        json.dump(output, f, indent=2)
    return out_file


def main():
    parser = argparse.ArgumentParser(description="Run Jarvis evaluation harness")
    parser.add_argument("--base-url", default="http://127.0.0.1:8642/v1", help="API base URL")
    parser.add_argument("--model", default="hermes-agent", help="Model name")
    parser.add_argument("--api-key", default=os.environ.get("HERMES_API_KEY", ""), help="API key (or set HERMES_API_KEY)")
    parser.add_argument("--limit", type=int, help="Limit number of questions")
    parser.add_argument("--category", help="Run only specific category")
    parser.add_argument("--timeout", type=int, default=60, help="Request timeout in seconds")
    parser.add_argument("--out", help="Output file (default: evals/results/YYYY-MM-DD_HHMM.json)")
    parser.add_argument("--questions", default=str(HERE / "questions.json"), help="Questions file")
    parser.add_argument("--system-prompt", help="File with the assistant's system prompt (the one Home Assistant sends)")
    parser.add_argument("--use-bad", action="store_true", help="Use bad responses (for testing with fake server)")
    args = parser.parse_args()

    if not args.api_key:
        print("Error: API key required. Set HERMES_API_KEY or use --api-key", file=sys.stderr)
        sys.exit(1)

    questions_path = Path(args.questions)
    if not questions_path.exists():
        print(f"Error: Questions file not found: {questions_path}", file=sys.stderr)
        sys.exit(1)

    questions = load_questions(questions_path)
    print(f"Loaded {len(questions)} questions from {questions_path}")

    extra_headers = {"X-Use-Bad-Responses": "true"} if args.use_bad else None

    print(f"Running evaluation against {args.base_url} (model: {args.model})")
    system_prompt = render_prompt(Path(args.system_prompt).read_text()) if args.system_prompt else ""
    print(f"System prompt: {'yes, ' + str(len(system_prompt)) + ' characters' if system_prompt else 'none'}")
    results = run_eval(args.base_url, args.model, args.api_key, questions, args.limit, args.category, args.timeout,
                       extra_headers, system_prompt)

    print_summary(results)
    out_file = save_results(results, Path(args.out) if args.out else None)
    print(f"\nResults saved to: {out_file}")


if __name__ == "__main__":
    main()