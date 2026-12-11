import type {
  PostDto,
  PostItemDto,
  PostSocialAccountDto,
} from '@postpost/shared';
import type { PostItemRow, PostRow, SocialAccountRow } from '@/db/schemas/index';

export interface PostWithRelations {
  post: PostRow;
  items: PostItemRow[];
  socialAccount: SocialAccountRow | null;
}

export class PostMapper {
  static toItemDto(row: PostItemRow): PostItemDto {
    return {
      id: row.id,
      postId: row.postId,
      position: row.position,
      content: row.content,
      externalPostId: row.externalPostId,
      publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  static toSocialAccountDto(row: SocialAccountRow | null): PostSocialAccountDto | null {
    if (!row) {
      return null;
    }
    return {
      id: row.id,
      provider: row.provider,
      username: row.username,
      displayName: row.displayName,
      avatarUrl: row.avatarUrl,
      status: row.status,
      isDisconnected: row.deletedAt !== null,
    };
  }

  static toDto(record: PostWithRelations): PostDto {
    const { post, items, socialAccount } = record;
    return {
      id: post.id,
      userId: post.userId,
      socialAccountId: post.socialAccountId,
      socialAccount: PostMapper.toSocialAccountDto(socialAccount),
      status: post.status,
      scheduledAt: post.scheduledAt ? post.scheduledAt.toISOString() : null,
      publishedAt: post.publishedAt ? post.publishedAt.toISOString() : null,
      retryCount: post.retryCount,
      nextAttemptAt: post.nextAttemptAt ? post.nextAttemptAt.toISOString() : null,
      lastError: post.lastError,
      items: items.map((item) => PostMapper.toItemDto(item)),
      createdAt: post.createdAt.toISOString(),
      updatedAt: post.updatedAt.toISOString(),
    };
  }

  static toDtoList(records: PostWithRelations[]): PostDto[] {
    return records.map((record) => PostMapper.toDto(record));
  }
}
