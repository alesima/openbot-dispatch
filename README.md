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

- target: publish
- title: task
- source: /abs/path/to/task.md
- task: Execute the task described in the content below and report back.

## Content
... (the task file, verbatim: your discovery notes + the explicit task)
```

OpenBot agents already read `pending-*.md` drops in the app — you
prompt the receiving agent ("process the pending dispatch in
conteudo") and it acts with its own logins, browser and tools. No
network, no credentials in this tool, no API guessing: file in,
pending file out.

## OpenCode plugin (recommended for OpenCode users)

A native `openbot_dispatch` tool inside your OpenCode sessions — the
agent previews (`dryRun`), shows you the payload, and dispatches only
after you confirm in chat. The tool asks through OpenCode's permission
system (`openbot.dispatch`), so you can allow/ask/deny it like any
other action.

Global install (all projects):

```sh
cp plugins/openbot-dispatch.ts ~/.config/opencode/plugins/
```

Per-project: copy it into `.opencode/plugins/` in the repo. Package
install also works: `opencode plugin add github:alesima/openbot-dispatch`.

Optional plugin options (`root`, `bucket`) can be set with the object
form in `opencode.json(c)`; defaults are `~/OpenBot/Shared` and
`conteudo` (env `OPENBOT_ROOT` overrides the root).

Example prompt in OpenCode:

> Research X, write the task file with an explicit task section,
> preview the OpenBot dispatch with dryRun, show me, then dispatch to
> bucket `conteudo`.

## Install (CLI, any agent)

Single Python 3 stdlib script, no dependencies — for Claude Code,
Codex, herdr panes, or anywhere without OpenCode plugins:

```sh
cp openbot-dispatch ~/.local/bin/
chmod +x ~/.local/bin/openbot-dispatch
```

## Usage

Two-step flow (recommended inside agent sessions — show the human the
payload before dispatching):

```sh
# 1. The agent wrote task.md during the session (discovery + explicit task).
#    Preview exactly what would be dispatched:
openbot-dispatch task.md --bucket conteudo --dry-run

# 2. After you confirm in chat, dispatch for real:
openbot-dispatch task.md --bucket conteudo
# -> ~/OpenBot/Shared/conteudo/pending-<timestamp>-task.md
```

Options:

- `--bucket` — drop bucket under the shared root (default: `conteudo`)
- `--root` — shared root (default: `$OPENBOT_ROOT` or `~/OpenBot/Shared`)
- `--target` — free-form target label (metadata only; no special-casing)
- `--title` — task title (default: file stem)
- `--instructions` — override the task instructions for the receiving agent
- `--dry-run` — print the payload, write nothing

Exit codes: `0` ok, `2` bad input (missing/empty file, invalid
bucket), `1` write failure.

## Agent workflow (opencode / Claude Code / Codex)

1. The coding agent writes the task file: discovery notes plus an
   explicit task section ("Task for the OpenBot agent: ...").
2. Agent runs `openbot-dispatch <file> --bucket <b> --dry-run` and
   shows you the payload in chat.
3. You confirm; agent re-runs without `--dry-run`.
4. In OpenBot, prompt the receiving agent to process the pending drop
   in that bucket. It executes the task and reports back in the app.

## Safety

- Reads only the named file. Never reads environment secrets,
  credential stores or other files.
- Writes only under `<root>/<bucket>/pending-*.md`; bucket names are
  validated (no path traversal), new drop dirs are created `0700`.
- No network calls of any kind.

## Development

```sh
python3 -m unittest discover -s tests -v   # CLI
npm install && node --test tests/plugin.test.mjs  # OpenCode plugin
```

## License

MIT — see [LICENSE](LICENSE).

---

By [Alex Silva](https://github.com/alesima) — fractional CTO & SRE
consultant. More at [alexsilvas.com](https://alexsilvas.com/).
