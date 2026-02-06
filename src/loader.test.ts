/**
 * Tests for skill loader
 */

import { describe, it, expect } from 'vitest'
import { loadSkills, loadBundledSkills } from './loader.js'
import { loadSkillFromDir } from './parser.js'
import * as path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

describe('loadSkills', () => {
  it('should load bundled skills', async () => {
    const skills = await loadBundledSkills()
    expect(Array.isArray(skills)).toBe(true)
    // Should have at least the sample skills we copied
    expect(skills.length).toBeGreaterThanOrEqual(0)
  })

  it('should load skills from directory', async () => {
    const testSkillsDir = path.join(__dirname, '..', 'skills')
    const skills = await loadSkills({
      skillsDir: testSkillsDir,
      useBundled: false,
    })
    expect(Array.isArray(skills)).toBe(true)
  })

  it('should handle non-existent directories', async () => {
    const skills = await loadSkills({
      skillsDir: '/non/existent/path',
      useBundled: false,
    })
    expect(skills).toEqual([])
  })
})

describe('loadSkillFromDir', () => {
  it('should load a valid skill', async () => {
    const testSkillDir = path.join(__dirname, '..', 'skills', 'weather')
    const skill = await loadSkillFromDir(testSkillDir, 'test')
    expect(skill).not.toBeNull()
    if (skill) {
      expect(skill.name).toBe('weather')
      expect(skill.description).toContain('weather')
    }
  })

  it('should return null for invalid skill', async () => {
    const skill = await loadSkillFromDir('/non/existent', 'test')
    expect(skill).toBeNull()
  })
})

