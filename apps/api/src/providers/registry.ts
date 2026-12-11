import { ErrorCode, SocialPlatform } from '@postpost/shared';
import { AppError } from '@/lib/errors';
import type { SocialProvider } from '@/providers/types';
import { XProvider } from '@/providers/x/x.provider';

const defaultProviders = new Map<SocialPlatform, SocialProvider>([
  [SocialPlatform.X, new XProvider()],
]);

const overrideProviders = new Map<SocialPlatform, SocialProvider>();

export function getProvider(platform: SocialPlatform): SocialProvider {
  const override = overrideProviders.get(platform);
  if (override) {
    return override;
  }

  const provider = defaultProviders.get(platform);
  if (!provider) {
    throw new AppError(ErrorCode.VALIDATION_ERROR, `Unsupported social platform: ${platform}`);
  }
  return provider;
}

export function setProviderOverride(
  platform: SocialPlatform,
  provider: SocialProvider | null,
): void {
  if (provider === null) {
    overrideProviders.delete(platform);
    return;
  }
  overrideProviders.set(platform, provider);
}

export function clearProviderOverrides(): void {
  overrideProviders.clear();
}
