import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { RankBadgeIcon, type RankTierId } from './RankBadgeIcon';

const ALL_TIERS: RankTierId[] = [
  'noob',
  'grinder',
  'gymrat',
  'iron',
  'veteran',
  'beast',
  'savage',
  'alpha',
  'legend',
  'goat',
  'olympia',
  'titan',
];

describe('RankBadgeIcon', () => {
  it.each(ALL_TIERS)(
    'should render local 3D rank image for tier %s when mounted',
    (tierId) => {
      const { container } = render(
        <RankBadgeIcon tierId={tierId} className="h-9 w-9" />
      );

      const img = container.querySelector('img');
      expect(img).toBeInTheDocument();
      expect(img).toHaveAttribute('src', `/images/ranks/${tierId}.png`);
      expect(img).toHaveAttribute('aria-hidden', 'true');
    }
  );
});
