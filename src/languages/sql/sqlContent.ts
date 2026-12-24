import type { ContentPack } from '@/core/model/content';
import { loadPack, type ContentFile } from '@/languages/shared/contentPack';
import { SQL, sqlTemplateSpecSchema } from '@/languages/sql/sqlTemplate';

export function loadSqlPack(files: ContentFile[]): ContentPack {
  return loadPack(files, { id: SQL, name: 'SQL', template: sqlTemplateSpecSchema });
}
