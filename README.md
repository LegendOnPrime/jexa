# Jexa — abandoned voice-assistant prototypes (April 2026)

"Jexa" was the name of my first attempts at a voice assistant that could control my
PC, built in mid-April 2026 and abandoned soon after. It was later replaced by
[Jarvis](https://github.com/LegendOnPrime/jarvis), which was a fresh build, not a
continuation of this code.

**Honest status: abandoned, never finished, and no test results were ever recorded.**
This repo is a learning record. Don't deploy it as-is. See the security section.

There were two separate Jexa experiments. Only the second one survives:

| | What | In this repo? |
|---|---|---|
| **Jexa v1 (desktop)** | Python app: wake word "Jexa" → local Whisper speech-to-text (faster-whisper on CUDA) → Gemini 1.5 Flash tool-use agent → edge-tts voice. Could click, type, open apps, browse, control Spotify and take screenshots. | **No.** The code was deleted on 2026-05-04 and no copy exists. |
| **Jexa Alexa skill** | An Amazon Alexa skill: a Lambda answers questions with Claude and can forward "run …" commands to a relay server on my home PC. | **Yes**: `lambda/` and `relay/` (files dated 2026-04-13/14). |

---

## How the Alexa version works

```
"Alexa, ask Jexa …"
  → Alexa skill → AWS Lambda (lambda/index.js, ask-sdk-core)
      AskJexaIntent    → Anthropic API (claude-sonnet-4-6, 512 max tokens) → answer spoken back
      RunCommandIntent → HTTPS POST /run with an x-secret header
                         → ngrok tunnel → relay/server.js (Express, port 3000) on the home PC
                         → runs `claude --print "<command>"` (30 s timeout)
                         → output trimmed to 500 characters and spoken back
```

- **`lambda/index.js`**: the Alexa handlers. It needs the env vars `ANTHROPIC_API_KEY`,
  `RELAY_URL` (the ngrok URL) and `RELAY_SECRET`.
- **`relay/server.js`**: a tiny Express server with a `/run` endpoint guarded by a
  shared-secret header, plus `/health`. It needs `RELAY_SECRET`.
- **`relay/start-jexa.bat`**: opens the relay and an ngrok tunnel in two minimized windows.
  It expects the code in `C:\jarvis-relay` and `ngrok.exe` next to it. Neither path nor
  binary is included.

### What's missing

- **The Alexa interaction model** (the intent/slot JSON that defines `AskJexaIntent`
  and `RunCommandIntent` and their sample phrases) was never saved. Without it you'd
  have to recreate the skill in the Alexa developer console by hand.
- **The deploy zip and ngrok binary** are left out on purpose.

## What actually worked

**Not recorded.** There are no notes, logs or test results showing whether the skill
was ever deployed and used end-to-end. Treat all of it as unverified.

## Known flaws (read before running anything)

1. **Command injection in the relay.** `server.js` builds a shell string,
   `claude --print "${command}"`, and only strips `"` and `\`. On Linux/macOS,
   `$(…)` or backticks in the spoken command would still run in the shell. On Windows,
   `%VAR%` expands. The comment in the code claims it "strips any shell metacharacters".
   **It doesn't.** The fix is `execFile('claude', ['--print', command])` with no shell.
2. **Your home PC is exposed to the internet** through ngrok. The only protection is
   one shared secret in a header: no rate limit, no constant-time compare, no allowlist.
3. **The original code had the secret hard-coded** and printed it to the console on
   startup. In this repo it's read from the `RELAY_SECRET` env var instead. The old value
   was never committed here, and anyone reusing this should pick a long random one.
4. **Voice is a poor command line.** Whatever Alexa transcribes is sent to Claude Code
   as-is, with no confirmation step.
5. **Hard limits:** 30 s per command, answers cut to 500 characters, no memory between
   requests, and the ngrok free URL changes every restart, so you'd have to update the
   Lambda's `RELAY_URL` each time.
6. **Leftover naming:** the `package.json` files still say "jarvis-lambda" and "jarvis-relay".

## Lessons I took from it

- From the desktop v1: a single tool-use agent file, where the LLM picks the tool, was
  cleaner than hard-coded workflows, and local CUDA Whisper gave near-instant
  speech-to-text.
- From the Alexa version: routing through Alexa + Lambda + a tunnel adds latency,
  limits and a public attack surface. Jarvis talks to the PC directly instead.

## Status

**Abandoned.** Superseded by Jarvis (June 2026). Not maintained.

## License

MIT. See [`LICENSE`](LICENSE). You need your own API keys and accounts for any service this code talks to. None are included.
