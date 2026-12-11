import { Button } from '@/components/ui';
import { formatRelativeTime } from '@/lib/utils';
import type { ApiKeyDto } from '../types';

export interface ActiveKeysTableProps {
  keys: ApiKeyDto[];
  onRevoke: (key: ApiKeyDto) => void;
}

export function ActiveKeysTable({ keys, onRevoke }: ActiveKeysTableProps) {
  return (
    <div className="overflow-x-auto rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="border-b border-[var(--border-subtle)] text-[13px] font-medium text-[var(--text-secondary)]">
            <th className="px-4 py-3">Name</th>
            <th className="px-4 py-3">Prefix</th>
            <th className="px-4 py-3">Scopes</th>
            <th className="px-4 py-3">Last Used</th>
            <th className="px-4 py-3 text-right">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--border-subtle)] text-[14px]">
          {keys.map((key) => (
            <tr key={key.id}>
              <td className="px-4 py-3 font-medium text-[var(--text-primary)]">
                {key.name}
              </td>
              <td className="font-mono-tabular px-4 py-3 text-[12px] text-[var(--text-secondary)]">
                {key.keyPrefix}
              </td>
              <td className="font-mono-tabular px-4 py-3 text-[12px] text-[var(--text-secondary)]">
                {key.scopes.join(', ')}
              </td>
              <td className="font-mono-tabular px-4 py-3 text-[12px] text-[var(--text-muted)]">
                {formatRelativeTime(key.lastUsedAt)}
              </td>
              <td className="px-4 py-3 text-right">
                <Button variant="ghost" size="sm" onClick={() => onRevoke(key)}>
                  Revoke
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
