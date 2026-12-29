import type { ContentPack } from '@/core/model/content';
import { TYPESCRIPT, tsTemplateSpecSchema } from '@/languages/typescript/tsTemplate';
import { loadPack, type ContentFile } from '@/languages/shared/contentPack';

export function loadTsPack(files: ContentFile[]): ContentPack {
  return loadPack(files, { id: TYPESCRIPT, name: 'TypeScript', template: tsTemplateSpecSchema });
}
