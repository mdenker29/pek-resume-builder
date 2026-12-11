// Small inline line icons (no icon library needed).
const PATHS = {
  check: 'M5 12.5l4.2 4.2L19 7',
  layout: 'M4 4h16v16H4zM4 9h16M9 9v11',
  user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0',
  split: 'M6 3v6a6 6 0 006 6h0a6 6 0 006-6V3M12 15v6',
  briefcase: 'M3 8h18v12H3zM8 8V5h8v3M3 13h18',
  download: 'M12 4v11M7 10l5 5 5-5M5 20h14',
  eye: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z',
  circle: 'M12 21a9 9 0 100-18 9 9 0 000 18z',
  alert: 'M12 8v5M12 16.5v.5M10.3 3.9L2.5 18a2 2 0 001.7 3h15.6a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z',
  file: 'M6 3h8l4 4v14H6zM14 3v4h4',
  edit: 'M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4',
};
export default function Icon({ name, size = 18 }) {
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={PATHS[name]} />
    </svg>
  );
}
