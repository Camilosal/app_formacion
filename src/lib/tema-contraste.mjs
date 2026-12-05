function luminance(hex) {
  const value = hex.replace('#', '');
  const full = value.length === 3 ? value.split('').map((char) => char + char).join('') : value;
  const channels = [0, 2, 4].map((offset) => parseInt(full.slice(offset, offset + 2), 16) / 255);
  const linear = channels.map((channel) => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
}

export function readableForeground(hex) {
  return luminance(hex) > 0.42 ? '#17211b' : '#ffffff';
}

export function accessibleBrandTokens({ primary }) {
  return {
    '--brand-on-primary': readableForeground(primary),
    '--brand-soft': `color-mix(in srgb, ${primary} 10%, white)`,
    '--brand-border': `color-mix(in srgb, ${primary} 28%, white)`,
    '--focus-ring': '#0b6bcb',
  };
}
