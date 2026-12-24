import { describe, expect, it } from 'vitest';
import { parseMarkdown } from '@/app/reference/parseMarkdown';

describe('parseMarkdown', () => {
  it('splits headings, paragraphs, lists and code blocks', () => {
    const source = [
      'A short intro',
      'over two lines.',
      '',
      '## Forms',
      '',
      '```python form',
      'for x in xs:',
      '',
      '    body',
      '```',
      '',
      '- one',
      '  continued',
      '- two',
      '1. first',
    ].join('\n');

    expect(parseMarkdown(source)).toEqual([
      { kind: 'paragraph', text: 'A short intro over two lines.' },
      { kind: 'heading', level: 2, text: 'Forms' },
      { kind: 'code', info: 'python form', code: 'for x in xs:\n\n    body' },
      { kind: 'list', ordered: false, items: ['one continued', 'two'] },
      { kind: 'list', ordered: true, items: ['first'] },
    ]);
  });

  it('reads tables and quotes', () => {
    const source = ['Intro', '> **a** =', '> b', '', '| X | Y |', '| --- | --: |', '| 1 | 2s |'];

    expect(parseMarkdown(source.join('\n'))).toEqual([
      { kind: 'paragraph', text: 'Intro' },
      { kind: 'quote', text: '**a** = b' },
      { kind: 'table', header: ['X', 'Y'], align: ['left', 'right'], rows: [['1', '2s']] },
    ]);
  });
});
