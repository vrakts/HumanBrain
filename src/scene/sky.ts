// Time-of-day colours and the sun/moon path. Pure functions of the hour.

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

export function mix(a: string, b: string, t: number): string {
  return '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.substr(i, 2), 16) * (1 - t) + parseInt(b.substr(i, 2), 16) * t).toString(16).padStart(2, '0')).join('');
}

/** 1 at full day, 0 at night. */
export function daylight(hour: number): number {
  return clamp(Math.min((hour - 5.5) / 2, (20.5 - hour) / 2));
}

export function skyColor(hour: number): string {
  const day = daylight(hour);
  const dusk = clamp(1 - Math.abs(hour - 19.3) / 1.3) + clamp(1 - Math.abs(hour - 6.5) / 1.2);
  return mix(mix('#18204a', '#8fd0ee', day), '#f7946b', clamp(dusk) * 0.6);
}

export function orb(hour: number): { cx: number; cy: number; sun: boolean } {
  const sun = hour >= 6 && hour < 20;
  const k = sun ? (hour - 6) / 14 : ((hour + 4) % 24) / 10;
  return { cx: 20 + 360 * k, cy: 30 - 12 * Math.sin(Math.PI * clamp(k)), sun };
}
