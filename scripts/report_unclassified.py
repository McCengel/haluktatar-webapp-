import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE_DATA = ROOT / "data" / "site_data.json"
OUT_JSON = ROOT / "reports" / "unclassified_report.json"
OUT_CSV = ROOT / "reports" / "unclassified_report.csv"
INBOX_YML = ROOT / "config" / "overrides_inbox.yml"


def main() -> None:
    if not SITE_DATA.exists():
        raise SystemExit(f"Missing {SITE_DATA}")

    data = json.loads(SITE_DATA.read_text(encoding="utf-8"))
    playlists = data.get("playlists", [])

    unclassified_playlists = []
    unclassified_videos = []

    for pl in playlists:
        cat_id = pl.get("categoryId", "unclassified")
        if cat_id == "unclassified":
            unclassified_playlists.append({
                "playlistId": pl.get("id", ""),
                "title": pl.get("title", ""),
                "videoCount": pl.get("videoCount", len(pl.get("videos", []))),
                "targetCategoryId": "",
            })
        for v in pl.get("videos", []):
            if v.get("categoryId", cat_id) == "unclassified":
                unclassified_videos.append({
                    "playlistId": pl.get("id", ""),
                    "playlistTitle": pl.get("title", ""),
                    "videoId": v.get("videoId", ""),
                    "videoTitle": v.get("title", ""),
                })

    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    OUT_JSON.write_text(
        json.dumps(
            {
                "unclassifiedPlaylistCount": len(unclassified_playlists),
                "unclassifiedVideoCount": len(unclassified_videos),
                "playlists": unclassified_playlists,
                "videos": unclassified_videos,
            },
            ensure_ascii=False,
            indent=2,
        ),
        encoding="utf-8",
    )

    with OUT_CSV.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(
            f, fieldnames=["playlistId", "title", "videoCount", "targetCategoryId"]
        )
        writer.writeheader()
        writer.writerows(unclassified_playlists)

    if not INBOX_YML.exists():
        lines = ["# Trage hier Zuordnungen ein: PLAYLIST_ID: category-id", "overrides:"]
        for row in unclassified_playlists[:50]:
            lines.append(f'  # {row["title"]} ({row["videoCount"]} Videos)')
            lines.append(f'  # "{row["playlistId"]}": ""')
        INBOX_YML.parent.mkdir(parents=True, exist_ok=True)
        INBOX_YML.write_text("\n".join(lines) + "\n", encoding="utf-8")

    print(f"Report: {len(unclassified_playlists)} Playlists, {len(unclassified_videos)} Videos")


if __name__ == "__main__":
    main()
