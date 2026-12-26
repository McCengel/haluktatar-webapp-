import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INBOX_YML = ROOT / "config" / "overrides_inbox.yml"
CAT_YML = ROOT / "config" / "categories.yml"

VALID_CATEGORIES = {
    "muhendislik",
    "kisisel-gelisim",
    "tarih-felsefe",
    "dil-ogrenimi",
    "finans",
    "genel-kultur",
    "unclassified",
}


def parse_inbox(path: Path) -> dict[str, str]:
    overrides: dict[str, str] = {}
    if not path.exists():
        return overrides
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or line == "overrides:":
            continue
        m = re.match(r'^"?([A-Za-z0-9_-]+)"?\s*:\s*"?([a-z0-9-]+)"?\s*$', line)
        if not m:
            continue
        pl_id, cat_id = m.group(1), m.group(2)
        if cat_id and cat_id in VALID_CATEGORIES:
            overrides[pl_id] = cat_id
    return overrides


def main() -> None:
    if not CAT_YML.exists():
        raise SystemExit(f"Missing {CAT_YML}")

    inbox_overrides = parse_inbox(INBOX_YML)
    text = CAT_YML.read_text(encoding="utf-8")

    existing: dict[str, str] = {}
    in_section = False
    kept_lines: list[str] = []

    for line in text.splitlines():
        stripped = line.strip()
        if stripped == "playlist_overrides:":
            in_section = True
            kept_lines.append("playlist_overrides:")
            continue
        if in_section:
            if stripped == "{}":
                continue
            if line and not line.startswith(" "):
                in_section = False
            else:
                m = re.match(r'^\s*"?([A-Za-z0-9_-]+)"?\s*:\s*"?([a-z0-9-]+)"?\s*$', line)
                if m:
                    existing[m.group(1)] = m.group(2)
                continue
        kept_lines.append(line)

    existing.update(inbox_overrides)

    if "playlist_overrides:" not in kept_lines:
        kept_lines.append("playlist_overrides:")

    idx = kept_lines.index("playlist_overrides:") + 1
    override_lines = [f'  "{k}": "{v}"' for k, v in sorted(existing.items())]
    updated_lines = kept_lines[:idx] + override_lines + kept_lines[idx:]

    CAT_YML.write_text("\n".join(updated_lines).rstrip() + "\n", encoding="utf-8")
    print(f"Applied {len(inbox_overrides)} inbox entries -> total {len(existing)} overrides")


if __name__ == "__main__":
    main()
