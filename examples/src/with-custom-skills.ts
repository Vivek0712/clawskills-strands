/**
 * Custom Skills Example
 * 
 * Demonstrates loading skills from custom directories
 */

import { Agent } from '@strands-agents/sdk'
import { BedrockModel } from '@strands-agents/sdk'
import { loadSkills, convertSkillsToTools } from '../../src/index.js'

async function main() {
  // Load skills from multiple sources
  const skills = await loadSkills({
    useBundled: true, // Include bundled skills
    skillsDir: './my-custom-skills', // Primary custom directory
    extraDirs: [
      './workspace-skills', // Additional directories
      process.env.OPENCLAW_SKILLS_DIR || '', // Optional: OpenClaw skills if installed
    ].filter(Boolean),
  })

  console.log(`Loaded ${skills.length} skills from multiple sources`)

  // Convert to tools
  const tools = await convertSkillsToTools(skills)

  // Use with agent
  const agent = new Agent({
    model: new BedrockModel({ region: 'us-east-1' }),
    tools,
  })

  console.log('Agent ready with custom skills!')
}

main().catch(console.error)

