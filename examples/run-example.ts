/**
 * Run Example and Capture Output
 * 
 * This script runs an example and saves the output for documentation
 */

import { loadSkills, convertSkillsToTools } from '../src/index.js'
import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

async function runExample() {
  console.log('='.repeat(60))
  console.log('clawskills-strands Example Run')
  console.log('='.repeat(60))
  console.log()

  // Step 1: Load skills
  console.log('Step 1: Loading skills...')
  const skills = await loadSkills({
    useBundled: true,
  })
  console.log(`✓ Loaded ${skills.length} skills`)
  console.log(`  Skills: ${skills.map(s => s.name).join(', ')}`)
  console.log()

  // Step 2: Show skill details
  console.log('Step 2: Skill Details')
  for (const skill of skills.slice(0, 3)) {
    console.log(`  - ${skill.name}`)
    console.log(`    Description: ${skill.description}`)
    console.log(`    Source: ${skill.source}`)
    if (skill.metadata.metadata?.openclaw?.emoji) {
      console.log(`    Emoji: ${skill.metadata.metadata.openclaw.emoji}`)
    }
  }
  console.log()

  // Step 3: Convert to tools
  console.log('Step 3: Converting skills to Strands tools...')
  const tools = await convertSkillsToTools(skills)
  console.log(`✓ Converted ${tools.length} tools`)
  console.log()

  // Step 4: Show tool schemas
  console.log('Step 4: Tool Schemas')
  for (const tool of tools.slice(0, 3)) {
    console.log(`  - ${tool.name}`)
    console.log(`    Description: ${tool.description}`)
    const schema = tool.toolSpec.inputSchema
    if (schema && typeof schema === 'object' && 'properties' in schema) {
      const props = (schema as { properties?: Record<string, unknown> }).properties || {}
      const propNames = Object.keys(props)
      if (propNames.length > 0) {
        console.log(`    Parameters: ${propNames.join(', ')}`)
      }
    }
  }
  console.log()

  console.log('='.repeat(60))
  console.log('Example completed successfully!')
  console.log('='.repeat(60))

  // Save output to file
  const output = {
    timestamp: new Date().toISOString(),
    skillsLoaded: skills.length,
    toolsCreated: tools.length,
    skills: skills.map(s => ({
      name: s.name,
      description: s.description,
      source: s.source,
    })),
    tools: tools.map(t => ({
      name: t.name,
      description: t.description,
      hasSchema: !!t.toolSpec.inputSchema,
    })),
  }

  const outputDir = path.join(__dirname, 'outputs')
  await fs.mkdir(outputDir, { recursive: true })
  await fs.writeFile(
    path.join(outputDir, 'example-run.json'),
    JSON.stringify(output, null, 2)
  )

  console.log(`\nOutput saved to: ${path.join(outputDir, 'example-run.json')}`)
}

runExample().catch((error) => {
  console.error('Error running example:', error)
  process.exit(1)
})

