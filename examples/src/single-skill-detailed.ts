/**
 * Single Skill Example - Detailed Version
 * 
 * Shows step-by-step what happens when converting a skill to a tool
 */

import { Agent } from '@strands-agents/sdk'
import { BedrockModel } from '@strands-agents/sdk'
import { loadSkillByName, convertSkillToTool } from '../../src/index.js'

async function main() {
  console.log('='.repeat(60))
  console.log('Step 1: Loading skill by name')
  console.log('='.repeat(60))
  
  const skill = await loadSkillByName('weather', {
    useBundled: true,
  })

  if (!skill) {
    console.error('Weather skill not found')
    return
  }

  console.log(`✓ Skill loaded: ${skill.name}`)
  console.log(`  Description: ${skill.description}`)
  console.log(`  Source: ${skill.source}`)
  console.log(`  File: ${skill.filePath}`)
  if (skill.metadata.metadata?.openclaw?.emoji) {
    console.log(`  Emoji: ${skill.metadata.metadata.openclaw.emoji}`)
  }
  console.log()

  console.log('='.repeat(60))
  console.log('Step 2: Converting skill to Strands tool')
  console.log('='.repeat(60))
  
  const weatherTool = await convertSkillToTool(skill)

  console.log(`✓ Tool created: ${weatherTool.name}`)
  console.log(`  Description: ${weatherTool.description}`)
  
  // Show the tool schema
  const schema = weatherTool.toolSpec.inputSchema
  if (schema && typeof schema === 'object' && 'properties' in schema) {
    const props = (schema as { properties?: Record<string, unknown> }).properties || {}
    console.log(`  Parameters: ${Object.keys(props).join(', ')}`)
    for (const [key, value] of Object.entries(props)) {
      const desc = (value as { description?: string }).description || ''
      console.log(`    - ${key}: ${desc || 'no description'}`)
    }
  }
  console.log()

  console.log('='.repeat(60))
  console.log('Step 3: Creating agent with the tool')
  console.log('='.repeat(60))
  
  const agent = new Agent({
    model: new BedrockModel({ region: 'us-east-1' }),
    tools: [weatherTool],
  })

  console.log('✓ Agent created with weather tool')
  console.log(`  Available tools: ${agent.tools.length}`)
  console.log()

  console.log('='.repeat(60))
  console.log('Step 4: Invoking agent with a weather query')
  console.log('='.repeat(60))
  console.log('Query: "Get the weather for London"')
  console.log()

  const result = await agent.invoke('Get the weather for London')
  
  console.log('='.repeat(60))
  console.log('Result:')
  console.log('='.repeat(60))
  console.log(result.lastMessage.content.map((c: any) => c.text).join('\n'))
  console.log()
  
  console.log('='.repeat(60))
  console.log('Summary:')
  console.log('='.repeat(60))
  console.log('✓ Skill (markdown) → Tool (executable) conversion successful!')
  console.log('✓ Agent used the tool to fetch real weather data')
  console.log('✓ No manual command execution needed - tool handles it')
}

main().catch(console.error)
