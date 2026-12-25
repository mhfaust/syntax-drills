import { Fragment, type ReactNode } from 'react';
import { CodeEditor } from '@/app/editor/CodeEditor';
import { headingId, parseMarkdown } from '@/app/reference/parseMarkdown';
import styles from '@/app/reference/reference.module.css';
import type { LanguageId } from '@/core/model/ids';

type Props = {
  source: string;
  /** For highlighting code blocks. Leave out for text that belongs to no language. */
  languageId?: LanguageId;
  /** Replaces the overview-card styling. */
  className?: string;
};

/** Renders Markdown. Code blocks get the same highlighting as the drill editor. */
export function Markdown({ source, languageId = '', className = styles.markdown }: Props) {
  return (
    <div className={className}>
      {parseMarkdown(source).map((block, i) => {
        switch (block.kind) {
          case 'heading': {
            const Heading = `h${Math.max(block.level, 2)}` as 'h2';
            return (
              <Heading
                key={i}
                id={headingId(block.text)}
              >
                {inline(block.text)}
              </Heading>
            );
          }
          case 'paragraph':
            return <p key={i}>{inline(block.text)}</p>;
          case 'list': {
            const List = block.ordered ? 'ol' : 'ul';
            return (
              <List key={i}>
                {block.items.map((item, j) => (
                  <li key={j}>{inline(item)}</li>
                ))}
              </List>
            );
          }
          case 'quote':
            return <blockquote key={i}>{inline(block.text)}</blockquote>;
          case 'table':
            return (
              <div
                key={i}
                className={styles.tableScroll}
              >
                <table>
                  <thead>
                    <tr>
                      {block.header.map((cell, c) => (
                        <th
                          key={c}
                          style={{ textAlign: block.align[c] }}
                        >
                          {inline(cell)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.rows.map((row, r) => (
                      <tr key={r}>
                        {row.map((cell, c) => (
                          <td
                            key={c}
                            style={{ textAlign: block.align[c] }}
                          >
                            {inline(cell)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          case 'code':
            return (
              <div
                key={i}
                className={styles.code}
              >
                <CodeEditor
                  languageId={languageId}
                  initialCode={block.code}
                  readOnly
                />
              </div>
            );
        }
      })}
    </div>
  );
}

/** `code` and **bold**; everything else is plain text. */
function inline(text: string): ReactNode {
  return text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('`') && part.endsWith('`') && part.length > 1 ?
      <code key={i}>{part.slice(1, -1)}</code>
    : part.startsWith('**') && part.endsWith('**') && part.length > 4 ?
      <strong key={i}>{part.slice(2, -2)}</strong>
    : <Fragment key={i}>{part}</Fragment>,
  );
}
