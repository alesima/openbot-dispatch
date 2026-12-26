import { Plugin } from "@opencode/plugin"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import { homedir } from "node:os"
import { join } from "node:path"

type DispatchInput = {
  content?: string
  file?: string
  bucket?: string
  target?: string
  title?: string
  instructions?: string
  dryRun?: boolean
}

const DEFAULT_INSTRUCTIONS = "Execute the task described in the content below and report back."

function slugify(text: string): string {
  const slug = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "")
  return slug === "" ? "untitled" : slug
}

function bucketValid(bucket: string): boolean {
  return /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(bucket) && !bucket.includes("..")
}

function pad(value: number): string {
  return String(value).padStart(2, "0")
}

function stamp(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`
}

function headerDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function deriveTitle(content: string, file?: string): string {
  for (const line of content.split("\n")) {
    if (line.startsWith("# ")) {
      return line.slice(2).trim()
    }
  }
  if (file) {
    const base = file.split("/").pop() ?? "task"
    return base.replace(/\.(md|markdown|txt)$/i, "")
  }
  return "task"
}

export default Plugin.define({
  id: "openbot-dispatch",
  async setup(ctx) {
    const options = (ctx.options ?? {}) as { root?: string; bucket?: string }
    const root = options.root ?? process.env.OPENBOT_ROOT ?? join(homedir(), "OpenBot", "Shared")
    const defaultBucket = options.bucket ?? "conteudo"

    await ctx.tool.transform((editor) => {
      editor.namespace({
        name: "openbot",
        description: "Dispatch tasks to OpenBot shared drops (pending-*.md) for OpenBot agents to execute",
      })
      editor.add({
        name: "dispatch",
        description:
          "Write a task document (discovery findings + an explicit task section) into an OpenBot shared drop as pending-*.md, for an OpenBot agent to execute in the OpenBot app. Preview with dryRun=true first and only dispatch for real after the user confirms in chat.",
        input: {
          type: "object",
          properties: {
            content: { type: "string", description: "Task document markdown (alternative to file)" },
            file: { type: "string", description: "Path to an existing task markdown file" },
            bucket: { type: "string", description: "Drop bucket under the shared root (default: conteudo)" },
            target: { type: "string", description: "Free-form target label, metadata only" },
            title: { type: "string", description: "Task title (default: first heading or file stem)" },
            instructions: { type: "string", description: "Instructions for the receiving OpenBot agent" },
            dryRun: { type: "boolean", description: "Preview the payload without writing (default: false)" },
          },
          required: [],
          additionalProperties: false,
        },
        options: { namespace: "openbot", codemode: true },
        execute: async (input: DispatchInput, context: any) => {
          const bucket = input.bucket ?? defaultBucket
          if (!bucketValid(bucket)) {
            throw new Error(`invalid bucket name: ${bucket}`)
          }

          let content = input.content
          let source = "(inline content)"
          if (input.file) {
            content = await readFile(input.file, "utf8")
            source = input.file
          }
          if (!content || !content.trim()) {
            throw new Error("openbot_dispatch requires non-empty content or file")
          }

          const dropDir = join(root, bucket)
          await ctx.permission.assert({
            sessionID: context.sessionID,
            agent: context.agent,
            source: { type: "tool", messageID: context.messageID, id: context.id },
            action: "openbot.dispatch",
            resources: [dropDir],
          })

          const title = input.title ?? deriveTitle(content, input.file)
          const instructions = input.instructions ?? DEFAULT_INSTRUCTIONS
          const now = new Date()
          const payload = [
            `# ${bucket} — pending dispatch ${headerDate(now)}`,
            "",
            `- target: ${input.target ?? ""}`,
            `- title: ${title}`,
            `- source: ${source}`,
            `- task: ${instructions}`,
            "",
            "## Content",
            "",
            content.replace(/\n+$/, ""),
            "",
          ].join("\n")

          if (input.dryRun) {
            return { content: payload }
          }

          await mkdir(dropDir, { recursive: true, mode: 0o700 })
          const path = join(dropDir, `pending-${stamp(now)}-${slugify(title)}.md`)
          await writeFile(path, payload, "utf8")
          return {
            content: `Dispatched to OpenBot (${bucket}): ${path}\nPrompt the receiving agent in the OpenBot app to process this pending drop.`,
          }
        },
      } as any)
    })
  },
})
