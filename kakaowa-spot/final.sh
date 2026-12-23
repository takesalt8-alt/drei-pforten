#!/bin/bash
# final.sh <ausgabeordner> "szene:von:bis:spp" ...   (fortsetzbar; Glas braucht mehr Samples als Milch)
cd "$(dirname "$0")"; O=$1; shift
for x in "$@"; do IFS=: read s a b p <<< "$x"
RESUME=1 python render.py $s --frames $a:$b --scale .6667 --spp $p --out "$O" 2>&1 | grep --line-buffered -E "^##|Error|Traceback"; done
