/**
 * Tests for skill converter
 */

import { describe, it, expect } from 'vitest'
import { convertSkillToTool } from './converter.js'
import type { Skill } from './types.js'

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
})

