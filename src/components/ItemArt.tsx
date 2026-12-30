import type { ReactNode } from 'react';
import { ITEMS, type ItemId } from '@shared/catalog';
import { ART_A } from './art/artA';
import { ART_B } from './art/artB';
import { ART_C } from './art/artC';
import { ART_D } from './art/artD';
import { STROKE } from './art/shared';

const ART: Record<string, ReactNode> = {
  ...ART_A,
  ...ART_B,
  ...ART_C,
  ...ART_D,
};

if (import.meta.env.DEV) {
  const missing = ITEMS.filter((item) => !ART[item.id]);
  if (missing.length > 0) {
    console.warn('Нет иллюстраций для:', missing.map((item) => item.id).join(', '));
  }
}

export interface ItemArtProps {
  id: ItemId | string;
  className?: string;
  title?: string;
}

export function ItemArt({ id, className, title }: ItemArtProps) {
  const content = ART[id] ?? ART.pumpkin;
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      <g {...STROKE}>{content}</g>
    </svg>
  );
}
