import type { ReactNode } from 'react';
import { ShellFrame } from './ShellFrame';

/** "Nimal Perera" → "NP"; one word → its first two letters. */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  const letters = words.length === 1 ? words[0]!.slice(0, 2) : `${words[0]![0]}${words.at(-1)![0]}`;
  return letters.toUpperCase();
}

export function AdminShell({ user, initialCollapsed, signOutAction, children }: { user: { name: string; email: string }; initialCollapsed: boolean; signOutAction: () => Promise<void>; children: ReactNode }) {
  return (
    <ShellFrame user={{ name: user.name, email: user.email }} initials={initialsOf(user.name)} initialCollapsed={initialCollapsed} signOutAction={signOutAction}>
      {children}
    </ShellFrame>
  );
}
