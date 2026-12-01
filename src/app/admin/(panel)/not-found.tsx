import Link from 'next/link';
import btn from '@/components/admin/ui/button.module.css';
import { cx } from '@/components/admin/ui/cx';
import s from './dashboard.module.css';

export default function AdminNotFound() {
  return (
    <div className={s.page}>
      <div className={s.headText}>
        <h1 className={s.title}>Page not found</h1>
        <p className={s.sub}>This admin page does not exist, or the item it showed has been deleted.</p>
      </div>
      <p>
        <Link href="/admin" className={cx(btn.button, btn.secondary)}>Back to the dashboard</Link>
      </p>
    </div>
  );
}
