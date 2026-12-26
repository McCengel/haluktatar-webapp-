import json
import os
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW_DATA = ROOT / "data.json"
OUT_STREAMS = ROOT / "data" / "streams.json"
API_BASE = "https://www.googleapis.com/youtube/v3"


def fetch_json(url: str) -> dict:
    with urllib.request.urlopen(url, timeout=30) as resp:
        return json.loads(resp.read().decode("utf-8"))


def get_channel_id(api_key: str) -> str:
    if RAW_DATA.exists():
        raw = json.loads(RAW_DATA.read_text(encoding="utf-8"))
        cid = (raw.get("channel") or {}).get("id")
        if cid:
            return cid
    qs = urllib.parse.urlencode({"part": "id", "forHandle": "HalukTatar", "key": api_key})
    res = fetch_json(f"{API_BASE}/channels?{qs}")
    items = res.get("items", [])
    if not items:
        raise RuntimeError("Kanal-ID nicht gefunden")
    return items[0]["id"]


def main() -> None:
    api_key = os.environ.get("YOUTUBE_API_KEY", "").strip()
    if not api_key:
        raise SystemExit("YOUTUBE_API_KEY fehlt")

    channel_id = get_channel_id(api_key)
    streams = {}

    for event_type in ("completed", "live", "upcoming"):
        token = ""
        while True:
            params = {
                "part": "snippet",
                "channelId": channel_id,
                "type": "video",
                "eventType": event_type,
                "order": "date",
                "maxResults": 50,
                "key": api_key,
            }
            if token:
                params["pageToken"] = token
            res = fetch_json(f"{API_BASE}/search?{urllib.parse.urlencode(params)}")
            for item in res.get("items", []):
                vid = (item.get("id") or {}).get("videoId", "")
                snip = item.get("snippet") or {}
                if not vid:
                    continue
                streams[vid] = {
                    "videoId": vid,
                    "title": snip.get("title", ""),
                    "description": snip.get("description", ""),
                    "publishedAt": snip.get("publishedAt", ""),
                    "eventType": event_type,
                    "thumbnail": (snip.get("thumbnails", {}).get("high") or snip.get("thumbnails", {}).get("default") or {}).get(
                        "url", f"https://i.ytimg.com/vi/{vid}/hqdefault.jpg"
                    ),
                    "url": f"https://www.youtube.com/watch?v={vid}",
                    "embedUrl": f"https://www.youtube-nocookie.com/embed/{vid}",
                    "categoryId": "streams_unclassified",
                }
            token = res.get("nextPageToken", "")
            if not token:
                break

    payload = {
        "updatedAt": datetime.now(timezone.utc).isoformat(),
        "channelId": channel_id,
        "sourceUrl": "https://www.youtube.com/@HalukTatar/streams",
        "streamCount": len(streams),
        "streams": list(streams.values()),
    }
    OUT_STREAMS.parent.mkdir(parents=True, exist_ok=True)
    OUT_STREAMS.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Wrote {OUT_STREAMS} ({len(streams)} streams)")


if __name__ == "__main__":
    main()
