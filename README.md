# openbot-dispatch

**Dispatch tasks from your coding agent to your OpenBot team.**

You are deep in an opencode (or Claude Code / Codex) session doing
discovery work — research, drafts, a finished article. When the next
step belongs to one of your OpenBot agents (publish it, send it,
process it), `openbot-dispatch` turns a markdown file into a
`pending-*.md` task drop in your OpenBot shared folder:

```
~/OpenBot/Shared/<bucket>/pending-<timestamp>-<slug>.md
# conteudo — pending dispatch 2026-12-26 14:32

- target: dev.to
- title: One toggle for every AI coding agent in Neovim
- source: /abs/path/to/article.md
- task: Publish the article below on dev.to ...

## Content
...
```

OpenBot agents already read `pending-*.md` drops in the app — you
prompt the receiving agent ("process the pending dispatch in
conteudo") and it acts with its own logins, browser and tools. No
network, no credentials in this tool, no API guessing: file in,
pending file out.

## Install

Single Python 3 stdlib script, no dependencies:

```sh
cp openbot-dispatch ~/.local/bin/
chmod +x ~/.local/bin/openbot-dispatch
```

## Usage

Two-step flow (recommended inside agent sessions — show the human the
payload before dispatching):

```sh
# 1. Preview exactly what would be dispatched
openbot-dispatch article.md --target dev.to --dry-run

# 2. After confirmation, dispatch for real
openbot-dispatch article.md --target dev.to
# -> ~/OpenBot/Shared/conteudo/pending-2026-12-26-143000-one-toggle-for-every-ai-coding-agent.md
```

Options:

- `--bucket` — drop bucket under the shared root (default: `conteudo`)
- `--root` — shared root (default: `$OPENBOT_ROOT` or `~/OpenBot/Shared`)
- `--target` — target label, e.g. `dev.to` (selects canned instructions)
- `--title` — task title (default: file stem)
- `--instructions` — override the task instructions for the receiving agent
- `--dry-run` — print the payload, write nothing

Exit codes: `0` ok, `2` bad input (missing/empty file, invalid
bucket), `1` write failure.

## Agent workflow (opencode / Claude Code / Codex)

1. The coding agent writes the task file (findings, draft, article).
2. Agent runs `openbot-dispatch <file> --target <x> --dry-run` and
   shows you the payload in chat.
3. You confirm; agent re-runs without `--dry-run`.
4. In OpenBot, prompt the receiving agent to process the pending drop
   in that bucket. It publishes/acts and reports back in the app.

## Safety

- Reads only the named file. Never reads environment secrets,
  credential stores or other files.
- Writes only under `<root>/<bucket>/pending-*.md`; bucket names are
  validated (no path traversal), new drop dirs are created `0700`.
- No network calls of any kind.

## Development

```sh
python3 -m unittest discover -s tests -v
```

## License

MIT — see [LICENSE](LICENSE).

---

By [Alex Silva](https://github.com/alesima) — fractional CTO & SRE
consultant. More at [alexsilvas.com](https://alexsilvas.com/).
