import type { ApiKeyDto } from '@postpost/shared';
import type { ApiKeyRow } from '@/db/schemas/index';

export class ApiKeyMapper {
  static toDto(row: ApiKeyRow): ApiKeyDto {
    return {
      id: row.id,
      userId: row.userId,
      name: row.name,
      keyPrefix: row.keyPrefix,
      scopes: row.scopes,
      lastUsedAt: row.lastUsedAt ? row.lastUsedAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  static toDtoList(rows: ApiKeyRow[]): ApiKeyDto[] {
    return rows.map((row) => ApiKeyMapper.toDto(row));
  }
}
