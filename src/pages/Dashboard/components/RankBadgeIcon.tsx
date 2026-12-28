import type { ImgHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export type RankTierId =
  | 'noob'
  | 'grinder'
  | 'gymrat'
  | 'iron'
  | 'veteran'
  | 'beast'
  | 'savage'
  | 'alpha'
  | 'legend'
  | 'goat'
  | 'olympia'
  | 'titan';

interface RankBadgeIconProps extends Omit<
  ImgHTMLAttributes<HTMLImageElement>,
  'src' | 'alt'
> {
  tierId: RankTierId;
}

export function RankBadgeIcon({
  tierId,
  className,
  ...props
}: RankBadgeIconProps) {
  return (
    <img
      src={`/images/ranks/${tierId}.png`}
      alt=""
      aria-hidden="true"
      draggable={false}
      decoding="async"
      className={cn('object-contain select-none', className)}
      {...props}
    />
  );
}
