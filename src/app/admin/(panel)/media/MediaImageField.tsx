'use client';

import { useState } from 'react';
import { ImageField } from '@/components/admin/forms/fields';
import type { Errors } from '@/components/admin/forms/fields';
import type { ImagePreview } from '@/server/admin/preview';
import type { PickerItem } from './actions';
import { MediaPicker } from './MediaPicker';

/** ImageField with the Media Library picker; keeps the chosen image's preview until the next save. */
export function MediaImageField({ preview, mediaId, onPick, onRemove, ...rest }: {
  label: string; name: string; altName: string; alt: string; errors: Errors; hint?: string;
  preview: ImagePreview | null; mediaId: string | null;
  onAltChange: (v: string) => void; onPick: (item: PickerItem) => void; onRemove: () => void;
}) {
  const [picked, setPicked] = useState<{ id: string; src: string; caption: string } | null>(null);
  const shown = picked && picked.id === mediaId ? picked : preview;
  return (
    <ImageField
      {...rest}
      preview={shown}
      onRemove={() => { setPicked(null); onRemove(); }}
      picker={(
        <MediaPicker
          selectedId={mediaId}
          label={mediaId ? 'Change image' : 'Choose from Media Library'}
          onSelect={(item) => { setPicked({ id: item.id, src: item.src, caption: item.filename }); onPick(item); }}
        />
      )}
    />
  );
}
