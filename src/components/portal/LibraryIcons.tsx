type P = { className?: string };

/** The Library icon: shelves of blocks. Used in the faculty top bar and on the Library tab. */
export const LibraryIcon = ({ className = "" }: P) => (
  <svg aria-hidden viewBox="0 0 28 28" className={`inline-block shrink-0 fill-current ${className}`} style={{ width: 17, height: 17 }}>
    <rect x="1" y="2" width="16" height="5.5" rx="1" /><rect x="19" y="2" width="8" height="5.5" rx="1" />
    <rect x="5" y="9.5" width="9" height="5.5" rx="1" /><rect x="16" y="9.5" width="11" height="5.5" rx="1" /><rect x="1" y="9.5" width="2.5" height="5.5" rx="1" />
    <rect x="1" y="17" width="10" height="5.5" rx="1" /><rect x="13" y="17" width="14" height="5.5" rx="1" />
    <rect x="4" y="24" width="20" height="2.5" rx="1" />
  </svg>
);

/** Browse: a document with a magnifier. */
export const BrowseIcon = ({ className = "" }: P) => (
  <svg aria-hidden viewBox="0 0 26 28" className={`inline-block shrink-0 fill-current ${className}`} style={{ width: 25, height: 27 }}>
    <path d="M3 1h16l5 5v8.2a7 7 0 0 0-9.5 9.7L15 25H3a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2Zm2.5 6.5v2.2h8V7.5h-8Zm0 4.6v2.2h5v-2.2h-5Z" /><path d="M19.5 15a5 5 0 1 0 2.9 9.1l2.7 2.7 1.5-1.5-2.7-2.7A5 5 0 0 0 19.5 15Zm0 2a3 3 0 1 1 0 6 3 3 0 0 1 0-6Z" />
  </svg>
);

/** Setup Classes / Class Migrator: two arrows going around. */
export const MigrateIcon = ({ className = "", size = 26 }: P & { size?: number }) => (
  <svg aria-hidden viewBox="0 0 28 24" className={`inline-block shrink-0 fill-none stroke-current ${className}`} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" style={{ width: size, height: size * 24 / 28 }}>
    <path d="M3 10V7a3 3 0 0 1 3-3h17" /><path d="m19 1 4 3-4 3" /><path d="M25 14v3a3 3 0 0 1-3 3H5" /><path d="m9 23-4-3 4-3" />
  </svg>
);
