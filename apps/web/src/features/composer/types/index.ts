export type { PostDto, PostItemDto } from '@postpost/shared';

export interface ComposerThreadItem {
  localId: string;
  content: string;
  externalPostId: string | null;
}

export type MobilePane = 'write' | 'preview';
