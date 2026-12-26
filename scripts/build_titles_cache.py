import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE_DATA = ROOT / "data" / "site_data.json"
STREAMS_JSON = ROOT / "data" / "streams.json"
CACHE_JSON = ROOT / "data" / "translations_cache.json"

LANGS = ("tr", "az", "de", "en", "ru")


def main() -> None:
    cache = {}
    if CACHE_JSON.exists():
        cache = json.loads(CACHE_JSON.read_text(encoding="utf-8"))

    titles = set()
    if SITE_DATA.exists():
        site = json.loads(SITE_DATA.read_text(encoding="utf-8"))
        for pl in site.get("playlists", []):
            if pl.get("title"):
                titles.add(pl["title"])
            for v in pl.get("videos", []):
                if v.get("title"):
                    titles.add(v["title"])
    if STREAMS_JSON.exists():
        st = json.loads(STREAMS_JSON.read_text(encoding="utf-8"))
        for s in st.get("streams", []):
            if s.get("title"):
                titles.add(s["title"])

    # Deterministischer Fallback: Solange kein externer Übersetzungs-Job läuft,
    # wird der Originaltitel gecacht, damit das Frontend immer ein sauberes JSON hat.
    for t in sorted(titles):
        entry = cache.setdefault(t, {})
        for lang in LANGS:
            entry.setdefault(lang, t)

    CACHE_JSON.parent.mkdir(parents=True, exist_ok=True)
    CACHE_JSON.write_text(json.dumps(cache, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Cache aktualisiert: {len(cache)} Titel")


if __name__ == "__main__":
    main()
