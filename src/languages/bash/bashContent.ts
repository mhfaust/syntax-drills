import type { ContentPack } from '@/core/model/content';
import { BASH, bashTemplateSpecSchema } from '@/languages/bash/bashTemplate';
import { loadPack, type ContentFile } from '@/languages/shared/contentPack';

export function loadBashPack(files: ContentFile[]): ContentPack {
  return loadPack(files, { id: BASH, name: 'Bash', template: bashTemplateSpecSchema });
}
