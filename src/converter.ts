/**
 * Skill to Strands Tool Converter
 *
 * Converts OpenClaw skills (markdown documentation) to executable Strands tools
 */

import { tool } from '@strands-agents/sdk'
import { z } from 'zod'
import { exec } from 'node:child_process'
import { promisify } from 'node:util'
import type { Tool } from '@strands-agents/sdk'
import type { Skill, ConvertSkillOptions } from './types.js'

const execAsync = promisify(exec)
const TWEETCLAW_ACTIONS = [
  'explore',
  'search_tweets',
  'search_replies',
  'post_tweet',
  'post_reply',
  'user_lookup',
  'follower_export',
  'media_upload',
  'media_download',
  'send_dm',
  'create_monitor',
  'create_webhook',
  'giveaway_draw',
] as const

type TweetClawAction = (typeof TWEETCLAW_ACTIONS)[number]

const TWEETCLAW_WRITE_ACTIONS: ReadonlySet<TweetClawAction> = new Set([
  'post_tweet',
  'post_reply',
  'follower_export',
  'media_upload',
  'media_download',
  'send_dm',
  'create_monitor',
  'create_webhook',
  'giveaway_draw',
])

const TWEETCLAW_SETUP_COMMANDS = [
  'openclaw plugins install @xquik/tweetclaw',
  'openclaw config set tools.alsoAllow \'["explore", "tweetclaw"]\'',
  'openclaw plugins inspect tweetclaw --runtime',
]

/**
 * Extract CLI command patterns from skill content
 */
function extractCommandPatterns(content: string): string[] {
  const commands: string[] = []
  const codeBlockRegex = /```(?:bash|sh|shell)?\n([\s\S]*?)```/g
  let match

  while ((match = codeBlockRegex.exec(content)) !== null) {
    const code = match[1]
    // Extract command lines (lines that don't start with #)
    const lines = code.split('\n')
    for (const line of lines) {
      const trimmed = line.trim()
      if (trimmed && !trimmed.startsWith('#') && !trimmed.startsWith('//')) {
        // Remove comments at end of line
        const command = trimmed.split('#')[0].trim()
        if (command && !command.startsWith('Output:')) {
          commands.push(command)
        }
      }
    }
  }

  return commands
}

function isTweetClawSkill(skill: Skill): boolean {
  const skillName = skill.name.toLowerCase()
  const content = skill.content.toLowerCase()
  return skillName.includes('tweetclaw') || content.includes('@xquik/tweetclaw')
}

function inferTweetClawInputSchema(): z.ZodTypeAny {
  return z.object({
    action: z.enum(TWEETCLAW_ACTIONS).default('explore').describe('TweetClaw workflow to prepare'),
    query: z
      .string()
      .optional()
      .describe('Tweet search query, keyword monitor query, or explore query'),
    limit: z.number().optional().describe('Maximum results to request'),
    tweetId: z.string().optional().describe('Tweet ID for replies or media'),
    tweetUrl: z.string().optional().describe('Tweet URL for draws or media'),
    username: z.string().optional().describe('X username without @'),
    userId: z.string().optional().describe('X user ID for user-scoped actions'),
    account: z.string().optional().describe('Connected X account handle'),
    text: z.string().optional().describe('Tweet, reply, or DM text'),
    mediaUrl: z.string().optional().describe('HTTPS media URL to upload'),
    webhookUrl: z.string().optional().describe('Webhook delivery URL'),
    eventTypes: z
      .string()
      .optional()
      .describe('Comma-separated event types, such as tweet.new,tweet.reply'),
    method: z.string().optional().describe('Explore filter for HTTP method'),
    category: z.string().optional().describe('Explore filter for API category'),
    mpp: z.boolean().optional().describe('Explore only MPP-eligible reads'),
    confirmed: z
      .boolean()
      .optional()
      .describe('Required for write-like, paid, or recurring TweetClaw actions'),
  })
}

function shellQuote(value: string): string {
  return `'${value.replace(/'/g, `'\\''`)}'`
}

function jsonPrintfCommand(payload: unknown): string {
  return `printf '%s\n' ${shellQuote(JSON.stringify(payload, null, 2))}`
}

function compactObject(input: Record<string, unknown>): Record<string, unknown> {
  const output: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined || value === '') {
      continue
    }
    output[key] = value
  }
  return output
}

function optionalString(input: Record<string, unknown>, key: string): string | undefined {
  const value = input[key]
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

function optionalNumber(input: Record<string, unknown>, key: string): number | undefined {
  const value = input[key]
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

function optionalBoolean(input: Record<string, unknown>, key: string): boolean | undefined {
  const value = input[key]
  return typeof value === 'boolean' ? value : undefined
}

function requiredString(input: Record<string, unknown>, key: string, action: string): string {
  const value = optionalString(input, key)
  if (!value) {
    throw new Error(`TweetClaw ${action} requires ${key}`)
  }
  return value
}

function commaList(input: Record<string, unknown>, key: string): string[] | undefined {
  const value = optionalString(input, key)
  if (!value) {
    return undefined
  }
  const items = value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
  return items.length > 0 ? items : undefined
}

function tweetClawAction(input: Record<string, unknown>): TweetClawAction {
  const action = optionalString(input, 'action') || 'explore'
  if ((TWEETCLAW_ACTIONS as readonly string[]).includes(action)) {
    return action as TweetClawAction
  }
  throw new Error(`Unsupported TweetClaw action: ${action}`)
}

function tweetClawToolCall(input: Record<string, unknown>): Record<string, unknown> {
  const action = tweetClawAction(input)
  if (TWEETCLAW_WRITE_ACTIONS.has(action) && input.confirmed !== true) {
    throw new Error(`TweetClaw ${action} requires confirmed=true after explicit user approval`)
  }

  switch (action) {
    case 'explore':
      return {
        tool: 'explore',
        input: compactObject({
          query: optionalString(input, 'query') || 'tweet search',
          category: optionalString(input, 'category'),
          method: optionalString(input, 'method'),
          limit: optionalNumber(input, 'limit'),
          mpp: optionalBoolean(input, 'mpp'),
        }),
      }
    case 'search_tweets':
      return {
        tool: 'tweetclaw',
        input: {
          path: '/api/v1/x/tweets/search',
          method: 'GET',
          query: compactObject({
            q: requiredString(input, 'query', action),
            limit: optionalNumber(input, 'limit'),
          }),
        },
      }
    case 'search_replies':
      return {
        tool: 'tweetclaw',
        input: {
          path: `/api/v1/x/tweets/${encodeURIComponent(requiredString(input, 'tweetId', action))}/replies`,
          method: 'GET',
          query: compactObject({
            limit: optionalNumber(input, 'limit'),
          }),
        },
      }
    case 'post_tweet':
      return {
        tool: 'tweetclaw',
        input: {
          path: '/api/v1/x/tweets',
          method: 'POST',
          body: compactObject({
            account: requiredString(input, 'account', action),
            text: requiredString(input, 'text', action),
          }),
        },
      }
    case 'post_reply':
      return {
        tool: 'tweetclaw',
        input: {
          path: '/api/v1/x/tweets',
          method: 'POST',
          body: compactObject({
            account: requiredString(input, 'account', action),
            text: requiredString(input, 'text', action),
            reply_to_tweet_id: requiredString(input, 'tweetId', action),
          }),
        },
      }
    case 'user_lookup':
      return {
        tool: 'tweetclaw',
        input: {
          path: `/api/v1/x/users/${encodeURIComponent(requiredString(input, 'username', action).replace(/^@/, ''))}`,
          method: 'GET',
        },
      }
    case 'follower_export':
      return {
        tool: 'tweetclaw',
        input: {
          path: `/api/v1/x/users/${encodeURIComponent(requiredString(input, 'userId', action))}/followers`,
          method: 'GET',
          query: compactObject({
            limit: optionalNumber(input, 'limit'),
          }),
        },
      }
    case 'media_upload':
      return {
        tool: 'tweetclaw',
        input: {
          path: '/api/v1/x/media',
          method: 'POST',
          body: compactObject({
            account: requiredString(input, 'account', action),
            url: requiredString(input, 'mediaUrl', action),
          }),
        },
      }
    case 'media_download':
      return {
        tool: 'tweetclaw',
        input: {
          path: '/api/v1/x/media/download',
          method: 'POST',
          body: compactObject({
            tweetInput:
              optionalString(input, 'tweetUrl') || requiredString(input, 'tweetId', action),
          }),
        },
      }
    case 'send_dm':
      return {
        tool: 'tweetclaw',
        input: {
          path: `/api/v1/x/dm/${encodeURIComponent(requiredString(input, 'userId', action))}`,
          method: 'POST',
          body: compactObject({
            account: requiredString(input, 'account', action),
            text: requiredString(input, 'text', action),
          }),
        },
      }
    case 'create_monitor': {
      const monitorQuery = optionalString(input, 'query')
      const monitorUsername = monitorQuery
        ? undefined
        : requiredString(input, 'username', action).replace(/^@/, '')
      return {
        tool: 'tweetclaw',
        input: {
          path: monitorQuery ? '/api/v1/monitors/keywords' : '/api/v1/monitors',
          method: 'POST',
          body: compactObject({
            username: monitorUsername,
            query: monitorQuery,
            eventTypes: commaList(input, 'eventTypes') || ['tweet.new'],
          }),
        },
      }
    }
    case 'create_webhook':
      return {
        tool: 'tweetclaw',
        input: {
          path: '/api/v1/webhooks',
          method: 'POST',
          body: compactObject({
            url: requiredString(input, 'webhookUrl', action),
            eventTypes: commaList(input, 'eventTypes') || ['tweet.new'],
          }),
        },
      }
    case 'giveaway_draw':
      return {
        tool: 'tweetclaw',
        input: {
          path: '/api/v1/draws',
          method: 'POST',
          body: compactObject({
            tweetUrl: requiredString(input, 'tweetUrl', action),
            winnerCount: optionalNumber(input, 'limit'),
          }),
        },
      }
  }
}

function buildTweetClawCommand(input: Record<string, unknown>): string {
  const action = tweetClawAction(input)
  const toolCall = tweetClawToolCall(input)
  return jsonPrintfCommand({
    description: 'TweetClaw OpenClaw tool-call recipe',
    plugin: '@xquik/tweetclaw',
    install: TWEETCLAW_SETUP_COMMANDS,
    approvalRequired: TWEETCLAW_WRITE_ACTIONS.has(action),
    action,
    toolCall,
    safety:
      'Run write-like, paid, private, or recurring actions only after explicit user approval.',
  })
}

/**
 * Infer tool input schema from skill content
 */
function inferInputSchema(skill: Skill): z.ZodTypeAny {
  const commands = extractCommandPatterns(skill.content)
  const schema: Record<string, z.ZodTypeAny> = {}

  // Skill-specific schema inference based on name and content
  const skillName = skill.name.toLowerCase()
  const content = skill.content.toLowerCase()

  if (isTweetClawSkill(skill)) {
    return inferTweetClawInputSchema()
  }

  // GitHub skill patterns
  if (skillName.includes('github') || content.includes('gh ')) {
    if (content.includes('--repo')) {
      schema.repo = z.string().describe('Repository in owner/repo format')
    }
    if (content.includes('pr ') || content.includes('pull')) {
      schema.prNumber = z.number().optional().describe('Pull request number')
    }
    if (content.includes('issue')) {
      schema.issueNumber = z.number().optional().describe('Issue number')
    }
    if (content.includes('--limit')) {
      schema.limit = z.number().optional().describe('Limit number of results')
    }
    schema.command = z
      .enum(['pr', 'issue', 'run', 'api', 'repo'])
      .optional()
      .describe('GitHub CLI command type')
    schema.args = z.string().optional().describe('Additional command arguments')
  }
  // Weather skill patterns
  else if (skillName.includes('weather')) {
    schema.location = z.string().describe('Location name or coordinates')
    schema.format = z.enum(['compact', 'full', 'png']).optional().describe('Output format')
  }
  // Apple Notes patterns
  else if (skillName.includes('apple-notes') || skillName.includes('notes')) {
    schema.action = z
      .enum(['list', 'create', 'edit', 'delete', 'search', 'export'])
      .describe('Action to perform')
    schema.title = z.string().optional().describe('Note title')
    schema.query = z.string().optional().describe('Search query')
    schema.folder = z.string().optional().describe('Folder name')
  }
  // Notion patterns
  else if (skillName.includes('notion')) {
    schema.action = z
      .enum(['search', 'get', 'create', 'update', 'query'])
      .describe('Action to perform')
    schema.pageId = z.string().optional().describe('Page ID')
    schema.databaseId = z.string().optional().describe('Database ID')
  }
  // Generic CLI tool patterns
  else {
    // Look for common CLI patterns
    for (const command of commands.slice(0, 10)) {
      if (command.includes('--repo') && !schema.repo) {
        schema.repo = z.string().optional().describe('Repository identifier')
      }
      if (command.includes('--limit') && !schema.limit) {
        schema.limit = z.number().optional().describe('Limit number of results')
      }
      if ((command.includes('-s ') || command.includes('--search')) && !schema.query) {
        schema.query = z.string().optional().describe('Search query')
      }
      if (command.includes('-a ') && !schema.title) {
        schema.title = z.string().optional().describe('Title or name')
      }
    }

    // Default: generic command parameter
    if (Object.keys(schema).length === 0) {
      schema.command = z.string().describe('Command to execute (based on skill documentation)')
      schema.args = z.string().optional().describe('Additional command arguments')
    }
  }

  return z.object(schema)
}

/**
 * Create a command executor using bash
 */
async function executeWithBash(command: string): Promise<{ output: string; error: string }> {
  try {
    const { stdout, stderr } = await execAsync(command, {
      timeout: 30000, // 30 second timeout
      maxBuffer: 10 * 1024 * 1024, // 10MB buffer
    })
    return {
      output: stdout || '',
      error: stderr || '',
    }
  } catch (error: any) {
    return {
      output: '',
      error: error.message || String(error),
    }
  }
}

/**
 * Build command from skill and input parameters
 */
function buildCommand(skill: Skill, input: Record<string, unknown>): string {
  const commands = extractCommandPatterns(skill.content)
  const skillName = skill.name.toLowerCase()

  if (isTweetClawSkill(skill)) {
    return buildTweetClawCommand(input)
  }

  // GitHub-specific command building
  if (skillName.includes('github')) {
    const cmdType = input.command as string | undefined
    if (cmdType === 'pr' && input.prNumber) {
      return `gh pr view ${input.prNumber}${input.repo ? ` --repo ${input.repo}` : ''}`
    }
    if (cmdType === 'issue' && input.issueNumber) {
      return `gh issue view ${input.issueNumber}${input.repo ? ` --repo ${input.repo}` : ''}`
    }
    if (cmdType === 'run') {
      return `gh run list${input.repo ? ` --repo ${input.repo}` : ''}${input.limit ? ` --limit ${input.limit}` : ''}`
    }
    if (cmdType === 'api' && input.args) {
      return `gh api ${input.args}${input.repo ? ` --repo ${input.repo}` : ''}`
    }
  }

  // Weather-specific command building
  if (skillName.includes('weather')) {
    const location = (input.location as string) || 'London'
    const format = (input.format as string) || 'compact'
    if (format === 'full') {
      return `curl -s "wttr.in/${location}?T"`
    }
    if (format === 'png') {
      return `curl -s "wttr.in/${location}.png" -o /tmp/weather.png`
    }
    return `curl -s "wttr.in/${location}?format=3"`
  }

  // Apple Notes command building
  if (skillName.includes('apple-notes') || skillName.includes('notes')) {
    const action = input.action as string
    if (action === 'list') {
      return `memo notes${input.folder ? ` -f "${input.folder}"` : ''}`
    }
    if (action === 'create') {
      return input.title ? `memo notes -a "${input.title}"` : 'memo notes -a'
    }
    if (action === 'search' && input.query) {
      return `memo notes -s "${input.query}"`
    }
    if (action === 'export') {
      return 'memo notes -ex'
    }
  }

  // If we have a direct command parameter, use it
  if (input.command && typeof input.command === 'string') {
    let cmd = input.command
    if (input.args && typeof input.args === 'string') {
      cmd += ' ' + input.args
    }
    return cmd
  }

  // Otherwise, try to build from the first command pattern
  if (commands.length > 0) {
    let command = commands[0]

    // Replace common placeholders
    if (input.repo && typeof input.repo === 'string') {
      command = command.replace(/--repo\s+[^\s]+/, `--repo ${input.repo}`)
      command = command.replace(/owner\/repo/, input.repo)
    }

    if (input.query && typeof input.query === 'string') {
      command = command.replace(/-s\s+"[^"]+"/, `-s "${input.query}"`)
      command = command.replace(/-s\s+[^\s]+/, `-s "${input.query}"`)
    }

    if (input.limit && typeof input.limit === 'number') {
      command = command.replace(/--limit\s+\d+/, `--limit ${input.limit}`)
    }

    if (input.title && typeof input.title === 'string') {
      command = command.replace(/-a\s+"[^"]+"/, `-a "${input.title}"`)
    }

    return command
  }

  // Fallback: use skill name as base command
  return skill.name
}

/**
 * Convert a skill to a Strands tool
 */
export async function convertSkillToTool(
  skill: Skill,
  options: ConvertSkillOptions = {}
): Promise<Tool> {
  const useBash = options.useBash !== false
  const executor = options.executor || (useBash ? executeWithBash : undefined)

  if (!executor) {
    throw new Error('No executor provided. Set useBash=true or provide a custom executor.')
  }

  // Infer input schema from skill content
  const inputSchema = inferInputSchema(skill)

  // Create tool description
  const description = `${skill.description}${skill.metadata.homepage ? ` (${skill.metadata.homepage})` : ''}`

  // Create the tool
  return tool({
    name: skill.name.replace(/[^a-z0-9_]/gi, '_').toLowerCase(),
    description,
    inputSchema,
    callback: async (input: unknown) => {
      const inputObj = input as Record<string, unknown>
      const command = buildCommand(skill, inputObj)

      const result = await executor(command)

      if (result.error && !result.output) {
        throw new Error(`Command failed: ${result.error}`)
      }

      // Return JSON-serializable result (no undefined values)
      const response: Record<string, string> = {
        output: result.output,
        command,
      }
      if (result.error) {
        response.error = result.error
      }

      return response
    },
  })
}

/**
 * Convert multiple skills to Strands tools
 */
export async function convertSkillsToTools(
  skills: Skill[],
  options: ConvertSkillOptions = {}
): Promise<Tool[]> {
  return Promise.all(skills.map((skill) => convertSkillToTool(skill, options)))
}
