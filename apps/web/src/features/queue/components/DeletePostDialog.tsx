import { Button, Dialog } from '@/components/ui';
import type { PostDto } from '../types';

export interface DeletePostDialogProps {
  post: PostDto | null;
  isDeleting: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function DeletePostDialog({
  post,
  isDeleting,
  onClose,
  onConfirm,
}: DeletePostDialogProps) {
  const hasRemoteTweets =
    post?.items.some((item) => item.externalPostId !== null) ?? false;
  const willDeleteRemote =
    hasRemoteTweets &&
    (post?.status === 'published' || post?.status === 'failed');
  const isFailedLocal = post?.status === 'failed' && !willDeleteRemote;

  const title = willDeleteRemote
    ? 'Delete post from X?'
    : isFailedLocal
      ? 'Delete failed post?'
      : 'Delete draft?';

  const description = willDeleteRemote
    ? 'This will remove the published tweet(s) from X and delete the record from PostPost.'
    : isFailedLocal
      ? 'This failed post will be permanently removed from your queue.'
      : 'This draft will be permanently removed from your queue.';

  return (
    <Dialog
      open={post !== null}
      onClose={onClose}
      title={title}
      description={description}
    >
      <div className="flex items-center justify-end gap-2 pt-2">
        <Button variant="ghost" onClick={onClose} autoFocus>
          Cancel
        </Button>
        <Button variant="danger" disabled={isDeleting} onClick={onConfirm}>
          {isDeleting ? 'Deleting...' : willDeleteRemote ? 'Delete from X' : 'Delete'}
        </Button>
      </div>
    </Dialog>
  );
}
