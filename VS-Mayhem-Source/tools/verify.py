"""Inspect the actual two exported archives and their chart/atlas references."""
import hashlib
import json
from pathlib import Path
import struct
import subprocess
import tempfile
import xml.etree.ElementTree as ET
from zipfile import ZipFile


root = Path(__file__).resolve().parents[1]
build = root / "dist"
audio = root / "public" / "audio" / "hypocritical.mp3"
song = "data/songs/hypocritical/hypocritical-"
kit_chart = "data/hypocritical/hypocritical"


def validate(condition, reason):
    if not condition:
        raise ValueError(reason)


def files(name, folder):
    with ZipFile(build / name) as archive:
        validate(archive.testzip() is None, "Bad CRC in " + name)
        entries = [f for f in archive.namelist() if not f.endswith("/")]
        validate(len(set(entries)) == len(entries), "Duplicate entries in " + name)
        validate(all(f.startswith(folder) and ".." not in Path(f).parts for f in entries), name)
        validate(not any("boyfriend" in f.lower() or "gf_assets" in f.lower() or
                         "spritemap1" in f.lower() for f in entries), "Unexpected base-game files")
        return {f[len(folder):]: archive.read(f) for f in entries}


def dimensions(png):
    validate(png[:8] == bytes.fromhex("89504e470d0a1a0a") and png[12:16] == b"IHDR", "Expected PNG")
    return struct.unpack(">II", png[16:24])


def duration(filename):
    return float(subprocess.check_output([
        "ffprobe", "-v", "error", "-show_entries", "format=duration",
        "-of", "default=nw=1:nk=1", str(filename)
    ]))


mod = files("VS-Mayhem.zip", "VS-Mayhem/")
kit = files("Mayhem-Sparrow.zip", "Mayhem-Sparrow/")
info = {p: json.loads(content) for p, content in mod.items() if p.endswith(".json")}
meta = info[song + "metadata.json"]
chart = info[song + "chart.json"]
play = meta["playData"]
cast = play["characters"]
validate((cast["player"], cast["girlfriend"], cast["opponent"]) == ("bf", "gf", "mayhem"), "Wrong cast")
level = info["data/levels/mayhem.json"]
validate(level["songs"] == ["hypocritical"], "Missing song")
validate(info["_polymod_meta.json"]["api_version"] == "0.8.0", "Unexpected API")
validate(dimensions(mod["images/" + level["background"] + ".png"]) == (1280, 400), "Story art")
validate("images/" + level["titleAsset"] + ".png" in mod, "Missing week title")
stage = info["data/stages/" + play["stage"] + ".json"]
actor = info["data/characters/" + cast["opponent"] + ".json"]
kind = info["data/notestyles/mayhem-crown.json"]["assets"]["note"]
stage_script = mod["scripts/stages/MayhemRooftop.hxc"].decode()
validate("__AT_" not in stage_script and "__CROWNS_" not in stage_script, "Unexpanded script placeholders")
validate("mayhem-crown" in mod["scripts/notes/MayhemCrown.hxc"].decode(), "Missing custom notes")
validate(set(stage["characters"]) == {"dad", "bf", "gf"}, "Stage seating")
for prop in stage["props"]:
    validate('getNamedProp("' + prop["name"] + '")' in stage_script or prop["name"] == "midnight", prop["name"])

by_path = {}
for path, xml in mod.items():
    if not path.endswith(".xml"):
        continue
    root_element = ET.fromstring(xml)
    image_name = root_element.attrib["imagePath"]
    validate(image_name == Path(path).stem + ".png", "Wrong PNG reference in " + path)
    width, height = dimensions(mod[path[:-4] + ".png"])
    names = set()
    unique = set()
    for entry in root_element.findall("SubTexture"):
        name = entry.attrib["name"]
        validate(name not in names, "Duplicate animation key " + name)
        names.add(name)
        x, y, w, h = (int(entry.attrib[k]) for k in ("x", "y", "width", "height"))
        validate(x >= 0 and y >= 0 and w > 0 and h > 0 and x + w <= width and y + h <= height, name)
        unique.add((x, y, w, h))
    validate(len(names) > 0, "Empty atlas")
    by_path[path[:-4]] = names
    print(f"{path}   {len(unique)} drawings / {len(names)} frames")

for item in [actor, *stage["props"], *level["props"], kind]:
    if item["assetPath"].startswith("#"):
        continue
    key = "images/" + item["assetPath"]
    validate(key + ".png" in mod, "Missing texture " + key)
    for anim in item.get("animations", list(item.get("data", {}).values())):
        validate(anim["prefix"] + "0000" in by_path[key], "No frame for " + anim["prefix"])
    if item.get("startingAnimation"):
        validate(any(a["name"] == item["startingAnimation"] for a in item["animations"]), "Missing first pose")
for name in ["mayhem", "mayhem-giant"]:
    validate(dimensions(mod["images/icons/icon-" + name + ".png"]) == (300, 150), "Icon dimensions")
for path in kit:
    if path.startswith("images/"):
        validate(kit[path] == mod[path], "Mismatch between kit and native game in " + path)

validate(play["difficulties"] == list(chart["notes"]) == ["easy", "normal", "hard"], "Difficulty list")
for native, suffix in [("easy", ""), ("normal", "-hard"), ("hard", "-fuck-you")]:
    notes = chart["notes"][native]
    crowns = [n["t"] for n in notes if n.get("k") == "mayhem-crown"]
    validate(json.dumps(crowns, separators=(",", ":")) in stage_script, "Warning times")
    validate(all(a["t"] <= b["t"] for a, b in zip(notes, notes[1:])), "Unsorted notes")
    for note in notes:
        t = note["t"]
        end = t + note["l"]
        validate(0 <= t <= end <= 235440 and 0 <= note["d"] < 8, "Invalid note")
        if note["d"] < 4:
            validate(3780 < t < 231800 and (end < 149700 or t > 156545), "Note hidden under an insert")
        if note.get("k"):
            validate(note["k"] == "mayhem-crown" and note["d"] < 4 and not note["l"], "Crown lane")
    sections = json.loads(kit[kit_chart + suffix + ".json"])["song"]["notes"]
    kade_notes = []
    for section in sections:
        for t, lane, sustain, *extra in section["sectionNotes"]:
            side = 0 if (lane < 4) == section["mustHitSection"] else 4
            kade_notes.append((t, side + lane % 4, sustain, extra == ["crown"]))
    native_notes = [(n["t"], n["d"], n["l"], n.get("k") == "mayhem-crown") for n in notes]
    validate(sorted(kade_notes) == sorted(native_notes), "Port mismatch on " + native)
    print(native, len(notes), "notes,", len(crowns), "crowns. Both chart formats agree.")

source_hash = hashlib.sha256(audio.read_bytes()).hexdigest()
validate(source_hash == "8d1de2f7dc7b2c3b34935165550afe701851a99e3b3d349a866c2e4070f7d74e", "Master changed")
with tempfile.TemporaryDirectory() as temp:
    ogg = Path(temp) / "Inst.ogg"
    ogg.write_bytes(mod["songs/hypocritical/Inst.ogg"])
    validate(abs(duration(audio) - duration(ogg)) < .035, "Song length changed")
    subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-xerror", "-i", str(ogg), "-f", "null", "-"], check=True)
    print("Full mix decoded.", duration(ogg), "seconds.")
print("Native mod and Sparrow archive passed.")
