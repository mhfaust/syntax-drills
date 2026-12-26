import { parseMarkdown } from '@/app/reference/parseMarkdown';
import type { Skill } from '@/core/model/content';

const MAX_LINES = 5;

/** A few lines of code that show what a skill looks like: the start of its overview's first example. */
export function skillSample(skill: Skill): string | null {
  for (const block of parseMarkdown(skill.overview ?? '')) {
    /* 'python form' blocks are patterns with placeholders, not real code. */
    if (block.kind === 'code' && !block.info.endsWith(' form')) {
      return block.code
        .trim()
        .split(/\n\s*\n/)[0]!
        .split('\n')
        .slice(0, MAX_LINES)
        .join('\n');
    }
  }
  return null;
}
