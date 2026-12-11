import type { SocialAccountDto } from '@postpost/shared';
import type { SocialAccountRow } from '@/db/schemas/index';

export class SocialAccountMapper {
  static toDto(row: SocialAccountRow): SocialAccountDto {
    return {
      id: row.id,
      userId: row.userId,
      provider: row.provider,
      providerAccountId: row.providerAccountId,
      username: row.username,
      displayName: row.displayName,
      avatarUrl: row.avatarUrl,
      scopes: row.scopes,
      status: row.status,
      tokenExpiresAt: row.tokenExpiresAt ? row.tokenExpiresAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  static toDtoList(rows: SocialAccountRow[]): SocialAccountDto[] {
    return rows.map((row) => SocialAccountMapper.toDto(row));
  }
}
