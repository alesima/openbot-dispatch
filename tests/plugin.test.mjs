import assert from "node:assert/strict"
import { mkdtemp, readFile, readdir, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"
import plugin from "../plugins/openbot-dispatch.ts"

async function makeTool(options = {}) {
  let definition
  const permissions = []
  const ctx = {
    options,
    permission: {
      assert: async (input) => {
        permissions.push(input)
      },
    },
    tool: {
      transform: async (callback) => {
        callback({
          namespace() {},
          add(def) {
            definition = def
          },
        })
      },
    },
  }
  await plugin.setup(ctx)
  return { definition, permissions }
}

const context = { sessionID: "test-session", agent: "build", messageID: "m1", id: "openbot_dispatch" }

test("dryRun previews payload and writes nothing", async () => {
  const root = await mkdtemp(join(tmpdir(), "openbot-dispatch-"))
  const { definition } = await makeTool({ root })
  const result = await definition.execute(
    { content: "# Findings\n\nDo the thing.", target: "publish", dryRun: true },
    context,
  )
  assert.match(result.content, /# conteudo — pending dispatch/)
  assert.match(result.content, /- target: publish/)
  assert.match(result.content, /Do the thing\./)
  assert.deepEqual(await readdir(root), [])
})

test("execute writes pending drop and asks permission", async () => {
  const root = await mkdtemp(join(tmpdir(), "openbot-dispatch-"))
  const { definition, permissions } = await makeTool({ root })
  const result = await definition.execute({ content: "# Findings\n\nDo the thing.", title: "My Task" }, context)
  const bucketDir = join(root, "conteudo")
  const files = await readdir(bucketDir)
  assert.equal(files.length, 1)
  assert.match(files[0], /^pending-.*-my-task\.md$/)
  assert.match(result.content, /Dispatched to OpenBot \(conteudo\)/)
  const text = await readFile(join(bucketDir, files[0]), "utf8")
  assert.match(text, /Execute the task described in the content below/)
  assert.equal(permissions.length, 1)
  assert.equal(permissions[0].action, "openbot.dispatch")
  assert.equal(permissions[0].sessionID, "test-session")
})

test("file input derives title from first heading", async () => {
  const root = await mkdtemp(join(tmpdir(), "openbot-dispatch-"))
  const dir = await mkdtemp(join(tmpdir(), "openbot-task-"))
  const file = join(dir, "notes.md")
  await writeFile(file, "# Discovery Results\n\nbody\n", "utf8")
  const { definition } = await makeTool({ root })
  const result = await definition.execute({ file, bucket: "outreach" }, context)
  assert.match(result.content, /\(outreach\)/)
  const files = await readdir(join(root, "outreach"))
  assert.match(files[0], /discovery-results/)
})

test("invalid bucket is rejected", async () => {
  const { definition } = await makeTool({})
  await assert.rejects(
    definition.execute({ content: "x", bucket: "../evil" }, context),
    /invalid bucket/,
  )
})

test("empty content is rejected", async () => {
  const { definition } = await makeTool({})
  await assert.rejects(definition.execute({ content: "  " }, context), /non-empty/)
})
