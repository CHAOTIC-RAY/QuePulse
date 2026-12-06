import type { CSSProperties } from 'react';
import {
  hospitalLogoSrc,
  type HospitalConfig,
  type HospitalLogoSlot,
} from '../data/hospitals';

type LogoSize = 'xs' | 'sm' | 'md' | 'lg';

const SIZE_CLASS: Record<LogoSize, string> = {
  xs: 'hospital-logo-tile hospital-logo-tile--xs',
  sm: 'hospital-logo-tile hospital-logo-tile--sm',
  md: 'hospital-logo-tile hospital-logo-tile--md',
  lg: 'hospital-logo-tile hospital-logo-tile--lg',
};

interface HospitalLogoProps {
  hospital: HospitalConfig;
  slot?: HospitalLogoSlot;
  size?: LogoSize;
  className?: string;
  style?: CSSProperties;
}

/** Rounded square logo tile with object-fit: contain (never crops wordmarks). */
export function HospitalLogo({
  hospital,
  slot = 'mark',
  size = 'sm',
  className = '',
  style,
}: HospitalLogoProps) {
  const src = hospitalLogoSrc(hospital, slot);
  return (
    <span
      className={`${SIZE_CLASS[size]} ${className}`.trim()}
      style={
        {
          '--hospital-accent': hospital.accent,
          ...style,
        } as CSSProperties
      }
    >
      <img src={src} alt="" loading="lazy" decoding="async" />
    </span>
  );
}
