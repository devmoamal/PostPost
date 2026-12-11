import { Check, Copy } from 'lucide-react';
import { useState } from 'react';
import { Skeleton } from '@/components/ui';

export interface McpConfigCardProps {
  isLoading: boolean;
  mcpPublicUrl: string;
  configSnippet: string;
  onCopyUrl: () => void;
  onCopyConfig: () => void;
}

export function McpConfigCard({
  isLoading,
  mcpPublicUrl,
  configSnippet,
  onCopyUrl,
  onCopyConfig,
}: McpConfigCardProps) {
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedConfig, setCopiedConfig] = useState(false);

  const handleCopyUrl = () => {
    onCopyUrl();
    setCopiedUrl(true);
    window.setTimeout(() => setCopiedUrl(false), 1500);
  };

  const handleCopyConfig = () => {
    onCopyConfig();
    setCopiedConfig(true);
    window.setTimeout(() => setCopiedConfig(false), 1500);
  };

  return (
    <div className="overflow-hidden rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
      <div className="flex items-center justify-between gap-3 border-b border-[var(--border-hairline)] px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="shrink-0 text-[12px] font-medium text-[var(--ink-muted)]">
            URL
          </span>
          {isLoading ? (
            <Skeleton className="h-4 w-56" />
          ) : (
            <code className="font-mono-tabular break-all text-[12px] text-[var(--ink-primary)]">
              {mcpPublicUrl}
            </code>
          )}
        </div>
        <button
          type="button"
          disabled={isLoading}
          onClick={handleCopyUrl}
          title="Copy endpoint URL"
          aria-label="Copy endpoint URL"
          className={copiedUrl ? 'pp-icon-btn success' : 'pp-icon-btn'}
        >
          {copiedUrl ? (
            <Check aria-hidden="true" strokeWidth={2} className="h-[15px] w-[15px]" />
          ) : (
            <Copy aria-hidden="true" strokeWidth={1.7} className="h-[15px] w-[15px]" />
          )}
        </button>
      </div>

      <div className="relative bg-[var(--bg-frame)] p-4">
        <button
          type="button"
          disabled={isLoading}
          onClick={handleCopyConfig}
          title="Copy MCP config"
          aria-label="Copy MCP config"
          className={
            copiedConfig
              ? 'pp-icon-btn success absolute right-3 top-3'
              : 'pp-icon-btn absolute right-3 top-3'
          }
        >
          {copiedConfig ? (
            <Check aria-hidden="true" strokeWidth={2} className="h-[15px] w-[15px]" />
          ) : (
            <Copy aria-hidden="true" strokeWidth={1.7} className="h-[15px] w-[15px]" />
          )}
        </button>
        <pre className="font-mono-tabular overflow-x-auto pr-8 text-[12px] leading-[1.65] text-[var(--ink-secondary)]">
          <code>{configSnippet}</code>
        </pre>
      </div>
    </div>
  );
}
