import type { ContentFile, LanguageValidator } from './validator';
import { parseMarkdown } from '@/app/reference/parseMarkdown';
import { buildSkillGraph } from '@/core/engine/skillGraph';

/* The checks every language's content goes through. */

export const SEEDS = 20;

export type Report = { errors: string[]; warnings: string[] };

const duplicates = (ids: string[]) => ids.filter((id, i) => ids.indexOf(id) !== i);

/**
 * Ids are unique, prerequisites exist and have no cycles, every skill has single-skill
 * templates and an overview, and idioms point at real skills.
 */
export function checkStructure(
  { content }: LanguageValidator,
  files: ContentFile[],
  { errors, warnings }: Report,
) {
  const graph = buildSkillGraph(content.skills);
  for (const id of duplicates(content.skills.map((s) => s.id))) {
    errors.push(`duplicate skill id ${id}`);
  }
  for (const id of duplicates(content.templates.map((t) => t.id))) {
    errors.push(`duplicate template id ${id}`);
  }

  for (const skill of content.skills) {
    for (const p of skill.prerequisites) {
      if (!graph.byId.has(p)) {
        errors.push(`${skill.id} requires unknown skill ${p}`);
      }
    }
    if (graph.ancestors(skill.id).has(skill.id)) {
      errors.push(`${skill.id} is part of a prerequisite cycle`);
    }
    const single = content.templates.filter(
      (t) => t.skillIds.length === 1 && t.skillIds[0] === skill.id,
    );
    if (single.length === 0) {
      errors.push(`${skill.id} has no single-skill templates`);
    } else if (single.length < 2) {
      warnings.push(`${skill.id} has only one single-skill template`);
    }
  }
  for (const template of content.templates) {
    for (const id of template.skillIds) {
      if (!graph.byId.has(id)) {
        errors.push(`${template.id} uses unknown skill ${id}`);
      }
    }
  }
  for (const skill of content.skills) {
    if (!skill.overview?.trim()) {
      errors.push(`${skill.id} has no overview (overviews/<id>.md)`);
    }
  }
  for (const file of files) {
    const name = /([^/\\]+)\.md$/.exec(file.path)?.[1];
    if (name !== undefined && !graph.byId.has(`${content.languageId}/${name}`)) {
      errors.push(`overview ${name}.md has no skill`);
    }
  }
  for (const idiom of content.idioms) {
    if (!graph.byId.has(idiom.skillId)) {
      errors.push(`idiom ${idiom.flag} points at unknown skill ${idiom.skillId}`);
    }
  }
}

/**
 * For each template over many seeds: generation is deterministic, nothing is left
 * unrendered, the reference solution passes its own checks without idiom flags, empty code
 * and untouched blanks fail, listed traps fail too, and single-skill templates have blanks for the fill level.
 */
export async function checkTemplates(
  { content, runtime, leftoverMarkup, isGenerated, traps, checkExercise }: LanguageValidator,
  { errors, warnings }: Report,
) {
  for (const template of content.templates) {
    const fail = (seed: number, message: string) =>
      errors.push(`${template.id} (seed ${seed}): ${message}`);
    const given = new Set<string>();
    let failures = 0;

    for (let seed = 1; seed <= SEEDS && failures < 3; seed++) {
      const before = errors.length;
      try {
        const compose = await runtime.instantiate(template, seed, 'compose');
        const again = await runtime.instantiate(template, seed, 'compose');
        if (JSON.stringify(compose) !== JSON.stringify(again)) {
          fail(seed, 'generation is not deterministic');
        }
        given.add(JSON.stringify([compose.prompt, compose.setup, compose.tables, compose.files]));

        for (const [label, text] of Object.entries({
          prompt: compose.prompt,
          setup: compose.setup,
          solution: compose.referenceCode,
        })) {
          if (leftoverMarkup.test(text)) {
            fail(seed, `${label} has unrendered markup: ${text}`);
          }
        }

        const own = await runtime.grade(compose, compose.referenceCode);
        if (own.outcome !== 'pass') {
          fail(seed, `reference fails its own checks: ${own.message ?? own.outcome}`);
        } else if (own.idiomFlags.length > 0) {
          fail(seed, `reference is flagged: ${own.idiomFlags.join(', ')}`);
        }

        for (const problem of (await checkExercise?.(compose)) ?? []) {
          fail(seed, problem);
        }

        const empty = await runtime.grade(compose, '');
        if (empty.outcome === 'pass') {
          fail(seed, 'empty code passes, so the checks test nothing');
        }

        for (const trap of traps?.(template, seed) ?? []) {
          const { outcome, message } = await runtime.grade(compose, trap);
          if (outcome === 'pass') {
            fail(seed, `trap passes: ${trap}`);
          } else if (outcome !== 'fail') {
            /* A trap that can't run would fail whatever the checks are, so it tests nothing. */
            fail(seed, `trap doesn't run: ${trap}\n${message ?? outcome}`);
          }
        }

        const fill = await runtime.instantiate(template, seed, 'fill');
        if (template.skillIds.length === 1 && fill.scaffold !== 'fill') {
          fail(seed, 'single-skill template has no marked blanks for the fill level');
        }
        if (
          fill.scaffold === 'fill' &&
          (await runtime.grade(fill, fill.starterCode)).outcome === 'pass'
        ) {
          fail(seed, 'fill starter passes without filling the blanks');
        }
      } catch (error) {
        fail(seed, `crashed: ${String(error).split('\n').slice(-3).join(' ')}`);
      }
      if (errors.length > before) {
        failures += 1;
      }
    }

    if (isGenerated(template) && given.size < 2) {
      warnings.push(`${template.id}: every seed generates the same exercise`);
    }
  }
}

/** Every code block in every overview works. Returns how many blocks were checked. */
export async function checkOverviews(
  { content, checkOverviewBlock, overviewFences }: LanguageValidator,
  { errors }: Report,
): Promise<number> {
  let examples = 0;
  for (const skill of content.skills) {
    const card = parseMarkdown(skill.overview ?? '');
    for (const block of card) {
      if (block.kind !== 'code') {
        continue;
      }
      const label = `${skill.id} overview, block "${block.code.split('\n')[0]}"`;
      try {
        const problems = await checkOverviewBlock(block.info, block.code, card);
        if (problems === null) {
          errors.push(`${skill.id} overview: code block must be ${overviewFences}`);
          continue;
        }
        errors.push(...problems.map((p) => `${label}: ${p}`));
      } catch (error) {
        errors.push(`${label}: ${String(error).split('\n').slice(-2).join(' ')}`);
      }
      examples += 1;
    }
  }
  return examples;
}
