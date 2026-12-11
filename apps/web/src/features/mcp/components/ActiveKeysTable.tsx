import { Trash2 } from 'lucide-react';
import { formatRelativeTime } from '@/lib/utils';
import type { ApiKeyDto } from '../types';

export interface ActiveKeysTableProps {
  keys: ApiKeyDto[];
  onRevoke: (key: ApiKeyDto) => void;
}

export function ActiveKeysTable({ keys, onRevoke }: ActiveKeysTableProps) {
  return (
    <div className="overflow-x-auto rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-frame)]">
            <th className="px-4 py-2.5 text-[11px] font-medium text-[var(--ink-muted)]">
              Name
            </th>
            <th className="px-4 py-2.5 text-[11px] font-medium text-[var(--ink-muted)]">
              Key
            </th>
            <th className="px-4 py-2.5 text-[11px] font-medium text-[var(--ink-muted)]">
              Scopes
            </th>
            <th className="px-4 py-2.5 text-[11px] font-medium text-[var(--ink-muted)]">
              Last used
            </th>
            <th className="w-12 px-4 py-2.5 text-right text-[11px] font-medium text-[var(--ink-muted)]">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--border-hairline)]">
          {keys.map((key) => (
            <tr
              key={key.id}
              className="transition-colors duration-100 hover:bg-[var(--bg-hover)]"
            >
              <td className="px-4 py-3 text-[13px] font-medium text-[var(--ink-primary)]">
                {key.name}
              </td>
              <td className="px-4 py-3">
                <code className="font-mono-tabular inline-block rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-2 py-0.5 text-[11.5px] text-[var(--ink-secondary)]">
                  {key.keyPrefix}…
                </code>
              </td>
              <td className="px-4 py-3">
                <div className="flex flex-wrap gap-1">
                  {key.scopes.map((scope) => (
                    <span
                      key={scope}
                      className="rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--ink-secondary)]"
                    >
                      {scope.replace(/^posts:/, '')}
                    </span>
                  ))}
                </div>
              </td>
              <td className="px-4 py-3 text-[12px] tabular-nums text-[var(--ink-muted)]">
                {formatRelativeTime(key.lastUsedAt)}
              </td>
              <td className="px-4 py-3 text-right">
                <button
                  type="button"
                  onClick={() => onRevoke(key)}
                  title={`Revoke ${key.name}`}
                  aria-label={`Revoke ${key.name}`}
                  className="pp-icon-btn danger"
                >
                  <Trash2 aria-hidden="true" strokeWidth={1.7} className="h-[15px] w-[15px]" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
