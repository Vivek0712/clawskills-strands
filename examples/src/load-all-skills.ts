/**
 * Load All Skills Example
 * 
 * Demonstrates loading all bundled OpenClaw skills
 */

import { loadBundledSkills, convertSkillsToTools } from '../../src/index.js'

async function main() {
  console.log('='.repeat(60))
  console.log('Loading All Bundled Skills')
  console.log('='.repeat(60))
  console.log()

  // Load all bundled skills
  const skills = await loadBundledSkills()

  console.log(`✓ Loaded ${skills.length} skills`)
  console.log()

  // Group by source/type
  const skillsByCategory: Record<string, string[]> = {
    'Notes & Productivity': [],
    'Communication': [],
    'Development': [],
    'Media & Entertainment': [],
    'System & Utilities': [],
    'Other': [],
  }

  for (const skill of skills) {
    const name = skill.name.toLowerCase()
    if (name.includes('note') || name.includes('reminder') || name.includes('todo') || name.includes('task')) {
      skillsByCategory['Notes & Productivity'].push(skill.name)
    } else if (name.includes('discord') || name.includes('slack') || name.includes('message') || name.includes('chat')) {
      skillsByCategory['Communication'].push(skill.name)
    } else if (name.includes('github') || name.includes('git') || name.includes('code') || name.includes('coding')) {
      skillsByCategory['Development'].push(skill.name)
    } else if (name.includes('spotify') || name.includes('music') || name.includes('video') || name.includes('image')) {
      skillsByCategory['Media & Entertainment'].push(skill.name)
    } else if (name.includes('weather') || name.includes('system') || name.includes('health') || name.includes('check')) {
      skillsByCategory['System & Utilities'].push(skill.name)
    } else {
      skillsByCategory['Other'].push(skill.name)
    }
  }

  console.log('Skills by Category:')
  for (const [category, skillNames] of Object.entries(skillsByCategory)) {
    if (skillNames.length > 0) {
      console.log(`  ${category}: ${skillNames.length} skills`)
      console.log(`    ${skillNames.slice(0, 5).join(', ')}${skillNames.length > 5 ? '...' : ''}`)
    }
  }
  console.log()

  console.log('='.repeat(60))
  console.log('Converting All Skills to Tools')
  console.log('='.repeat(60))
  console.log()

  // Convert all to tools
  const tools = await convertSkillsToTools(skills)

  console.log(`✓ Converted ${tools.length} tools`)
  console.log()

  // Show some example tool schemas
  console.log('Example Tool Schemas:')
  for (const tool of tools.slice(0, 5)) {
    const schema = tool.toolSpec.inputSchema
    let paramCount = 0
    if (schema && typeof schema === 'object' && 'properties' in schema) {
      paramCount = Object.keys((schema as { properties?: Record<string, unknown> }).properties || {}).length
    }
    console.log(`  - ${tool.name}: ${paramCount} parameters`)
  }
  console.log()

  console.log('='.repeat(60))
  console.log('Summary')
  console.log('='.repeat(60))
  console.log(`✓ ${skills.length} skills loaded from bundled directory`)
  console.log(`✓ ${tools.length} tools created and ready for Strands Agents`)
  console.log(`✓ All OpenClaw skills are now available as Strands tools!`)
}

main().catch(console.error)
