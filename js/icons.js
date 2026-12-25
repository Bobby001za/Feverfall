const P = {
  shield: '<path d="M12 2 21 5v6c0 6-4 9-9 11-5-2-9-5-9-11V5z"/>', sword: '<path d="M20 2 9 13l2 2L22 4V2zM7 12l5 5-2 2-2-1-4 4-2-2 4-4-1-2z"/>', bolt: '<path d="M14 1 4 14h6l-2 9L20 9h-7z"/>', moon: '<path d="M16 2a10 10 0 1 0 6 14A9 9 0 0 1 16 2z"/>',
  farm: '<path d="M12 2 2 9v13h7v-7h6v7h7V9z"/>', camp: '<path d="M12 3 1 22h8l3-7 3 7h8zM12 3V0l6 2-6 2z"/>', well: '<path d="M12 1s8 9 8 14a8 8 0 0 1-16 0C4 10 12 1 12 1z"/>', keep: '<path d="M3 22V8l3-5 3 5v3h6V8l3-5 3 5v14h-6v-6h-6v6z"/>',
  crown: '<path d="M2 6l5 5 5-8 5 8 5-5-2 14H4z"/>', hex: '<path d="M4 1h3v22H4zM8 3h13l-4 4.500 4 4.500H8z"/>', door: '<path d="M4 23V11a8 8 0 0 1 16 0v12h-4V11a4 4 0 0 0-8 0v12z"/>',
  flame: '<path d="M13 1c1 5 7 7 7 14a8 8 0 0 1-16 0c0-4 3-5 3-9 2 1 3 3 3 5 2-2 3-6 3-10z"/>', card: '<path d="M6 2h12a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm6 5-4 5 4 5 4-5z"/>', star: '<path d="m12 1 3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1z"/>',
  storm: '<path d="M7 13a5 5 0 0 1-1-9.900A7 7 0 0 1 19 5a4 4 0 0 1 0 8h-3l1-3h-5l-3 3zM13 11h4l-2 4h3l-7 8 2-6H9z"/>',
  menu: '<path d="M3 5h18v3H3zm0 6h18v3H3zm0 6h18v3H3z"/>', help: '<path d="M12 2a6 6 0 0 0-6 6h4c0-3 4-3 4 0 0 2-4 2-4 7h4c0-3 4-3 4-7a6 6 0 0 0-6-6zM10 18h4v4h-4z"/>', close: '<path d="M4 6 6 4l6 6 6-6 2 2-6 6 6 6-2 2-6-6-6 6-2-2 6-6z"/>', fast: '<path d="M2 4v16l10-8zm10 0v16l10-8z"/>', eye: '<path d="M12 5C5 5 1 12 1 12s4 7 11 7 11-7 11-7-4-7-11-7zm0 11a4 4 0 1 1 0-8 4 4 0 0 1 0 8z"/>',
};
export const icon = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${P[n] || ''}</svg>`;
