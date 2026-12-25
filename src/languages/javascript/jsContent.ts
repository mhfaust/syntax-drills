import type { ContentPack } from '@/core/model/content';
import { JAVASCRIPT, jsTemplateSpecSchema } from '@/languages/javascript/jsTemplate';
import { loadPack, type ContentFile } from '@/languages/shared/contentPack';

export function loadJsPack(files: ContentFile[]): ContentPack {
  return loadPack(files, { id: JAVASCRIPT, name: 'JavaScript', template: jsTemplateSpecSchema });
}
