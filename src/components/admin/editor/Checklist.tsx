import { Circle, CircleCheck } from 'lucide-react';
import s from './checklist.module.css';

// "Ready to publish?" — a live, client-side reading of what publication will require. The server
// check on Publish stays authoritative; this only saves a round trip.

export function Checklist({ items }: { items: ReadonlyArray<{ label: string; done: boolean }> }) {
  const remaining = items.filter((i) => !i.done).length;
  return (
    <section className={s.box} aria-labelledby="checklist-title">
      <div className={s.head}>
        <h2 id="checklist-title" className={s.title}>Ready to publish?</h2>
        <span className={s.count} data-done={remaining === 0 ? 'true' : 'false'}>{remaining === 0 ? 'All set' : `${remaining} to go`}</span>
      </div>
      <ul className={s.list}>
        {items.map((i) => (
          <li key={i.label} className={s.item} data-done={i.done ? 'true' : 'false'}>
            {i.done ? <CircleCheck aria-hidden="true" strokeWidth={2} /> : <Circle aria-hidden="true" strokeWidth={2} />}
            <span>{i.label}<span className="a-sr-only">{i.done ? ' (done)' : ' (to do)'}</span></span>
          </li>
        ))}
      </ul>
    </section>
  );
}
