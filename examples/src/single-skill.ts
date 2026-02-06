/**
 * Single Skill Example
 * 
 * Demonstrates converting a single skill to a tool
 */

import { Agent } from '@strands-agents/sdk'
import { BedrockModel } from '@strands-agents/sdk'
import { loadSkillByName, convertSkillToTool } from '../../src/index.js'

async function main() {
  // Load a specific skill
  const skill = await loadSkillByName('weather', {
    useBundled: true,
  })

  if (!skill) {
    console.error('Weather skill not found')
    return
  }

  console.log(`Loaded skill: ${skill.name}`)
  console.log(`Description: ${skill.description}`)

  // Convert to tool
  const weatherTool = await convertSkillToTool(skill)

  console.log(`Created tool: ${weatherTool.name}`)

  // Use with agent
  const agent = new Agent({
    model: new BedrockModel({ region: 'us-east-1' }),
    tools: [weatherTool],
  })

  // Example: Get weather for a location
  console.log('\nExample: Getting weather for London...')
  const result = await agent.invoke('Get the weather for London')
  console.log('Result:', result.lastMessage)
}

main().catch(console.error)

