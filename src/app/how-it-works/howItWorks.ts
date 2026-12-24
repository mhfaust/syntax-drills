import source from '../../../docs/how-it-works.md?raw';
import { headingId, parseMarkdown } from '@/app/reference/parseMarkdown';

/*
 * The page is docs/how-it-works.md itself, so the app and the repo can't disagree. What
 * follows the marker is for people working on the code, and is left out.
 */
const [forLearners = ''] = source.split('<!-- repo only');
const [, title = '', body = ''] = /^# (.+)\n([\s\S]*)$/.exec(forLearners) ?? [];

export const HOW_IT_WORKS = {
  title,
  body,
  sections: parseMarkdown(body).flatMap((block) =>
    block.kind === 'heading' && block.level === 2 ?
      [{ id: headingId(block.text), title: block.text }]
    : [],
  ),
};
