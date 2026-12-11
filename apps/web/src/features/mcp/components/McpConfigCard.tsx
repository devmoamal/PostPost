import { Copy } from 'lucide-react';
import { Button, Skeleton } from '@/components/ui';

export interface McpConfigCardProps {
  isLoading?: boolean;
  mcpPublicUrl: string;
  configSnippet: string;
  onCopyUrl: () => void;
  onCopyConfig: () => void;
}

export function McpConfigCard({
  isLoading = false,
  mcpPublicUrl,
  configSnippet,
  onCopyUrl,
  onCopyConfig,
}: McpConfigCardProps) {
  if (isLoading) {
    return (
      <section className="flex flex-col gap-3 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <Skeleton className="h-5 w-64" />
        <Skeleton className="h-28 w-full" />
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-4 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="text-[13px] font-medium text-[var(--text-secondary)]">
            Endpoint:
          </span>
          <code className="font-mono-tabular break-all text-[12px] text-[var(--text-primary)]">
            {mcpPublicUrl}
          </code>
        </div>
        <Button variant="secondary" size="sm" onClick={onCopyUrl}>
          <Copy aria-hidden="true" strokeWidth={1.5} className="h-3.5 w-3.5" />
          Copy URL
        </Button>
      </div>

      <div className="border-t border-[var(--border-subtle)] pt-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="text-[13px] font-medium text-[var(--text-secondary)]">
            Client Config (Streamable HTTP)
          </span>
          <Button variant="ghost" size="sm" onClick={onCopyConfig}>
            <Copy aria-hidden="true" strokeWidth={1.5} className="h-3.5 w-3.5" />
            Copy
          </Button>
        </div>
        <pre className="font-mono-tabular overflow-x-auto rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 text-[12px] leading-[18px] text-[var(--text-primary)]">
          {configSnippet}
        </pre>
      </div>
    </section>
  );
}
