const symbols:Record<string,string>={
  play:'<path d="m8 5 12 7-12 7z" fill="currentColor" stroke="none"/>',
  worlds:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a16 16 0 0 1 0 18 16 16 0 0 1 0-18z"/>',
  team:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v2m2-15a3 3 0 0 1 0 6m1 3a5 5 0 0 1 3 5"/>',
  robot:'<rect x="3" y="5" width="18" height="14" rx="5"/><path d="M8 11h1v1H8zm7 0h1v1h-1z"/>',
  settings:'<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="8" cy="6" r="2" fill="var(--surface)"/><circle cx="15" cy="12" r="2" fill="var(--surface)"/><circle cx="10" cy="18" r="2" fill="var(--surface)"/>',
  map:'<path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2zm6-2v16m6-14v16"/>',
  journal:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 8h8M8 12h8m-8 4h5"/>',
  bag:'<rect x="5" y="7" width="14" height="15" rx="3"/><path d="M9 7V5a3 3 0 0 1 6 0v2M5 15h14"/>',
  pause:'<path d="M9 5v14m6-14v14" stroke-width="3.2"/>',
  sprint:'<path d="m4 17 6-5-6-5m8 10 6-5-6-5"/>',
  jump:'<path d="M12 19V5m-6 6 6-6 6 6"/>',
  hand:'<path d="M8 13V6a1.5 1.5 0 1 1 3 0v5m0-1 5 1a3 3 0 0 1 3 4l-1 3a3 3 0 0 1-3 2h-3a4 4 0 0 1-3-2l-4-5a1.6 1.6 0 0 1 2-2l2 2"/>',
  magnet:'<path d="M5 5v8a7 7 0 0 0 14 0V5h-4v8a3 3 0 0 1-6 0V5zm0 3h4m6 0h4"/>',
  pulse:'<path d="m13 2-8 12h6l-1 8 9-12h-6z"/>',
  battery:'<rect x="6" y="5" width="12" height="16" rx="2"/><path d="M10 3h4m-5 10h6m-3-3v6"/>',
  repair:'<path d="M9 4h6v5h5v6h-5v5H9v-5H4V9h5z"/>',
  kit:'<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9zm-8 4.5 8 4.5 8-4.5M12 12v9"/>',
  grid:'<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
  signal:'<path d="M4 8a12 12 0 0 1 16 0m-13 3a8 8 0 0 1 10 0m-7 4a3.5 3.5 0 0 1 4 0"/><circle cx="12" cy="19" r="1"/>',
  back:'<path d="M20 12H4m7-7-7 7 7 7"/>',
  brake:'<circle cx="12" cy="12" r="8"/><path d="M12 8v4m0 4h.01"/>',
  door:'<path d="M12 5H5v14h7m-1-7h10m-4-4 4 4-4 4"/>',
};
export function icon(name:string){
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(symbols[name]??symbols.kit)+'</svg>';
}
export function mountIcons(root:ParentNode){
  for(const mark of root.querySelectorAll<HTMLElement>('[data-symbol]:empty'))mark.innerHTML=icon(mark.dataset.symbol!);
}
