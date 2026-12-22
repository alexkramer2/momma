// The 10 color themes. Rainbow is the original picture, untouched.
// Every other theme repaints the same picture with six colors:
//   [shadows, cool middle, cool light, bright accent, warm middle, lightest]
const THEMES = [
  { id: 'rainbow',   name: 'Rainbow',   colors: null,
    dot: ['#7f9fb5', '#40407a', '#b03a78', '#c8a04a', '#c4beb4'] },
  { id: 'cherry',    name: 'Cherry',    colors: ['#2b1c1e', '#7a2836', '#c77a7d', '#d0344a', '#a8433a', '#d2b0a6'] },
  { id: 'sunset',    name: 'Sunset',    colors: ['#2e211d', '#8f4a3c', '#d19a7e', '#d4503f', '#c97a3c', '#d8bfa0'] },
  { id: 'honey',     name: 'Honey',     colors: ['#2b261b', '#80622c', '#c9b27a', '#c98a24', '#c2983c', '#d6caa8'] },
  { id: 'forest',    name: 'Forest',    colors: ['#1c2620', '#2f5a43', '#86a98c', '#7d9c3a', '#5d8049', '#c3c9a8'] },
  { id: 'lagoon',    name: 'Lagoon',    colors: ['#1a2729', '#23646a', '#7db5b0', '#2fa596', '#4a9384', '#b9cfc2'] },
  { id: 'ocean',     name: 'Ocean',     colors: ['#1a2230', '#2b4f86', '#7fa6c9', '#2f7fc4', '#4a7da6', '#b7c8d2'] },
  { id: 'lavender',  name: 'Lavender',  colors: ['#241f30', '#54447f', '#a294c6', '#8f55b8', '#8069a6', '#c8bcd2'] },
  { id: 'rose',      name: 'Rose',      colors: ['#2e1f27', '#8a4463', '#cf96ac', '#d0457f', '#b8687c', '#d8bfc3'] },
  { id: 'moonlight', name: 'Moonlight', colors: ['#202326', '#4a525c', '#97a1aa', '#7b8799', '#767a80', '#c2c3c2'] },
];
