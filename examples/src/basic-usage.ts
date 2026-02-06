/**
 * Basic Usage Example
 * 
 * Demonstrates loading skills and converting them to Strands tools
 */

import { Agent } from '@strands-agents/sdk'
import { BedrockModel } from '@strands-agents/sdk'
import { loadSkills, convertSkillsToTools } from '../../src/index.js'

async function main() {
  console.log('Loading skills...')
  
  // Load skills from bundled directory
  const skills = await loadSkills({
    useBundled: true,
  })

  console.log(`Loaded ${skills.length} skills:`, skills.map(s => s.name).join(', '))

  // Convert skills to Strands tools
  console.log('\nConverting skills to tools...')
  const tools = await convertSkillsToTools(skills)

  console.log(`Converted ${tools.length} tools:`, tools.map(t => t.name).join(', '))

  // Create agent with tools
  const model = new BedrockModel({
    region: 'us-east-1',
  })

  const agent = new Agent({
    model,
    tools,
  })

  console.log('\nAgent created with skills as tools!')
  console.log('You can now use the agent with skills like:')
  console.log('  - weather tool: Get weather for a location')
  console.log('  - github tool: Interact with GitHub')
  console.log('  - apple_notes tool: Manage Apple Notes')
}

main().catch(console.error)

