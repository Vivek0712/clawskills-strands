/**
 * Skill Loader
 * 
 * Loads skills from various sources (bundled, external directories)
 */

import * as path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Skill, LoadSkillsOptions } from './types.js'
import { loadSkillsFromDir } from './parser.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

/**
 * Get the path to bundled skills directory
 */
function getBundledSkillsDir(): string {
  // Bundled skills will be in the package root
  return path.join(__dirname, '..', 'skills')
}

/**
 * Load bundled skills (included with the package)
 */
export async function loadBundledSkills(): Promise<Skill[]> {
  const bundledDir = getBundledSkillsDir()
  return loadSkillsFromDir(bundledDir, 'bundled')
}

/**
 * Load skills from options
 */
export async function loadSkills(options: LoadSkillsOptions = {}): Promise<Skill[]> {
  const skillMap = new Map<string, Skill>()

  // Load bundled skills if enabled (default: true)
  if (options.useBundled !== false) {
    const bundled = await loadBundledSkills()
    for (const skill of bundled) {
      skillMap.set(skill.name, skill)
    }
  }

  // Load from primary directory
  if (options.skillsDir) {
    const primary = await loadSkillsFromDir(options.skillsDir, 'external')
    for (const skill of primary) {
      // External skills override bundled ones
      skillMap.set(skill.name, skill)
    }
  }

  // Load from extra directories
  if (options.extraDirs) {
    for (const dir of options.extraDirs) {
      const extra = await loadSkillsFromDir(dir, 'external')
      for (const skill of extra) {
        // Later directories override earlier ones
        skillMap.set(skill.name, skill)
      }
    }
  }

  return Array.from(skillMap.values())
}

/**
 * Load a single skill by name
 */
export async function loadSkillByName(
  name: string,
  options: LoadSkillsOptions = {}
): Promise<Skill | null> {
  const skills = await loadSkills(options)
  return skills.find((s) => s.name === name) || null
}

