import { Icon } from '@/components/ui/icon';
import { stepsFor, type StatusCtx } from '@/lib/order-status';

export function Steps({ ctx, compact }: { ctx: StatusCtx & { history?: { toStatus: string }[] | undefined }; compact?: boolean }) {
  const steps = stepsFor(ctx, compact);
  return (
    <ol className="steps" aria-label="Order progress">
      {steps.map((s) => (
        <li key={s.key} className={s.state === 'done' ? 'dn' : s.state === 'current' ? 'cu' : ''} aria-current={s.state === 'current' ? 'step' : undefined}>
          <i>
            <Icon name={s.icon} size="s" />
          </i>
          <span>{s.label}</span>
        </li>
      ))}
    </ol>
  );
}
