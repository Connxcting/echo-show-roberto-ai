# Roadmap: Jarvis

The assistant is now called Jarvis. It keeps Roberto's personality and wakes on "Hey Jarvis", one of the wake words TECHO5 already ships, so no custom wake word training is needed.

The plan below takes the five AI engineering projects from a TikTok by @legitalgorithmswithpeter (posted 2026-12-07) and fits each one to this device. Each project is one session or two. The order puts the test harness first, so every later change has a score to compare against.

## Status (2026-12-09)

- Done: step 0 (rename to Jarvis), project 5 (eval harness, baseline 27/30).
- Done, not in the original list: always-on animated eyes with a weather, Uptime Kuma and Pi health strip, and homelab voice control (status, confirmed restarts, outage alerts). Both are described in the README.
- Next: re-run the evals after the prompt changes (English only, name Jarvis), then project 4.

## Step 0: rename to Jarvis (about 10 minutes)

1. In Home Assistant, open the Echo's Assist satellite and set the wake word to **Hey Jarvis**. It runs on microWakeWord, one of the four light models. Plain "Jarvis" also exists but runs on openWakeWord and uses about seven times the processor time.
2. In Settings, Voice assistants, open the assistant and pick **Hey Jarvis** again in its wake word field. A saved ID like `hey_jarvis_v0.1` fails silently (TECHO5 docs, setup.md).
3. Rename the device from "Roberto AI" to "Jarvis" in Settings, Devices & services.
4. In the Extended OpenAI Conversation prompt, change the name Roberto to Jarvis and leave the rest of the personality.
5. Test: "Hey Jarvis, what time is it", then "Hey Jarvis, who are you".

## Project 5 first: test harness (about 2 hours)

The video calls this one the most important: proof that the answers are right, and that they stay right after changes.

- A file of 30 to 50 test questions, each with what a good answer must do: fixed commands ("set a timer for five minutes"), open questions, and questions it should refuse or admit it doesn't know (live facts it can't check).
- A Python script that sends each question to Hermes at `http://127.0.0.1:8642/v1` and checks the persona rules from the prompt: answer first, one or two sentences, no lists or links, no made-up live facts.
- Response time for every answer (the first test took 3.6 seconds).
- A second model grades the open answers for accuracy (an LLM as judge), plus a handful of answers graded by hand to check the judge.
- Run it before and after every change below and save each run's scores in the repo.

Teaches: LLM evaluation, regression testing.

## Project 4: research assistant (about 2 hours)

"Hey Jarvis, look up the best way to back up a Raspberry Pi." Hermes searches several sources and says a one or two sentence answer out loud. The full report with citations goes to the Telegram bot that Hermes already runs. The report must flag sources that disagree, and each citation must back the sentence it sits on.

Teaches: AI agents, search, source checking. Add the research questions to the test file.

## Project 2: voice receptionist, calendar edition (1 to 2 hours)

"Hey Jarvis, am I free Thursday at 3?" then "Book a call with the recruiter at 3." Jarvis checks a real calendar, books the slot, says it back for a yes or no, and copes with being interrupted.

To decide first: which calendar (Home Assistant's Local Calendar, Outlook or Google), and whether Home Assistant or Hermes calls the calendar. Use tools is off in Extended OpenAI Conversation right now, so one of the two needs tool calling turned on.

Teaches: tool calling, API integration, speech to text, text to speech.

## Project 1: document assistant (2 to 3 hours)

"Hey Jarvis, how did I set up Vaultwarden?" Jarvis answers from Obsidian notes and names the note the answer came from. The notes are split into chunks, turned into embeddings and stored in a vector database on the Pi.

Privacy limit: Hermes sends what it reads to NVIDIA's servers, so index only the homelab folder. Family, legal and career notes stay out.

Teaches: RAG, embeddings, vector databases.

## Project 3: receipt and bill reader (2 to 3 hours)

"Hey Jarvis, read this receipt" while holding it up to the Echo's camera. Hermes's default model (Nemotron VL) reads images. It pulls out the store, date, total and tax as structured data, checks that the items add up to the total, and flags anything it is unsure of for a person to check.

This is the loosest fit for a voice device, so it comes last. It can also run from the PC with a scanned file.

Teaches: OCR, structured outputs, data validation.

## For the portfolio

For each project: write down the decisions and why, show the test scores before and after, and keep it running on the device. That last part, deployed and documented, is what the video says shows real skill.
