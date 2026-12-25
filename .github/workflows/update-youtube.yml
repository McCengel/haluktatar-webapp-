import json
import os
import sys
from datetime import datetime, timezone
import requests

API_KEY = os.environ.get("YOUTUBE_API_KEY")
CHANNEL_HANDLE = "haluktatar"
BASE_URL = "https://www.googleapis.com/youtube/v3"
OUTPUT_FILE = "data.json"


def api_get(endpoint: str, params: dict) -> dict:
    params["key"] = API_KEY
    response = requests.get(f"{BASE_URL}/{endpoint}", params=params, timeout=30)
    response.raise_for_status()
    return response.json()


def get_channel_info(handle: str) -> dict:
    data = api_get(
        "channels",
        {
            "part": "id,snippet,statistics,contentDetails",
            "forHandle": handle,
        },
    )
    items = data.get("items", [])
    if not items:
        raise ValueError(f"Kanal @{handle} wurde nicht gefunden.")
    return items[0]


def get_playlists(channel_id: str) -> list:
    playlists = []
    page_token = None

    while True:
        params = {
            "part": "snippet,contentDetails",
            "channelId": channel_id,
            "maxResults": 50,
        }
        if page_token:
            params["pageToken"] = page_token

        data = api_get("playlists", params)
        for item in data.get("items", []):
            snippet = item.get("snippet", {})
            thumbs = snippet.get("thumbnails", {})
            thumb_url = (
                thumbs.get("high", {}).get("url")
                or thumbs.get("medium", {}).get("url")
                or thumbs.get("default", {}).get("url")
                or ""
            )
            playlists.append(
                {
                    "id": item["id"],
                    "title": snippet.get("title", ""),
                    "description": snippet.get("description", ""),
                    "thumbnail": thumb_url,
                    "itemCount": item.get("contentDetails", {}).get("itemCount", 0),
                    "videos": [],
                }
            )

        page_token = data.get("nextPageToken")
        if not page_token:
            break

    return playlists


def get_playlist_videos(playlist_id: str, max_videos: int = 100) -> list:
    videos = []
    page_token = None

    while len(videos) < max_videos:
        params = {
            "part": "snippet,contentDetails",
            "playlistId": playlist_id,
            "maxResults": 50,
        }
        if page_token:
            params["pageToken"] = page_token

        data = api_get("playlistItems", params)
        for item in data.get("items", []):
            snippet = item.get("snippet", {})
            video_id = item.get("contentDetails", {}).get("videoId")
            title = snippet.get("title", "")

            # Gelöschte oder private Videos überspringen
            if not video_id or title in ("Deleted video", "Private video"):
                continue

            thumbs = snippet.get("thumbnails", {})
            thumb_url = (
                thumbs.get("high", {}).get("url")
                or thumbs.get("medium", {}).get("url")
                or thumbs.get("default", {}).get("url")
                or ""
            )
            videos.append(
                {
                    "id": video_id,
                    "title": title,
                    "publishedAt": item.get("contentDetails", {}).get(
                        "videoPublishedAt", snippet.get("publishedAt", "")
                    ),
                    "thumbnail": thumb_url,
                    "url": f"https://www.youtube.com/watch?v={video_id}",
                    "embedUrl": f"https://www.youtube-nocookie.com/embed/{video_id}",
                }
            )

        page_token = data.get("nextPageToken")
        if not page_token:
            break

    return videos[:max_videos]


def main():
    if not API_KEY:
        print("Fehler: YOUTUBE_API_KEY ist nicht gesetzt.", file=sys.stderr)
        sys.exit(1)

    channel = get_channel_info(CHANNEL_HANDLE)
    channel_id = channel["id"]
    snippet = channel.get("snippet", {})
    stats = channel.get("statistics", {})

    playlists = get_playlists(channel_id)
    for pl in playlists:
        pl["videos"] = get_playlist_videos(pl["id"], max_videos=100)

    output = {
        "updatedAt": datetime.now(timezone.utc).isoformat(),
        "channel": {
            "id": channel_id,
            "handle": f"@{CHANNEL_HANDLE}",
            "title": snippet.get("title", ""),
            "description": snippet.get("description", ""),
            "subscriberCount": stats.get("subscriberCount", "0"),
            "videoCount": stats.get("videoCount", "0"),
            "viewCount": stats.get("viewCount", "0"),
        },
        "playlists": playlists,
    }

    with open(OUTPUT_FILE, "w", encoding="utf-8") as f:
        json.dump(output, f, ensure_ascii=False, indent=2)

    print(f"Erfolgreich gespeichert: {len(playlists)} Playlists in {OUTPUT_FILE}")


if __name__ == "__main__":
    main()
