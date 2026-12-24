type RGB = [number, number, number];
export interface ArenaDef {
  id: string; name: string; text: string; /** Farbe im Menü */ color: string;
  fog: number; fogDensity: number;
  /** Führungslicht von vorn oben, Kantenlicht von rechts und links hinten */
  key: { color: number; intensity: number }; rimR: { color: number; intensity: number }; rimL: { color: number; intensity: number };
  sky: number; ground: number; hemi: number;
  /** Farbkante auf den Kämpfern, rechts und links */
  rim: [RGB, RGB];
  /** Leuchtende Flächen rundum für Spiegelungen: Farbe, Ort, Größe */
  envBack: RGB; envPower: number; env: [RGB, RGB, RGB][];
  /** Helligkeit der Leuchtteile in der Kulisse */
  glow?: number;
}

/** Stimmung und Licht der Arenen. Farben als 0xRRGGBB, Stärken frei wählbar. */
export const ARENAS: ArenaDef[] = [
  {
    id: 'giesskathedrale', name: 'Gießkathedrale', text: 'Wo einst gebetet wurde, wird gegossen.', color: '#ff8a3c',
    fog: 0x0d0a10, fogDensity: 0.048,
    key: { color: 0xffe0c0, intensity: 150 }, rimR: { color: 0xff7a2c, intensity: 3.4 }, rimL: { color: 0x5f8dff, intensity: 2.6 },
    sky: 0x4a5a80, ground: 0x6a2c10, hemi: 0.5, rim: [[1, 0.36, 0.1], [0.2, 0.42, 1]],
    envBack: [0.018, 0.016, 0.022], envPower: 0.55,
    env: [[[9, 2.6, 0.5], [0, 0, -9], [5, 3, 0.5]], [[7, 2.2, 0.5], [8, -1, -3], [0.5, 4, 2]], [[1.2, 1.9, 4], [-8, 5, -5], [0.5, 6, 3]], [[1.2, 1.9, 4], [5, 6, -8], [3, 5, 0.5]], [[3.2, 2.7, 2.2], [-3, 8, 6], [4, 0.5, 3]], [[0.5, 0.2, 0.06], [0, -6, 0], [20, 0.5, 20]]],
  },
  {
    id: 'sturmdeck', name: 'Sturmdeck', text: 'Ein Schiff, das Blitze fängt. Seit hundert Jahren ohne Hafen.', color: '#7fb6ff',
    fog: 0x0a121c, fogDensity: 0.04,
    key: { color: 0xd6e6ff, intensity: 140 }, rimR: { color: 0xffa94a, intensity: 2.6 }, rimL: { color: 0x6fb0ff, intensity: 4.2 },
    sky: 0x5a7aa8, ground: 0x14202c, hemi: 0.62, rim: [[1, 0.5, 0.16], [0.3, 0.62, 1]],
    envBack: [0.02, 0.032, 0.05], envPower: 0.65,
    env: [[[1.6, 2.8, 5], [-8, 4, -6], [1, 7, 6]], [[1.1, 1.9, 3.4], [3, 7, -8], [10, 2, 0.5]], [[8, 3.6, 0.9], [7, 1.4, -4], [0.8, 1.2, 0.8]], [[6, 2.8, 0.8], [-5, 1.6, -6], [0.7, 1, 0.7]], [[1.8, 2.2, 3], [-2, 9, 5], [6, 0.5, 4]], [[0.06, 0.1, 0.15], [0, -6, 0], [20, 0.5, 20]]],
    glow: 0.8,
  },
  {
    id: 'wurzelbahnhof', name: 'Wurzelbahnhof', text: 'Der letzte Zug wartet noch. Der Wald ist schon eingestiegen.', color: '#a5d84a',
    fog: 0x0b120b, fogDensity: 0.05,
    key: { color: 0xfff0cc, intensity: 135 }, rimR: { color: 0xa8e04a, intensity: 3.2 }, rimL: { color: 0x3fc0a0, intensity: 2.6 },
    sky: 0x5a7a50, ground: 0x2c2a10, hemi: 0.52, rim: [[0.62, 0.95, 0.2], [0.14, 0.75, 0.6]],
    envBack: [0.014, 0.022, 0.014], envPower: 0.6,
    env: [[[3.2, 6, 0.8], [-7, 1, -6], [2, 2, 1]], [[2.8, 5.4, 0.7], [6, 0.6, -7], [3, 1.4, 1]], [[7, 4.6, 1.6], [0, 5, -7], [2, 1, 0.5]], [[0.8, 2.6, 2], [-8, 5, 2], [0.5, 5, 4]], [[3, 2.6, 1.8], [-2, 8, 6], [4, 0.5, 3]], [[0.12, 0.2, 0.05], [0, -6, 0], [20, 0.5, 20]]],
    glow: 0.7,
  },
];
export const arenaById = (id: string) => ARENAS.find((a) => a.id === id) ?? ARENAS[0];
