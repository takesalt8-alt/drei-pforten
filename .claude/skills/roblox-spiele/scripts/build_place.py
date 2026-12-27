#!/usr/bin/env python3
"""Baut aus einem Projektordner (default.project.json) eine .rbxlx-Datei für Roblox Studio.

Ersatz für `rojo build`, wenn Rojo fehlt. Braucht nur Python 3.8+.
Kann: $className, $path auf Ordner und .luau/.lua-Dateien, init-Dateien, verschachtelte Namen.
Kann nicht: $properties, .model.json, .meta.json, .rbxm(x). Dafür Rojo nehmen.

Aufruf: python3 build_place.py <projektordner> [ausgabe.rbxlx]
"""
import json
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

KINDS = [(".server", "Script"), (".client", "LocalScript"), ("", "ModuleScript")]


class BuildError(Exception):
    pass


def split_script(path):
    """'Main.server.luau' -> ('Main', 'Script'); None, wenn es kein Skript ist."""
    if path.suffix not in (".luau", ".lua"):
        return None
    for suffix, class_name in KINDS:
        if path.stem.endswith(suffix):
            return path.stem[: len(path.stem) - len(suffix)], class_name


def node(class_name, name, source=None):
    return {"class": class_name, "name": name, "source": source, "children": []}


def from_path(path, name=None):
    if path.is_file():
        script = split_script(path)
        if not script:
            raise BuildError(f"{path}: Dateityp wird nicht unterstützt, bitte Rojo verwenden")
        return node(script[1], name or script[0], path.read_text(encoding="utf-8-sig"))
    if not path.is_dir():
        raise BuildError(f"{path} gibt es nicht")

    result = node("Folder", name or path.name)
    for child in sorted(path.iterdir()):
        if child.name.startswith("."):
            continue
        script = split_script(child) if child.is_file() else None
        if script and script[0] == "init":
            if result["source"] is not None:
                raise BuildError(f"{path}: mehr als eine init-Datei")
            result["class"], result["source"] = script[1], child.read_text(encoding="utf-8-sig")
        elif child.is_dir() or script:
            result["children"].append(from_path(child))
        else:
            raise BuildError(f"{child}: Dateityp wird nicht unterstützt, bitte Rojo verwenden")
    return result


def from_tree(tree, name, root):
    unknown = [k for k in tree if k.startswith("$") and k not in ("$className", "$path")]
    if unknown:
        raise BuildError(f"{name}: {', '.join(unknown)} wird nicht unterstützt, bitte Rojo verwenden")
    if "$path" in tree:
        result = from_path(root / tree["$path"], name)
        if "$className" in tree and result["class"] == "Folder":
            result["class"] = tree["$className"]
    else:
        # Wie Rojo: Bei Diensten darf $className fehlen, dann zählt der Name.
        result = node(tree.get("$className", name), name)
    for key, value in tree.items():
        if not key.startswith("$"):
            result["children"].append(from_tree(value, key, root))
    return result


def check_names(item, where=""):
    seen = set()
    for child in item["children"]:
        if child["name"] in seen:
            raise BuildError(f"{where}{item['name']}: '{child['name']}' gibt es doppelt")
        seen.add(child["name"])
        check_names(child, f"{where}{item['name']}/")


def write_item(parent, item, counter):
    counter[0] += 1
    element = ET.SubElement(parent, "Item", {"class": item["class"], "referent": f"RBX{counter[0]}"})
    props = ET.SubElement(element, "Properties")
    ET.SubElement(props, "string", {"name": "Name"}).text = item["name"]
    if item["source"] is not None:
        source = item["source"].replace("\r\n", "\n")
        if re.search("[\x00-\x08\x0b\x0c\x0e-\x1f]", source):
            raise BuildError(f"{item['name']}: enthält unsichtbare Steuerzeichen")
        ET.SubElement(props, "ProtectedString", {"name": "Source"}).text = source
    for child in item["children"]:
        write_item(element, child, counter)


def main():
    if len(sys.argv) not in (2, 3):
        raise SystemExit(__doc__)
    root = Path(sys.argv[1])
    project = json.loads((root / "default.project.json").read_text(encoding="utf-8"))
    tree = from_tree(project["tree"], project["name"], root)
    if tree["class"] != "DataModel":
        raise BuildError("Oberste $className muss DataModel sein")
    check_names(tree)

    xml = ET.Element("roblox", {"version": "4"})
    counter = [0]
    for service in tree["children"]:
        write_item(xml, service, counter)
    out = Path(sys.argv[2]) if len(sys.argv) == 3 else root / f"{project['name']}.rbxlx"
    ET.ElementTree(xml).write(out, encoding="utf-8")
    print(f"{out}: {counter[0]} Objekte")


if __name__ == "__main__":
    try:
        main()
    except (BuildError, OSError, KeyError, json.JSONDecodeError) as error:
        sys.exit(f"Fehler: {error}")
