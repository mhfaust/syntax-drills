import type { ContentPack } from '@/core/model/content';
import { NODE, nodeTemplateSpecSchema } from '@/languages/node/nodeTemplate';
import { loadPack, type ContentFile } from '@/languages/shared/contentPack';

export function loadNodePack(files: ContentFile[]): ContentPack {
  return loadPack(files, { id: NODE, name: 'Node.js', template: nodeTemplateSpecSchema });
}
