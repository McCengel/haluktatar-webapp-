import json
import os
import requests

API_KEY = os.environ.get("YOUTUBE_API_KEY")
DATA_FILE = "data.json"
OUT_TXT = "kanal_inventar.txt"
BASE_URL = "https://www.googleapis.com/youtube/v3"


def api_get(endpoint: str, params: dict) -> dict:
    params["key"] = API_KEY
    r = requests.get(f"{BASE_URL}/{endpoint}", params=params, timeout=30)
    r.raise_for_status()
    return r.json()


def fetch_all_uploads(uploads_playlist_id: str) -> dict[str, dict]:
    uploads = {}
    page_token = None
    while True:
        data = api_get("playlistItems", {
            "part": "snippet,contentDetails",
            "playlistId": uploads_playlist_id,
            "maxResults": 50,
            **({"pageToken": page_token} if page_token else {}),
        })
        for item in data.get("items", []):
            vid = item.get("contentDetails", {}).get("videoId")
            if not vid:
                continue
            snippet = item.get("snippet", {})
            uploads[vid] = {
                "id": vid,
                "title": snippet.get("title", ""),
                "publishedAt": snippet.get("publishedAt", ""),
            }
        page_token = data.get("nextPageToken")
        if not page_token:
            break
    return uploads


def main():
    with open(DATA_FILE, "r", encoding="utf-8") as f:
        data = json.load(f)

    channel = data.get("channel", {})
    channel_id = channel.get("id")
    playlists = data.get("playlists", [])

    assigned_ids = set()
    lines = [
        f"# KANAL-INVENTAR: {channel.get('title', 'Haluk Tatar')} ({channel.get('handle', '')})",
        "# Legende zum Sortieren: [KG] = Kişisel Gelişim | [YTT] = Yakın Türkiye Tarihi | [EG] = Eğitim",
        "",
        "## PLAYLISTS",
    ]

    for pl in playlists:
        pl_id = pl.get("id", "")
        pl_title = pl.get("title", "")
        vids = pl.get("videos", [])
        lines.append(f"\n[PL] {pl_id} | {pl_title} ({len(vids)} Videos) -> CAT: ")
        for v in vids:
            vid = v.get("id", "")
            assigned_ids.add(vid)
            lines.append(f"  - {vid} | {v.get('title', '')}")

    unassigned = []
    if API_KEY and channel_id:
        ch_resp = api_get("channels", {"part": "contentDetails", "id": channel_id})
        ch_items = ch_resp.get("items", [])
        uploads_id = (
            ch_items[0]
            .get("contentDetails", {})
            .get("relatedPlaylists", {})
            .get("uploads")
        )
        if uploads_id:
            uploads = fetch_all_uploads(uploads_id)
            unassigned = [
                v for vid, v in uploads.items() if vid not in assigned_ids
            ]

    lines.append(f"\n## VIDEOS OHNE PLAYLIST ({len(unassigned)})")
    if not API_KEY:
        lines.append("# Hinweis: YOUTUBE_API_KEY nicht gesetzt – Uploads-Abgleich übersprungen.")
    for v in unassigned:
        lines.append(f"  - {v['id']} | {v['title']} | {v['publishedAt']} -> CAT: ")

    with open(OUT_TXT, "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")

    print(f"Geschrieben: {OUT_TXT} (zugeordnet: {len(assigned_ids)}, ohne Playlist: {len(unassigned)})")


if __name__ == "__main__":
    main()
