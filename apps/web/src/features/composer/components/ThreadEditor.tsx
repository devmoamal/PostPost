import { Plus } from 'lucide-react';
import type { WeightedTweetLengthResult } from '@postpost/shared';
import { Button } from '@/components/ui';
import type { ComposerThreadItem } from '../types';
import { ThreadItemCard } from './ThreadItemCard';

export interface ThreadEditorProps {
  items: ComposerThreadItem[];
  metrics: WeightedTweetLengthResult[];
  lockedCount: number;
  focusTargetId: string | null;
  onClearFocusTarget: () => void;
  onUpdateItem: (localId: string, content: string) => void;
  onAddAfter: (index?: number) => void;
  onMoveItem: (index: number, direction: -1 | 1) => void;
  onRemoveItem: (index: number) => void;
}

export function ThreadEditor({
  items,
  metrics,
  lockedCount,
  focusTargetId,
  onClearFocusTarget,
  onUpdateItem,
  onAddAfter,
  onMoveItem,
  onRemoveItem,
}: ThreadEditorProps) {
  return (
    <div className="flex flex-col">
      {items.map((item, index) => (
        <ThreadItemCard
          key={item.localId}
          item={item}
          index={index}
          total={items.length}
          lockedCount={lockedCount}
          weightedLength={metrics[index]?.weightedLength ?? 0}
          autoFocusTarget={focusTargetId === item.localId}
          onAutoFocused={onClearFocusTarget}
          onChange={(content) => onUpdateItem(item.localId, content)}
          onAddAfter={() => onAddAfter(index)}
          onMoveUp={() => onMoveItem(index, -1)}
          onMoveDown={() => onMoveItem(index, 1)}
          onRemove={() => onRemoveItem(index)}
        />
      ))}

      {items.length < 25 ? (
        <div className="pt-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => onAddAfter(items.length - 1)}
          >
            <Plus aria-hidden="true" strokeWidth={1.5} className="h-4 w-4" />
            <span>Add to thread</span>
            <kbd className="font-mono-tabular ml-1 text-[11px] text-[var(--text-muted)]">
              ⌘↵
            </kbd>
          </Button>
        </div>
      ) : null}
    </div>
  );
}
