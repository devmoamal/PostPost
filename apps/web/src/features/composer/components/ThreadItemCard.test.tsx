import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ThreadItemCard } from './ThreadItemCard';

describe('ThreadItemCard', () => {
  it('renders locked Published badge and readonly textarea when externalPostId is set', () => {
    render(
      <ThreadItemCard
        item={{ localId: '1', content: 'Already posted', externalPostId: '12345' }}
        index={0}
        total={2}
        lockedCount={1}
        weightedLength={14}
        autoFocusTarget={false}
        onAutoFocused={vi.fn()}
        onChange={vi.fn()}
        onAddAfter={vi.fn()}
        onMoveUp={vi.fn()}
        onMoveDown={vi.fn()}
        onRemove={vi.fn()}
      />,
    );

    expect(screen.getByText('Published')).toBeInTheDocument();
    const textarea = screen.getByLabelText('Tweet 1 content');
    expect(textarea).toHaveAttribute('readonly');
    expect(textarea).toBeDisabled();
    expect(screen.getByText('14 / 280')).toBeInTheDocument();
  });

  it('shows thread controls when total > 1 and item is unlocked', () => {
    render(
      <ThreadItemCard
        item={{ localId: '2', content: 'Trailing draft', externalPostId: null }}
        index={1}
        total={2}
        lockedCount={1}
        weightedLength={14}
        autoFocusTarget={false}
        onAutoFocused={vi.fn()}
        onChange={vi.fn()}
        onAddAfter={vi.fn()}
        onMoveUp={vi.fn()}
        onMoveDown={vi.fn()}
        onRemove={vi.fn()}
      />,
    );

    expect(screen.getByLabelText('Move tweet 2 up')).toBeDisabled();
    expect(screen.getByLabelText('Move tweet 2 down')).toBeDisabled();
    expect(screen.getByLabelText('Remove tweet 2')).toBeEnabled();
  });
});
