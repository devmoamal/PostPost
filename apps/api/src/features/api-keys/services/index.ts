import { type ApiKeyDto, type CreateApiKeyResponseDto, ErrorCode } from '@postpost/shared';
import { ApiKeyMapper } from '@/features/api-keys/mappers/index';
import { apiKeysRepository } from '@/features/api-keys/repositories/index';
import type { CreateApiKeyInput } from '@/features/api-keys/schemas/index';
import { generateApiKey } from '@/lib/crypto';
import { AppError } from '@/lib/errors';

export const apiKeysService = {
  async listKeys(userId: string): Promise<ApiKeyDto[]> {
    const rows = await apiKeysRepository.listByUserId(userId);
    return ApiKeyMapper.toDtoList(rows);
  },

  async createKey(userId: string, input: CreateApiKeyInput): Promise<CreateApiKeyResponseDto> {
    const generated = generateApiKey();
    const row = await apiKeysRepository.createKey({
      userId,
      name: input.name,
      keyPrefix: generated.keyPrefix,
      keyHash: generated.keyHash,
      scopes: input.scopes,
    });

    return {
      apiKey: ApiKeyMapper.toDto(row),
      secret: generated.rawKey,
    };
  },

  async revokeKey(userId: string, keyId: string): Promise<void> {
    const deleted = await apiKeysRepository.softDeleteByIdForUser(keyId, userId);
    if (!deleted) {
      throw new AppError(ErrorCode.NOT_FOUND, 'API key not found');
    }
  },
};
