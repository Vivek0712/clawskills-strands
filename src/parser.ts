/**
 * Skill Parser
 * 
 * Parses SKILL.md files to extract frontmatter and content
 */

import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import type { Skill, SkillMetadata } from './types.js'

/**
 * Parse frontmatter from markdown content
 */
function parseFrontmatter(content: string): Record<string, string> {
  const frontmatter: Record<string, string> = {}
  const lines = content.split('\n')
  let i = 0

  // Skip opening ---
  if (lines[i]?.trim() === '---') {
    i++
  } else {
    return frontmatter // No frontmatter
  }

  // Parse until closing ---
  while (i < lines.length) {
    const line = lines[i]
    if (line?.trim() === '---') {
      i++
      break
    }

    const match = line.match(/^([\w-]+):\s*(.*)$/)
    if (match) {
      const key = match[1]
      let value = match[2].trim()

      // Handle multi-line values
      if (!value && i + 1 < lines.length) {
        const nextLine = lines[i + 1]
        if (nextLine && (nextLine.startsWith(' ') || nextLine.startsWith('\t'))) {
          const multiLineValue: string[] = []
          let j = i + 1
          while (j < lines.length && (lines[j]?.startsWith(' ') || lines[j]?.startsWith('\t'))) {
            multiLineValue.push(lines[j].trim())
            j++
          }
          value = multiLineValue.join(' ')
          i = j - 1
        }
      }

      // Remove quotes if present
      value = value.replace(/^["']|["']$/g, '')
      frontmatter[key] = value
    }
    i++
  }

  return frontmatter
}

/**
 * Parse metadata from frontmatter
 */
async function parseMetadata(frontmatter: Record<string, string>): Promise<SkillMetadata> {
  const metadata: SkillMetadata = {
    name: frontmatter.name || '',
    description: frontmatter.description || '',
  }

  if (frontmatter.homepage) {
    metadata.homepage = frontmatter.homepage
  }

  if (frontmatter.metadata) {
    try {
      // Try JSON5 first (more permissive)
      const JSON5 = await import('json5')
      const parsed = JSON5.parse(frontmatter.metadata)
      metadata.metadata = parsed
    } catch {
      try {
        // Fallback to standard JSON
        const parsed = JSON.parse(frontmatter.metadata)
        metadata.metadata = parsed
      } catch {
        // If both fail, skip metadata parsing
      }
    }
  }

  return metadata
}

/**
 * Load a single skill from a directory
 */
export async function loadSkillFromDir(skillDir: string, source: string): Promise<Skill | null> {
  const skillFilePath = path.join(skillDir, 'SKILL.md')

  try {
    const content = await fs.readFile(skillFilePath, 'utf-8')
    const frontmatter = parseFrontmatter(content)
    const metadata = await parseMetadata(frontmatter)

    if (!metadata.name) {
      return null // Invalid skill
    }

    return {
      name: metadata.name,
      description: metadata.description,
      filePath: skillFilePath,
      baseDir: skillDir,
      metadata,
      content,
      source,
    }
  } catch (error) {
    if ((error as { code?: string }).code === 'ENOENT') {
      return null // SKILL.md not found
    }
    throw error
  }
}

/**
 * Load all skills from a directory
 */
export async function loadSkillsFromDir(skillsDir: string, source: string): Promise<Skill[]> {
  const skills: Skill[] = []

  try {
    const entries = await fs.readdir(skillsDir, { withFileTypes: true })

    for (const entry of entries) {
      if (entry.isDirectory()) {
        const skill = await loadSkillFromDir(path.join(skillsDir, entry.name), source)
        if (skill) {
          skills.push(skill)
        }
      }
    }
  } catch (error) {
    if ((error as { code?: string }).code === 'ENOENT') {
      return [] // Directory doesn't exist
    }
    throw error
  }

  return skills
}

