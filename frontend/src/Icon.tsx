const paths = {
  pin: "M12 22s8-8 8-13a8 8 0 1 0-16 0c0 5 8 13 8 13ZM15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z",
  ticket: "M3 5h18v5a2 2 0 0 0 0 4v5H3v-5a2 2 0 0 0 0-4V5Z M15 5v2m0 4v2m0 4v2",
  home: "M3 10l9-7 9 7v10H15v-7H9v7H3Z",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6",
  post: "M5 12h14M12 5v14",
  messages: "M3 4h18v13H9l-6 4V4Zm5 5h8m-8 4h5",
  profile: "M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21a8 7 0 0 1 16 0",
  arrow: "M5 19 19 5M6 5h13v13",
};

export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  );
}
