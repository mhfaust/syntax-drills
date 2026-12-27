import howItWorks from '../../../docs/how-it-works.md?raw';
import privacy from '../../../docs/privacy.md?raw';
import { headingId, parseMarkdown } from '@/app/reference/parseMarkdown';

export type DocPage = {
  title: string;
  body: string;
  sections: { id: string; title: string }[];
};

/*
 * These pages are the files in docs/ themselves, so the app and the repo can't disagree. What
 * follows the marker is for people working on the code, and is left out.
 */
function docPage(source: string): DocPage {
  const [forLearners = ''] = source.split('<!-- repo only');
  const [, title = '', body = ''] = /^# (.+)\n([\s\S]*)$/.exec(forLearners) ?? [];
  return {
    title,
    body,
    sections: parseMarkdown(body).flatMap((block) =>
      block.kind === 'heading' && block.level === 2 ?
        [{ id: headingId(block.text), title: block.text }]
      : [],
    ),
  };
}

export const HOW_IT_WORKS = docPage(howItWorks);
export const PRIVACY = docPage(privacy);
