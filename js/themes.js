// Visual themes. A room in exhibits.json picks one of these with "theme": "<name>".
// Colors are plain hex strings, so they are easy to tweak.
const THEMES = {
  outside: {
    bg: '#1f3a22',
    accent: '#a3202b',
    floor: { type: 'grass', base: '#5d9c48', alt: '#518f3e', speck: '#7cbd5a', line: '#457c36' },
    path:  { type: 'cobble', base: '#b8ad98', alt: '#a69b86', speck: '#cfc5b0', line: '#7d7464' },
    wall:  { top: '#2f5e2c', face: '#2f5e2c', trim: '#244a22', detail: 'hedge' },
  },
  lobby: {
    bg: '#140d09',
    accent: '#a3202b',
    floor: { type: 'marble', base: '#ece4d3', alt: '#dcd0b8', speck: '#bfae8c', line: '#cbbd9f' },
    wall:  { top: '#2c1e16', face: '#7a5236', trim: '#c99a4a', detail: 'panel', plaster: '#e2d3b1' },
    path:  { fill: '#a3202b', edge: '#c99a4a', node: '#f0c75a', trunk: 14, branch: 10 },
  },
  journey: {
    // aged paper, black ink, clouds
    bg: '#0e0d0c',
    accent: '#b3261e',
    floor: { type: 'paper', base: '#eadfbf', alt: '#ddcda4', speck: '#c2ae83', line: '#d3c29a' },
    wall:  { top: '#1b1a18', face: '#33302b', trim: '#b3261e', detail: 'ink' },
    path:  { fill: '#1e1d1b', edge: '#8c826e', node: '#b3261e', trunk: 6, branch: 4 },
    pedestal: { top: '#55504a', body: '#2f2b27', trim: '#b3261e' },
    frame: '#1e1d1b',
  },
  mulan: {
    // warm red and gold, military banners
    bg: '#1c0705',
    accent: '#c0392b',
    floor: { type: 'planks', base: '#7d2a1c', alt: '#712417', speck: '#5d1c10', line: '#4a140c' },
    wall:  { top: '#2e0b07', face: '#8e1f16', trim: '#e3b341', detail: 'lacquer' },
    path:  { fill: '#e3b341', edge: '#8a5f12', node: '#fff1b8', trunk: 6, branch: 4 },
    pedestal: { top: '#4a160e', body: '#2a0c08', trim: '#e3b341' },
    frame: '#e3b341',
  },
  qin: {
    // stone, bronze, dark imperial black
    bg: '#050505',
    accent: '#a8793a',
    floor: { type: 'stone', base: '#5e5c58', alt: '#4f4d4a', speck: '#6c6a65', line: '#2e2d2b' },
    wall:  { top: '#0b0b0c', face: '#1b1b1e', trim: '#a8793a', detail: 'brick' },
    path:  { fill: '#b4843f', edge: '#4a3418', node: '#e8c27a', trunk: 6, branch: 4 },
    pedestal: { top: '#2c2c2f', body: '#17171a', trim: '#a8793a' },
    frame: '#a8793a',
  },
  ghost: {
    // dark, misty, eerie blue-green with lanterns
    bg: '#030909',
    accent: '#5fa89a',
    floor: { type: 'mist', base: '#1f3b3d', alt: '#193235', speck: '#2e5a55', line: '#0f2221' },
    wall:  { top: '#071113', face: '#13272b', trim: '#4f8f84', detail: 'slats', glow: '#3b6f66' },
    path:  { fill: '#a6e6cf', edge: '#2a6358', node: '#ffd27a', trunk: 6, branch: 4 },
    pedestal: { top: '#1d3537', body: '#0e1c1e', trim: '#6fc2b1' },
    frame: '#4f8f84',
    darkness: 0.32,
  },
  peach: {
    // the lightest room: pale cream stone, peach-pink accents, natural green
    bg: '#f3e9dc',
    accent: '#d9777a',
    floor: { type: 'marble', base: '#f6eee2', alt: '#efe3d2', speck: '#e8c8bf', line: '#e6d6c2' },
    wall:  { top: '#6f8a5a', face: '#efe0cc', trim: '#7fa063', detail: 'panel', plaster: '#f8efe2' },
    path:  { fill: '#f2b8b0', edge: '#7fa063', node: '#ffffff', trunk: 6, branch: 4 },
    pedestal: { top: '#e9dccb', body: '#cdbba4', trim: '#d9777a' },
    frame: '#a98a62',
  },
  sorrow: {
    // imperial gold, muted black, soft deep red; a little dim and melancholic
    bg: '#0a0606',
    accent: '#c9a24a',
    floor: { type: 'wood', base: '#3a2420', alt: '#33201c', speck: '#4a2e28', line: '#1e1210' },
    wall:  { top: '#0f0909', face: '#2a1414', trim: '#c9a24a', detail: 'lacquer' },
    path:  { fill: '#c9a24a', edge: '#5e1a1a', node: '#f3dc96', trunk: 6, branch: 4 },
    pedestal: { top: '#2a1a16', body: '#160c0a', trim: '#c9a24a' },
    frame: '#c9a24a',
    darkness: 0.16,
  },
  archive: {
    bg: '#120b07',
    accent: '#c99a4a',
    floor: { type: 'wood', base: '#6b4a2f', alt: '#604229', speck: '#7a5638', line: '#3e2a19' },
    wall:  { top: '#21150d', face: '#4a3220', trim: '#c99a4a', detail: 'shelves' },
    path:  { fill: '#8e1f16', edge: '#c99a4a', node: '#f0c75a', trunk: 12, branch: 8 },
  },
};

// Fill in defaults so every theme has every key.
for (const t of Object.values(THEMES)) {
  t.path = Object.assign({ fill: t.accent, edge: '#000000', node: '#ffffff', trunk: 6, branch: 4 }, t.path);
  t.pedestal = Object.assign({ top: '#555555', body: '#333333', trim: t.accent }, t.pedestal);
  t.frame = t.frame || '#3a2a1a';
}

function getTheme(name) {
  return THEMES[name] || THEMES.lobby;
}
