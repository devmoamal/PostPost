import type { UserDto } from '@postpost/shared';
import type { UserRow } from '@/db/schemas/index';

export class AuthMapper {
  static toUserDto(row: UserRow): UserDto {
    return {
      id: row.id,
      email: row.email,
      name: row.name,
      role: row.role,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }
}
