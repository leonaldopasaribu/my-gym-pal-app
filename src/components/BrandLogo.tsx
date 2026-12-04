import type { SVGProps } from 'react';

export const BRAND_MONOGRAM_PATH =
  'M13 22 H24 L36.5 49 L49 22 H74.5 A12.5 12.5 0 0 1 87 34.5 V45.5 A12.5 12.5 0 0 1 74.5 58 H60 V78 H49 V58 L60 47 H72.5 A3.5 3.5 0 0 0 76 43.5 V36.5 A3.5 3.5 0 0 0 72.5 33 H60 V41.5 L49 52.5 V47 L40 66 H33 L24 47 V78 H13 Z';

export function BrandLogo(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      {...props}
    >
      <path d={BRAND_MONOGRAM_PATH} fill="currentColor" />
    </svg>
  );
}
