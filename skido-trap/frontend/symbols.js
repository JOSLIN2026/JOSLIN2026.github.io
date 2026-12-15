// Lucide. See assets/licenses.txt.
const icons = {
  house:
    '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" />  <path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />',
  'book-open':
    '<path d="M12 5v16" />  <path d="M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z" />',
  'notebook-pen':
    '<path d="M13.4 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7.4" />  <path d="M2 6h4" />  <path d="M2 10h4" />  <path d="M2 14h4" />  <path d="M2 18h4" />  <path d="M21.378 5.626a1 1 0 1 0-3.004-3.004l-5.01 5.012a2 2 0 0 0-.506.854l-.837 2.87a.5.5 0 0 0 .62.62l2.87-.837a2 2 0 0 0 .854-.506z" />',
  camera:
    '<path d="M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z" />  <circle cx="12" cy="13" r="3" />',
  'arrow-up-right': '<path d="M7 7h10v10" />  <path d="M7 17 17 7" />',
  languages:
    '<path d="m5 8 6 6" />  <path d="m4 14 6-6 2-3" />  <path d="M2 5h12" />  <path d="M7 2h1" />  <path d="m22 22-5-10-5 10" />  <path d="M14 18h6" />',
  'chevron-right': '<path d="m9 18 6-6-6-6" />',
  'arrow-left': '<path d="m12 19-7-7 7-7" />  <path d="M19 12H5" />',
  'arrow-right': '<path d="M5 12h14" />  <path d="m12 5 7 7-7 7" />',
  x: '<path d="M18 6 6 18" />  <path d="m6 6 12 12" />',
  droplets:
    '<path d="M7 16.3c2.2 0 4-1.83 4-4.05 0-1.16-.57-2.26-1.71-3.19S7.29 6.75 7 5.3c-.29 1.45-1.14 2.84-2.29 3.76S3 11.1 3 12.25c0 2.22 1.8 4.05 4 4.05" />  <path d="M12.56 6.6A11 11 0 0 0 14 3.02c.5 2.5 2 4.9 4 6.5s3 3.5 3 5.5a6.98 6.98 0 0 1-11.91 4.97" />',
  thermometer: '<path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0" />',
  wind: '<path d="M12.8 19.6A2 2 0 1 0 14 16H2" />  <path d="M17.5 8a2.5 2.5 0 1 1 2 4H2" />  <path d="M9.8 4.4A2 2 0 1 1 11 8H2" />',
  'cloud-rain':
    '<path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242" />  <path d="M16 14v6" />  <path d="M8 14v6" />  <path d="M12 16v6" />',
  waves:
    '<path d="M2 12q2.5 2 5 0t5 0 5 0 5 0" />  <path d="M2 19q2.5 2 5 0t5 0 5 0 5 0" />  <path d="M2 5q2.5 2 5 0t5 0 5 0 5 0" />',
  leaf: '<path d="M11 20a10 10 0 0 0 10-10 25.9 25.9 0 0 0-1.04-7.281 1 1 0 0 0-1.755-.325C15.833 5.5 13 5.5 9.8 6.1A7 7 0 0 0 11 20" />  <path d="M2 21a5 5 0 0 1 2.911-4.544C7.613 15.212 8.351 15.24 11 13" />',
  'file-up':
    '<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z" />  <path d="M14 2v5a1 1 0 0 0 1 1h5" />  <path d="M12 12v6" />  <path d="m15 15-3-3-3 3" />',
  sprout:
    '<path d="M14 9.536V7a4 4 0 0 1 4-4h1.5a.5.5 0 0 1 .5.5V5a4 4 0 0 1-4 4 4 4 0 0 0-4 4c0 2 1 3 1 5a5 5 0 0 1-1 3" />  <path d="M4 9a5 5 0 0 1 8 4 5 5 0 0 1-8-4" />  <path d="M5 21h14" />',
  search: '<path d="m21 21-4.34-4.34" />  <circle cx="11" cy="11" r="8" />',
  download:
    '<path d="M12 15V3" />  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />  <path d="m7 10 5 5 5-5" />',
};
export function icon(name) {
  return (
    '<svg width="22" height="22" class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    icons[name === 'log' ? 'notebook-pen' : name] +
    '</svg>'
  );
}
