import { CodeEditor } from '@/app/editor/CodeEditor';
import styles from '@/app/home/home.module.css';
import { skillSample } from '@/app/home/skillSample';
import type { Skill } from '@/core/model/content';

export function SampleCode({ skill }: { skill: Skill }) {
  const code = skillSample(skill);
  return code === null ? null : (
      <div className={styles.sample}>
        <CodeEditor
          languageId={skill.languageId}
          initialCode={code}
          readOnly
        />
      </div>
    );
}
