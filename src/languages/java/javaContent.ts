import type { ContentPack } from '@/core/model/content';
import { JAVA, javaTemplateSpecSchema } from '@/languages/java/javaTemplate';
import { loadPack, type ContentFile } from '@/languages/shared/contentPack';

export function loadJavaPack(files: ContentFile[]): ContentPack {
  return loadPack(files, { id: JAVA, name: 'Java', template: javaTemplateSpecSchema });
}
