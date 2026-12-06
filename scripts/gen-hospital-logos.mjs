/**
 * Official hospital logos now live in public/hospitals/ (see SOURCES.md).
 * This script intentionally does NOT overwrite those files.
 *
 * Run with --force-badges only if you need temporary letter badges for a
 * hospital that has no official mark yet (writes <id>-badge.svg only).
 */
import { writeFileSync, mkdirSync, existsSync } from 'fs';
import { join } from 'path';

function hospitalBadge(short, color, bg = '#ffffff') {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" fill="none">
  <rect width="96" height="96" rx="24" fill="${bg}"/>
  <rect x="4" y="4" width="88" height="88" rx="20" stroke="${color}" stroke-width="3" fill="${color}22"/>
  <text x="48" y="58" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="22" font-weight="800" fill="${color}">${short}</text>
</svg>`;
}

const dir = join(process.cwd(), 'public/hospitals');
mkdirSync(dir, { recursive: true });

const hospitals = [
  ['hmh', 'HMH', '#7EB8D4'],
  ['adk', 'ADK', '#E8959A'],
  ['vitalcare', 'VC', '#8FD4C8'],
  ['igmh', 'IGMH', '#8BBFBA'],
  ['vilimale', 'VMH', '#E8B896'],
  ['dharumavantha', 'DMH', '#8FCFB0'],
  ['urh', 'URH', '#8BB8E0'],
  ['fah', 'FAH', '#7ECFCF'],
  ['shah', 'ShAH', '#A8C9B0'],
  ['asmh', 'ASMH', '#7EBDB8'],
];

const forceBadges = process.argv.includes('--force-badges');

if (!forceBadges) {
  console.log(
    'Skipping badge generation. Official logos in public/hospitals/ are protected.\n' +
      'Pass --force-badges to write <id>-badge.svg sidecars only (never overwrites primary files).'
  );
  process.exit(0);
}

for (const [id, short, color] of hospitals) {
  const badgePath = join(dir, `${id}-badge.svg`);
  writeFileSync(badgePath, hospitalBadge(short, color));
  console.log('Wrote', badgePath);
  for (const ext of ['svg', 'png', 'jpg', 'jpeg', 'webp']) {
    const primary = join(dir, `${id}.${ext}`);
    if (existsSync(primary)) {
      console.log(`  (left official ${id}.${ext} untouched)`);
    }
  }
}
