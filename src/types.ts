/**
 * Type definitions for skills and conversion
 */

/**
 * Parsed skill frontmatter metadata
 */
export interface SkillMetadata {
  name: string
  description: string
  homepage?: string
  metadata?: {
    openclaw?: {
      emoji?: string
      requires?: {
        bins?: string[]
        anyBins?: string[]
        env?: string[]
        config?: string[]
      }
      primaryEnv?: string
      os?: string[]
    }
  }
}

/**
 * A loaded skill with its content and metadata
 */
export interface Skill {
  /** Skill name (from frontmatter) */
  name: string
  /** Skill description (from frontmatter) */
  description: string
  /** Path to the SKILL.md file */
  filePath: string
  /** Directory containing the skill */
  baseDir: string
  /** Parsed frontmatter metadata */
  metadata: SkillMetadata
  /** Raw markdown content */
  content: string
  /** Source of the skill (e.g., 'bundled', 'external') */
  source: string
}

/**
 * Options for loading skills
 */
export interface LoadSkillsOptions {
  /** Primary directory to load skills from */
  skillsDir?: string
  /** Additional directories to load skills from */
  extraDirs?: string[]
  /** Whether to include bundled skills (default: true) */
  useBundled?: boolean
}

/**
 * Options for converting a skill to a tool
 */
export interface ConvertSkillOptions {
  /** Whether to use bash tool for execution (default: true) */
  useBash?: boolean
  /** Custom command executor function */
  executor?: (command: string) => Promise<{ output: string; error: string }>
}

