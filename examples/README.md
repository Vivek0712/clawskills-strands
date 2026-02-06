# Examples

This directory contains example usage of `clawskills-strands`.

## Running Examples

```bash
# Run the example runner (captures output)
npm run example

# Or run individual examples
npx tsx examples/src/basic-usage.ts
npx tsx examples/src/with-custom-skills.ts
npx tsx examples/src/single-skill.ts
```

## Example Outputs

See `outputs/` directory for captured example run outputs showing:
- Skills loaded
- Tools created
- Tool schemas
- Conversion results

## Example: Basic Usage

```typescript
import { loadSkills, convertSkillsToTools } from 'clawskills-strands'
import { Agent, BedrockModel } from '@strands-agents/sdk'

const skills = await loadSkills({ useBundled: true })
const tools = await convertSkillsToTools(skills)

const agent = new Agent({
  model: new BedrockModel({ region: 'us-east-1' }),
  tools: tools
})
```

## Example Output

See `outputs/example-run.json` for a complete example run showing:
- 3 skills loaded (apple-notes, github, weather)
- 3 tools created with proper schemas
- Tool parameters inferred from skill content

