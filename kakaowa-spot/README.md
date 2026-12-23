# KAKAOWA – 15-s-Werbespot

Fertiger Spot: `kakaowa-spot.mp4` (1080×1920, 60 fps, Ton). Die Marke ist fiktiv.

Alles ist per Code erzeugt: Blender/Cycles (Pathtracing auf der CPU), numba für Flüssigkeiten und Bruch, numpy für den Ton.

| Zeit | Datei | Inhalt |
|---|---|---|
| 0–2 s | `s1.py` | Tafel bricht, Splitter und Kakaostaub |
| 2–4 s | `s2a.py` | Stücke fallen in Milch, Splash-Krone |
| 4–5 s | `s2b.py` | Schlieren und Strudel |
| 5–9 s | `s3.py` | Spirale, Kameraumkreisung, Flasche entsteht |
| 9–10,5 s | `s4a.py` | Stille, Landung auf nassem Stein |
| 10,5–12 s | `s4b.py` | Makro: Tropfen läuft am Glas |
| 12–15 s | `s5.py` | Heldenaufnahme mit Slogan |

Gemeinsam genutzt: `common.py` (Materialien, Flasche, Licht), `stage.py` (Stein), `fluid.py` (Flüssigkeiten), `chunks.py` (Schokolade), `runner.py` (laufende Tropfen), `label.py` (Etikett).

## Neu rendern

```bash
pip install bpy numba scipy scikit-image opencv-python-headless pillow soundfile
python render.py s5 --frames 120 --scale .5 --spp 24 --out out        # Einzelbild
./final.sh out s1:0:120:12 s2a:0:120:11 s2b:0:60:12 s3:0:105:10 s3:105:240:18 s4a:0:90:14 s4b:0:90:20 s5:0:180:22
python audio.py ton.wav
python post.py out ton.wav kakaowa-spot.mp4
```

Gerendert wird mit 720×1280, `post.py` rechnet auf 1080×1920 hoch und ergänzt Korn, Vignette und Slogan.

Schriften: Fraunces und Jost (SIL Open Font License, siehe `fonts/`).
