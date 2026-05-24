/**
 * Tests for skill converter
 */

import { describe, it, expect } from 'vitest'
import { convertSkillToTool } from './converter.js'
import type { InvokableTool } from '@strands-agents/sdk'
import type { Skill } from './types.js'

const tweetClawSkill: Skill = {
  name: 'tweetclaw',
  description: 'X/Twitter automation through the @xquik/tweetclaw OpenClaw plugin',
  filePath: '/test/skills/tweetclaw/SKILL.md',
  baseDir: '/test/skills/tweetclaw',
  metadata: {
    name: 'tweetclaw',
    description: 'X/Twitter automation through the @xquik/tweetclaw OpenClaw plugin',
    homepage: 'https://github.com/Xquik-dev/tweetclaw',
  },
  content: `---
name: tweetclaw
description: X/Twitter automation through the @xquik/tweetclaw OpenClaw plugin
homepage: https://github.com/Xquik-dev/tweetclaw
---

# TweetClaw

\`\`\`bash
openclaw plugins install @xquik/tweetclaw
\`\`\`
`,
  source: 'test',
}

describe('convertSkillToTool', () => {
  it('should convert a skill to a tool', async () => {
    const skill: Skill = {
      name: 'test-skill',
      description: 'A test skill',
      filePath: '/test/skill/SKILL.md',
      baseDir: '/test/skill',
      metadata: {
        name: 'test-skill',
        description: 'A test skill',
      },
      content: `---
name: test-skill
description: A test skill
---

# Test Skill

\`\`\`bash
echo "Hello World"
\`\`\`
`,
      source: 'test',
    }

    const tool = await convertSkillToTool(skill, {
      useBash: true,
    })

    expect(tool).toBeDefined()
    expect(tool.name).toBe('test_skill')
    expect(tool.description).toContain('test skill')
  })

  it('should handle skills with no commands', async () => {
    const skill: Skill = {
      name: 'empty-skill',
      description: 'Empty skill',
      filePath: '/test/skill/SKILL.md',
      baseDir: '/test/skill',
      metadata: {
        name: 'empty-skill',
        description: 'Empty skill',
      },
      content: `---
name: empty-skill
description: Empty skill
---

# Empty Skill

No commands here.
`,
      source: 'test',
    }

    const tool = await convertSkillToTool(skill, {
      useBash: true,
    })

    expect(tool).toBeDefined()
    expect(tool.name).toBe('empty_skill')
  })

  it('should infer a TweetClaw action schema', async () => {
    const tool = await convertSkillToTool(tweetClawSkill, {
      executor: async (command) => ({ output: command, error: '' }),
    })

    const schema = tool.toolSpec.inputSchema
    const properties =
      schema && typeof schema === 'object' && 'properties' in schema
        ? (schema as { properties?: Record<string, unknown> }).properties || {}
        : {}

    expect(tool.name).toBe('tweetclaw')
    expect(Object.keys(properties)).toContain('action')
    expect(Object.keys(properties)).toContain('confirmed')
    expect(tool.description).toContain('X/Twitter automation')
  })

  it('should build a TweetClaw search recipe', async () => {
    const tool = (await convertSkillToTool(tweetClawSkill, {
      executor: async (command) => ({ output: command, error: '' }),
    })) as InvokableTool<Record<string, unknown>, Record<string, string>>

    const result = await tool.invoke({
      action: 'search_tweets',
      query: 'openclaw agents',
      limit: 5,
    })

    expect(result.command).toContain('@xquik/tweetclaw')
    expect(result.command).toContain('/api/v1/x/tweets/search')
    expect(result.command).toContain('openclaw agents')
    expect(result.command).toContain('"limit": 5')
  })

  it('should require confirmation for TweetClaw write recipes', async () => {
    const tool = (await convertSkillToTool(tweetClawSkill, {
      executor: async (command) => ({ output: command, error: '' }),
    })) as InvokableTool<Record<string, unknown>, Record<string, string>>

    await expect(
      tool.invoke({
        action: 'post_tweet',
        account: '@demo',
        text: 'Hello from TweetClaw',
      })
    ).rejects.toThrow('requires confirmed=true')
  })
})
