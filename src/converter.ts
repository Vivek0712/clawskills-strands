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

/**
 * Infer tool input schema from skill content
 */
function inferInputSchema(skill: Skill): z.ZodTypeAny {
  const commands = extractCommandPatterns(skill.content)
  const schema: Record<string, z.ZodTypeAny> = {}

  // Skill-specific schema inference based on name and content
  const skillName = skill.name.toLowerCase()
  const content = skill.content.toLowerCase()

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
    schema.format = z
      .enum(['compact', 'full', 'png'])
      .optional()
      .describe('Output format')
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
      if (
        (command.includes('-s ') || command.includes('--search')) &&
        !schema.query
      ) {
        schema.query = z.string().optional().describe('Search query')
      }
      if (command.includes('-a ') && !schema.title) {
        schema.title = z.string().optional().describe('Title or name')
      }
    }

    // Default: generic command parameter
    if (Object.keys(schema).length === 0) {
      schema.command = z
        .string()
        .describe('Command to execute (based on skill documentation)')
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

