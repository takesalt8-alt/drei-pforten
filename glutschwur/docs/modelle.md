# Modelle: Vertrag zwischen 3D Builds und Spiel

Alle 3D-Modelle entstehen in 3D Builds (Partdown) und kommen als STL in den Konverter
`tools/models.ts`. Er verkleinert die Netze, berechnet Schattierung, Kantenabrieb und
Knochengewichte und schreibt `public/models/<id>.glb`-ähnliche Binärdateien.

## Grundregeln

- Maßstab 1:10, Einheit mm. 180 mm im Modell sind 1,80 m im Spiel.
- Z ist oben, Boden bei z = 0. Die Figur schaut nach -Y. Ihre linke Seite ist +X.
- Das Spiel rechnet um: `spiel = (x, z, -y) * 0.01`.
- Niemand trägt Waffen. Gekämpft wird mit Körper und Energie-Effekten (die macht das Spiel).
- Nichts aus Mortal Kombat oder anderen Spielen nachbauen.

## Kämpfer

Quelle: `modelle/<id>/*.part.txt`, dazu `modelle/<id>/rig.json`.
STL: `<scratchpad>/stl/<id>/<teil>.stl`, ein STL je Teil, alle in denselben Koordinaten (Ruhepose).

Ein Teil ist eine Fläche mit **einem** Material. Typisch sind 8 bis 14 Teile je Kämpfer.

Ruhepose (A-Pose): Arme gerade und etwa 45° nach unten, Beine leicht geöffnet, Füße nach vorn.
Der Körper (Haut und Kleidung an Armen und Beinen) muss als durchgehende Fläche über die
Gelenke laufen, damit er sich sauber biegt. Harte Teile (Platten, Schnallen) liegen starr an
einem Knochen und dürfen nicht über ein Gelenk reichen.

Hände: `hand_fist` (geschlossene Faust) und `hand_open` (offene, leicht gekrümmte Hand), beide
nur für die linke Seite (+X), am Handgelenk angesetzt. Der Konverter spiegelt sie. Das Spiel
schaltet zwischen beiden um. Der Ärmel oder Handschuh muss den Ansatz verdecken.

`rig.json`:

```json
{
  "id": "varek",
  "height": 186,
  "joints": {
    "hips": [0, 0, 96], "spine": [0, -0.5, 106], "chest": [0, 0.5, 120],
    "neck": [0, 2, 150], "head": [0, 0.5, 159], "headTop": [0, 0, 182],
    "clavL": [3, 1, 146], "shoulderL": [18.5, 2, 144], "elbowL": [38.5, 2.5, 124.5],
    "wristL": [57, 0.5, 106.5], "handEndL": [63, 0, 100],
    "hipL": [9.5, 0, 93], "kneeL": [11, -1, 50], "ankleL": [12, 2, 9], "toeL": [13, -14, 2]
  },
  "chains": [
    { "name": "coatBack", "parent": "hips", "points": [[0, 9, 95], [0, 11, 75], [0, 12, 55]] }
  ],
  "parts": [
    { "file": "body", "material": "skin", "color": "#a8765a", "bind": "auto" },
    { "file": "shoulder_plate", "material": "metal", "color": "#4a4745", "bind": "upperArmL" },
    { "file": "coat_back", "material": "leather", "color": "#3a2418", "bind": "chain:coatBack" },
    { "file": "core", "material": "glow", "color": "#ff6a1a", "bind": "chest" },
    { "file": "hand_fist", "material": "skin", "color": "#a8765a", "bind": "handL", "pose": "fist", "mirror": true },
    { "file": "hand_open", "material": "skin", "color": "#a8765a", "bind": "handL", "pose": "open", "mirror": true }
  ]
}
```

- Die Gelenke oben sind die Vorgabe für 1,82 m. Je Kämpfer anpassen, aber sie müssen genau in der
  Mitte der modellierten Gliedmaßen liegen. Rechte Gelenke entstehen durch Spiegeln (x -> -x).
- `material`: `skin cloth leather metal copper bone stone wood glass hair glow eyes`.
- `bind`: `auto` (weiche Gewichte nach Abstand zu den Knochen), ein Knochen (starr) oder
  `chain:<name>` (hängt am Elternknochen und schwingt nach).
- Knochen: `hips spine chest neck head`, je Seite `clav upperArm foreArm hand thigh shin foot` mit `L`/`R`.
- `auto` mit `"bones": ["thighL", "shinL"]` begrenzt ein Teil auf bestimmte Knochen.
- `"mirror": true` erzeugt zusätzlich das gespiegelte Teil für die rechte Seite.
- Köpfe brauchen ein echtes Gesicht: Augenhöhlen, Lider, Nase, Mund, Kiefer, Ohren. Die Augen sind
  ein eigenes Teil (`eyes`, Material `eyes`, am Knochen `head`).

## Arena-Bausteine

Quelle: `modelle/<arena>/*.part.txt`, dazu `modelle/<arena>/kit.json`.
STL: `<scratchpad>/stl/<arena>/<teil>.stl`. Ursprung: Mitte der Standfläche auf z = 0, Schauseite nach -Y
(im Spiel zur Kamera). Bei Hängendem liegt der Ursprung am Aufhängepunkt.

```json
{
  "id": "giesskathedrale",
  "parts": [
    { "file": "pillar", "material": "stone", "color": "#5a5550" },
    { "file": "pillar_bands", "material": "metal", "color": "#3b3836", "note": "gleiche Koordinaten wie pillar" }
  ]
}
```

Ziel je Teil: klare Silhouette, Fasen an den Kanten, genug Relief für Streiflicht.
