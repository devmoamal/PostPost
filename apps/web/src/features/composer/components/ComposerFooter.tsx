import { Button, DateTimeInput } from '@/components/ui';
import {
  getHoursFromNowLocalInput,
  getTomorrowNineAmLocalInput,
} from '@/lib/utils';

export interface ComposerFooterProps {
  isScheduledEdit: boolean;
  isBusy: boolean;
  hasInvalidItems: boolean;
  hasSelectedActiveAccount: boolean;
  scheduledAtInput: string;
  onChangeScheduledAt: (value: string) => void;
  onSaveDraft: () => void;
  onSchedule: () => void;
  onUnschedule: () => void;
  onPublishNow: () => void;
}

export function ComposerFooter({
  isScheduledEdit,
  isBusy,
  hasInvalidItems,
  hasSelectedActiveAccount,
  scheduledAtInput,
  onChangeScheduledAt,
  onSaveDraft,
  onSchedule,
  onUnschedule,
  onPublishNow,
}: ComposerFooterProps) {
  const canSchedule =
    !isBusy &&
    !hasInvalidItems &&
    hasSelectedActiveAccount &&
    scheduledAtInput.length > 0;
  const canPublish = !isBusy && !hasInvalidItems && hasSelectedActiveAccount;

  return (
    <div className="flex flex-col gap-3 border-t border-[var(--border-subtle)] pt-4 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex flex-wrap items-center gap-2">
        {isScheduledEdit ? (
          <>
            <Button
              variant="secondary"
              disabled={!canSchedule}
              onClick={onSchedule}
            >
              Save Changes
            </Button>
            <Button
              variant="ghost"
              disabled={isBusy}
              onClick={onUnschedule}
            >
              Unschedule to Draft
            </Button>
          </>
        ) : (
          <Button
            variant="secondary"
            disabled={isBusy || hasInvalidItems}
            onClick={onSaveDraft}
          >
            Save Draft
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <DateTimeInput
            aria-label="Schedule date and time"
            disabled={isBusy || !hasSelectedActiveAccount}
            value={scheduledAtInput}
            onChange={(e) => onChangeScheduledAt(e.target.value)}
          />
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onChangeScheduledAt(getTomorrowNineAmLocalInput())}
          >
            Tomorrow 09:00
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onChangeScheduledAt(getHoursFromNowLocalInput(2))}
          >
            +2 hours
          </Button>
          {scheduledAtInput ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onChangeScheduledAt('')}
            >
              Clear
            </Button>
          ) : null}
        </div>

        {!isScheduledEdit && scheduledAtInput ? (
          <Button
            variant="secondary"
            disabled={!canSchedule}
            onClick={onSchedule}
          >
            Schedule
          </Button>
        ) : null}

        <Button
          variant="primary"
          disabled={!canPublish}
          onClick={onPublishNow}
        >
          <span>Publish Now</span>
          <kbd className="font-mono-tabular text-[11px] opacity-75">⌘⇧P</kbd>
        </Button>
      </div>
    </div>
  );
}
