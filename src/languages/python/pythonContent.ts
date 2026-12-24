import { z } from 'zod';
import type { ContentPack } from '@/core/model/content';
import { loadPack, type ContentFile } from '@/languages/shared/contentPack';
import { GENERATOR_NAMES } from '@/languages/shared/generators';

export const PYTHON = 'python';

export const pythonTemplateSpecSchema = z
  .object({
    id: z.string(),
    skills: z.array(z.string()).min(1),
    /** Authored difficulty, 1 (easiest) to 3. */
    level: z.number().int().min(1).max(3).default(1),
    prompt: z.string(),
    /** Where the {{placeholders}} come from: a shared generator, or else a Python block. */
    data: z.enum(GENERATOR_NAMES).optional(),
    generate: z.string().default(''),
    setup: z.string().default(''),
    /** Wrap the key construct in <<...>> to make it a blank at the fill level. */
    solution: z.string(),
    check: z
      .object({
        /** Variables compared against the reference solution's. */
        vars: z.array(z.string()).default([]),
        /** Snippets run in both namespaces; the last line's value is compared. */
        calls: z.array(z.string()).default([]),
        stdout: z.boolean().default(false),
      })
      .default({ vars: [], calls: [], stdout: false }),
    /** Constructs the prompt explicitly asks for, e.g. 'call:enumerate', 'node:ListComp'. */
    require: z.array(z.string()).default([]),
    /** Idiom flags that are fine here, e.g. when the prompt asks for an explicit loop. */
    allow: z.array(z.string()).default([]),
  })
  .refine((t) => t.data === undefined || t.generate === '', {
    error: 'Use `data` or `generate`, not both',
  });

export type PythonTemplateSpec = z.infer<typeof pythonTemplateSpecSchema>;

export function loadPythonPack(files: ContentFile[]): ContentPack {
  return loadPack(files, { id: PYTHON, name: 'Python', template: pythonTemplateSpecSchema });
}
