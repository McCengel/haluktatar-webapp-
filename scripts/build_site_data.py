import json
import re
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW_JSON = ROOT / "data.json"
CAT_YML = ROOT / "config" / "categories.yml"
OVR_YML = ROOT / "config" / "site_overrides.yml"
OUT_JSON = ROOT / "data" / "site_data.json"


def parse_simple_categories(path: Path) -> dict:
    categories = []
    overrides = {}
    fallback_title = "Başlık bekleniyor"
    if not path.exists():
        return {"categories": categories, "overrides": overrides, "fallback_title": fallback_title}

    current_cat = None
    section = None
    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.rstrip()
        stripped = line.strip()
        if not stripped or stripped.startswith("#"):
            continue
        if stripped == "categories:":
            section = "categories"
            continue
        if stripped == "playlist_overrides:":
            section = "overrides"
            current_cat = None
            continue
        if stripped.startswith("fallback_video_title:"):
            fallback_title = stripped.split(":", 1)[1].strip().strip('"').strip("'")
            continue
        if section == "categories":
            if stripped.startswith("- id:"):
                current_cat = {
                    "id": stripped.split(":", 1)[1].strip().strip('"'),
                    "label": "",
                    "color": "#64748B",
                    "keywords": [],
                }
                categories.append(current_cat)
            elif current_cat is not None:
                if stripped.startswith("label:"):
                    current_cat["label"] = stripped.split(":", 1)[1].strip().strip('"')
                elif stripped.startswith("color:"):
                    current_cat["color"] = stripped.split(":", 1)[1].strip().strip('"')
                elif stripped.startswith("keywords:"):
                    m = re.search(r"\[(.*)\]", stripped)
                    if m and m.group(1).strip():
                        current_cat["keywords"] = [
                            k.strip().strip('"').strip("'").lower()
                            for k in m.group(1).split(",")
                            if k.strip()
                        ]
        elif section == "overrides" and ":" in stripped and not stripped.endswith("{}"):
            k, v = stripped.split(":", 1)
            overrides[k.strip().strip('"')] = v.strip().strip('"')

    if not any(c["id"] == "unclassified" for c in categories):
        categories.append({"id": "unclassified", "label": "Sınıflandırılmamış", "color": "#64748B", "keywords": []})
    return {"categories": categories, "overrides": overrides, "fallback_title": fallback_title}


def parse_simple_overrides(path: Path) -> dict:
    data = {
        "displayName": "Haluk Tatar",
        "tagline": "Eğitimci, Yazar & Mühendis",
        "bio": "Bilgi paylaştıkça çoğalır.",
        "contactEmail": "iletisim@haluktatar.com",
        "questionFormUrl": "https://www.youtube.com/@haluktatar",
        "heroBadge": "Popüler",
        "pinnedVideoId": "",
        "socials": [],
        "roadmaps": [],
    }
    if not path.exists():
        return data

    section = None
    current_item = None
    for raw_line in path.read_text(encoding="utf-8").splitlines():
        s = raw_line.strip()
        if not s or s.startswith("#"):
            continue
        if s in ("socials:", "roadmaps:"):
            section = s[:-1]
            current_item = None
            continue
        if s in ("channel:", "hero:"):
            section = s[:-1]
            current_item = None
            continue
        if section in ("socials", "roadmaps"):
            if s.startswith("- id:"):
                current_item = {"id": s.split(":", 1)[1].strip().strip('"')}
                if section == "roadmaps":
                    current_item["playlistIds"] = []
                data[section].append(current_item)
            elif current_item is not None and ":" in s:
                k, v = s.split(":", 1)
                k = k.strip()
                v = v.strip().strip('"').strip("'")
                if k == "playlistIds" and v == "[]":
                    current_item["playlistIds"] = []
                else:
                    current_item[k] = v
        elif section == "channel" and ":" in s:
            k, v = s.split(":", 1)
            k = k.strip()
            v = v.strip().strip('"').strip("'")
            if k in ("displayName", "tagline", "bio", "contactEmail", "questionFormUrl"):
                data[k] = v
        elif section == "hero" and ":" in s:
            k, v = s.split(":", 1)
            k = k.strip()
            v = v.strip().strip('"').strip("'")
            if k == "pinnedVideoId":
                data["pinnedVideoId"] = v
            elif k == "badge":
                data["heroBadge"] = v
    return data


def classify_playlist(pl: dict, cat_cfg: dict) -> str:
    pl_id = pl.get("id", "")
    if pl_id in cat_cfg["overrides"]:
        return cat_cfg["overrides"][pl_id]
    haystack = f"{pl.get('title', '')} {pl.get('description', '')}".lower()
    for cat in cat_cfg["categories"]:
        if cat["id"] == "unclassified":
            continue
        for kw in cat.get("keywords", []):
            if kw and kw in haystack:
                return cat["id"]
    return "unclassified"


def format_count(val) -> str:
    try:
        n = int(str(val).replace("+", "").strip())
    except ValueError:
        return str(val or "0")
    if n >= 1_000_000:
        return f"{n / 1_000_000:.1f}M+".replace(".0M+", "M+")
    if n >= 1_000:
        return f"{n // 1_000}K+"
    return str(n)


def main() -> None:
    if not RAW_JSON.exists():
        raise SystemExit(f"Missing {RAW_JSON}")

    raw = json.loads(RAW_JSON.read_text(encoding="utf-8"))
    cat_cfg = parse_simple_categories(CAT_YML)
    ovr = parse_simple_overrides(OVR_YML)

    raw_channel = raw.get("channel", {})
    raw_playlists = raw.get("playlists", [])

    cat_map = {c["id"]: {**c, "playlistCount": 0, "videoCount": 0} for c in cat_cfg["categories"]}
    playlists_out = []
    all_videos = []
    seen_playlists = set()

    for pl in raw_playlists:
        pl_id = pl.get("id", "")
        if not pl_id or pl_id in seen_playlists:
            continue
        seen_playlists.add(pl_id)

        cat_id = classify_playlist(pl, cat_cfg)
        if cat_id not in cat_map:
            cat_id = "unclassified"

        videos_out = []
        for idx, v in enumerate(pl.get("videos", []), start=1):
            vid = v.get("id", "")
            if not vid:
                continue
            title = (v.get("title") or "").strip() or cat_cfg["fallback_video_title"]
            thumb = v.get("thumbnail") or f"https://i.ytimg.com/vi/{vid}/hqdefault.jpg"
            embed = v.get("embedUrl") or f"https://www.youtube-nocookie.com/embed/{vid}"
            item = {
                "videoId": vid,
                "title": title,
                "position": idx,
                "publishedAt": v.get("publishedAt", ""),
                "thumbnail": thumb,
                "url": v.get("url") or f"https://www.youtube.com/watch?v={vid}",
                "embedUrl": embed,
                "playlistTitle": pl.get("title", ""),
                "categoryId": cat_id,
            }
            videos_out.append(item)
            all_videos.append(item)

        pl_entry = {
            "id": pl_id,
            "title": pl.get("title", ""),
            "description": pl.get("description", ""),
            "categoryId": cat_id,
            "thumbnail": pl.get("thumbnail") or (videos_out[0]["thumbnail"] if videos_out else ""),
            "videoCount": len(videos_out),
            "videos": videos_out,
        }
        playlists_out.append(pl_entry)
        cat_map[cat_id]["playlistCount"] += 1
        cat_map[cat_id]["videoCount"] += len(videos_out)

    all_videos.sort(key=lambda x: x.get("publishedAt", ""), reverse=True)
    hero_video = None
    if ovr["pinnedVideoId"]:
        hero_video = next((v for v in all_videos if v["videoId"] == ovr["pinnedVideoId"]), None)
    if not hero_video and all_videos:
        hero_video = all_videos[0]

    roadmaps_out = []
    pl_by_id = {p["id"]: p for p in playlists_out}
    for rm in ovr["roadmaps"]:
        pids = rm.get("playlistIds") or [p["id"] for p in playlists_out[:2]]
        v_count = sum(pl_by_id[pid]["videoCount"] for pid in pids if pid in pl_by_id)
        roadmaps_out.append({
            "id": rm["id"],
            "title": rm.get("title", rm["id"]),
            "badge": rm.get("badge", "Seri"),
            "videoCount": v_count,
            "playlistIds": pids,
        })

    site_data = {
        "meta": {
            "lastUpdated": datetime.now(timezone.utc).isoformat(),
            "sourceUpdatedAt": raw.get("updatedAt", ""),
            "schemaVersion": "1.0",
        },
        "channel": {
            "displayName": ovr["displayName"] or raw_channel.get("title", "Haluk Tatar"),
            "handle": raw_channel.get("handle", "@haluktatar"),
            "tagline": ovr["tagline"],
            "bio": ovr["bio"],
            "stats": {
                "subscribers": format_count(raw_channel.get("subscriberCount", "2000000")),
                "videos": int(raw_channel.get("videoCount", len(all_videos)) or len(all_videos)),
                "views": format_count(raw_channel.get("viewCount", "0")),
            },
            "contactEmail": ovr["contactEmail"],
            "questionFormUrl": ovr["questionFormUrl"],
            "socials": ovr["socials"],
        },
        "hero": {
            "videoId": hero_video["videoId"] if hero_video else "",
            "title": hero_video["title"] if hero_video else "Öne Çıkan Video",
            "description": hero_video["playlistTitle"] if hero_video else "",
            "embedUrl": hero_video["embedUrl"] if hero_video else "",
            "thumbnail": hero_video["thumbnail"] if hero_video else "",
            "badge": ovr["heroBadge"],
        },
        "categories": list(cat_map.values()),
        "roadmaps": roadmaps_out,
        "playlists": playlists_out,
    }

    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    OUT_JSON.write_text(json.dumps(site_data, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Wrote {OUT_JSON} ({len(playlists_out)} playlists, {len(all_videos)} videos)")


if __name__ == "__main__":
    main()
