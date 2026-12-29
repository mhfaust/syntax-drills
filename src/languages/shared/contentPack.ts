import { parse } from 'yaml';
import { z } from 'zod';
import type { ContentPack, ExerciseTemplate, LanguageGuide, Skill } from '@/core/model/content';
import type { LanguageId } from '@/core/model/ids';

/*
 * Loads a language's content pack: one skills.yaml, any number of template YAML files, and one
 * Markdown overview per skill at overviews/<skill-id>.md. Two kinds of page are optional: a longer
 * one for a skill at deep-dives/<skill-id>.md, and one about the whole language at guide.md.
 * Ids in YAML are short ('enumerate'); here they get the language prefix ('python/enumerate').
 */

export type ContentFile = { path: string; text: string };

/** The part of a template every language has. */
type TemplateSpec = { id: string; skills: string[]; level: number };

export type PackLanguage = {
  id: LanguageId;
  name: string;
  template: z.ZodType<TemplateSpec>;
};

const skillsFileSchema = z.object({
  pack: z.string(),
  version: z.number().int(),
  skills: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      group: z.string(),
      summary: z.string(),
      requires: z.array(z.string()).default([]),
    }),
  ),
  idioms: z
    .array(z.object({ flag: z.string(), skill: z.string(), message: z.string() }))
    .default([]),
});

export function loadPack(files: ContentFile[], language: PackLanguage): ContentPack {
  const ns = (id: string) => `${language.id}/${id}`;
  const skillsFile = files.find((f) => f.path.endsWith('skills.yaml'));
  if (!skillsFile) {
    throw new Error(`${language.name} content needs a skills.yaml`);
  }
  const meta = skillsFileSchema.parse(parse(skillsFile.text));

  const overviews = pagesIn('overviews', files);
  const deepDives = pagesIn('deep-dives', files);
  const guide = files.find((f) => /(^|[/\\])guide\.md$/.test(f.path) && !isSkillPage(f));

  const skills: Skill[] = meta.skills.map((s) => ({
    id: ns(s.id),
    languageId: language.id,
    name: s.name,
    group: s.group,
    summary: s.summary,
    prerequisites: s.requires.map(ns),
    overview: overviews.get(s.id),
    deepDive: deepDives.get(s.id),
  }));

  const templates: ExerciseTemplate[] = files
    .filter((f) => f !== skillsFile && f.path.endsWith('.yaml'))
    .sort((a, b) => a.path.localeCompare(b.path))
    .flatMap((file) => {
      const raw: unknown = parse(file.text) ?? [];
      return z
        .array(language.template)
        .parse(raw)
        .map((spec) => ({
          id: ns(spec.id),
          languageId: language.id,
          skillIds: spec.skills.map(ns),
          difficulty: 850 + 125 * (spec.level - 1) + 75 * (spec.skills.length - 1),
          spec,
        }));
    });

  return {
    languageId: language.id,
    languageName: language.name,
    packId: meta.pack,
    version: meta.version,
    skills,
    templates,
    idioms: meta.idioms.map((i) => ({ flag: i.flag, skillId: ns(i.skill), message: i.message })),
    guide: guide && parseGuide(guide.text),
  };
}

const SKILL_PAGE = /(?:^|[/\\])(overviews|deep-dives)[/\\]([^/\\]+)\.md$/;

function isSkillPage(file: ContentFile): boolean {
  return SKILL_PAGE.test(file.path);
}

/** The Markdown files in one folder, by skill id. */
function pagesIn(folder: 'overviews' | 'deep-dives', files: ContentFile[]): Map<string, string> {
  return new Map(
    files.flatMap((f) => {
      const match = SKILL_PAGE.exec(f.path);
      return match?.[1] === folder ? [[match[2]!, f.text] as const] : [];
    }),
  );
}

/** A guide starts with its title: '# How Bash thinks'. */
function parseGuide(text: string): LanguageGuide {
  const match = /^# (.+)\r?\n/.exec(text);
  if (!match) {
    throw new Error('guide.md must start with a "# Title" line');
  }
  return { title: match[1]!.trim(), text: text.slice(match[0].length) };
}
