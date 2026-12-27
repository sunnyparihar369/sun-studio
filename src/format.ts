/**
 * Format numbers using the Indian numbering system (Lakhs / Crores commas).
 * Example: 1250000 -> "12,50,000"
 */
export function formatINR(value: number, opts?: { prefix?: string; suffix?: string; decimals?: number }): string {
  const prefix = opts?.prefix ?? '₹';
  const suffix = opts?.suffix ?? '';
  const decimals = opts?.decimals ?? 0;
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);

  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(abs);

  return `${sign}${prefix}${formatted}${suffix}`;
}

/**
 * Compact Indian unit formatting (e.g., ₹2.5 Cr, ₹4.8 L, ₹15 K).
 */
export function formatINRCompact(value: number, prefix = '₹'): string {
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  if (abs >= 1_00_00_000) {
    return `${sign}${prefix}${(abs / 1_00_00_000).toFixed(2).replace(/\.00$/, '')} Cr`;
  }
  if (abs >= 1_00_000) {
    return `${sign}${prefix}${(abs / 1_00_000).toFixed(2).replace(/\.00$/, '')} L`;
  }
  if (abs >= 1_000) {
    return `${sign}${prefix}${(abs / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  }
  return `${sign}${prefix}${Math.round(abs)}`;
}

export function toneColor(tone: 'profit' | 'loss' | 'gold' | 'accent' = 'gold'): string {
  switch (tone) {
    case 'profit':
      return '#10B981';
    case 'loss':
      return '#F43F5E';
    case 'accent':
      return '#38BDF8';
    case 'gold':
    default:
      return '#F59E0B';
  }
}

export function toneSoft(tone: 'profit' | 'loss' | 'gold' | 'accent' = 'gold'): string {
  switch (tone) {
    case 'profit':
      return 'rgba(16, 185, 129, 0.16)';
    case 'loss':
      return 'rgba(244, 63, 94, 0.16)';
    case 'accent':
      return 'rgba(56, 189, 248, 0.16)';
    case 'gold':
    default:
      return 'rgba(245, 158, 11, 0.16)';
  }
}
