import { Archive, ArchiveArrowUp, ArrowDownUp, CirclePlus, Download, Eye, EyeOff, ImageUp, KeyRound, LogIn, LogOut, Replace, RotateCcw, ShieldExclamationPoint, SquarePen, Trash, UserRound } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ActivityAction, ContentType } from '@/generated/prisma/enums';

// Plain-language vocabulary for activity entries (dashboard and Activity Log).

export const ACTION_LABEL: Record<ActivityAction, string> = {
  LOGIN: 'Signed in',
  LOGIN_FAILED: 'Sign-in failed',
  LOGOUT: 'Signed out',
  CREATE: 'Created',
  UPDATE: 'Edited',
  PUBLISH: 'Published',
  UNPUBLISH: 'Unpublished',
  ARCHIVE: 'Archived',
  UNARCHIVE: 'Restored from archive',
  RESTORE_REVISION: 'Restored a revision',
  REORDER: 'Reordered',
  DELETE: 'Deleted',
  UPLOAD: 'Uploaded',
  REASSIGN: 'Reassigned',
  IMPORT: 'Imported',
  PROFILE_UPDATE: 'Updated profile',
  PASSWORD_CHANGE: 'Changed password',
};

export const ACTION_ICON: Record<ActivityAction, LucideIcon> = {
  LOGIN: LogIn,
  LOGIN_FAILED: ShieldExclamationPoint,
  LOGOUT: LogOut,
  CREATE: CirclePlus,
  UPDATE: SquarePen,
  PUBLISH: Eye,
  UNPUBLISH: EyeOff,
  ARCHIVE: Archive,
  UNARCHIVE: ArchiveArrowUp,
  RESTORE_REVISION: RotateCcw,
  REORDER: ArrowDownUp,
  DELETE: Trash,
  UPLOAD: ImageUp,
  REASSIGN: Replace,
  IMPORT: Download,
  PROFILE_UPDATE: UserRound,
  PASSWORD_CHANGE: KeyRound,
};

/** Tone of the icon chip: publishing is good news, failures and deletions need a second look. */
export const ACTION_TONE: Partial<Record<ActivityAction, 'success' | 'warning' | 'danger'>> = {
  PUBLISH: 'success',
  RESTORE_REVISION: 'success',
  UNPUBLISH: 'warning',
  ARCHIVE: 'warning',
  LOGIN_FAILED: 'danger',
  DELETE: 'danger',
};

export const ENTITY_LABEL: Record<ContentType, string> = {
  SERVICE: 'Service',
  SERVICE_CATEGORY: 'Service category',
  INDUSTRY: 'Industry',
  CONSULTANT: 'Consultant',
  ARTICLE: 'Article',
  ARTICLE_CATEGORY: 'Article category',
  FAQ: 'FAQ',
  MEDIA: 'Image',
  ACCOUNT: 'Account',
};
