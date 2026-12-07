"""
Structure and optionally upload the Ad-Da' wad-Dawa' (Part 1) audio lessons & Kitab PDF
from the Telegram export folder into:
  1. ./hf_dataset_export/       (ready to push to Hugging Face Dataset: Mobile101le/ad-da-wad-dawa-media)
  2. ./src/data/lessonsData.json (exact structured catalog used by the Expo mobile app)
  3. ./assets/kitab/kitab.pdf    (20.76 MB bundled Kitab PDF for instant offline reading)

Usage:
  1. Build structured dataset export + app catalog:
       python scripts/prepare_and_upload_hf.py --export-only

  2. Upload structured dataset directly to Hugging Face (requires huggingface_hub + HF write token):
       python scripts/prepare_and_upload_hf.py --upload --token hf_xxx --hf-repo Mobile101le/ad-da-wad-dawa-media
"""

import argparse
import hashlib
import html
import json
import os
import re
import shutil
import sys
import time

DEFAULT_SOURCE_DIR = r"C:\Users\STUDENT\Desktop\ኡስታዝ ያሲን ሙሀመድ አቡ ዩስራ[ሀፊዞሁሏህ] አል-መርሲይ"
DEFAULT_HF_REPO = "Mobile101le/ad-da-wad-dawa-media"
DEFAULT_GITHUB_REPO = "Abduworabe/yasinmohammed05"


def parse_duration_seconds(dur_str):
    parts = [int(x) for x in dur_str.strip().split(":")]
    if len(parts) == 3:
        return parts[0] * 3600 + parts[1] * 60 + parts[2]
    if len(parts) == 2:
        return parts[0] * 60 + parts[1]
    return parts[0]


def format_duration(total_sec):
    h = total_sec // 3600
    m = (total_sec % 3600) // 60
    s = total_sec % 60
    if h > 0:
        return f"{h}:{m:02d}:{s:02d}"
    return f"{m}:{s:02d}"


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        while True:
            chunk = f.read(1024 * 1024)
            if not chunk:
                break
            h.update(chunk)
    return h.hexdigest()


def parse_source_messages(source_dir):
    messages_path = os.path.join(source_dir, "messages.html")
    files_dir = os.path.join(source_dir, "files")
    if not os.path.exists(messages_path):
        raise FileNotFoundError(f"Missing messages.html in {source_dir}")

    with open(messages_path, "r", encoding="utf-8") as fp:
        content = fp.read()

    blocks = re.split(r'(?=<div class="message )', content)[1:]
    lessons = []
    pdf_info = None

    for b in blocks:
        m_id = re.search(r'id="message(\d+)"', b)
        msg_id = m_id.group(1) if m_id else ""
        links = [html.unescape(l) for l in re.findall(r'href="([^"]+)"', b) if l.startswith("files/")]
        if not links:
            continue

        rel_src = links[0]
        fname = rel_src.split("/", 1)[1]
        src_path = os.path.join(files_dir, fname)
        if not os.path.exists(src_path):
            raise FileNotFoundError(f"Referenced media file not found: {src_path}")

        titles = [
            html.unescape(re.sub(r"<[^>]+>", "", t)).strip()
            for t in re.findall(r'<div class="title bold">(.*?)</div>', b, re.S)
        ]
        statuses = [
            html.unescape(re.sub(r"<[^>]+>", "", s)).strip()
            for s in re.findall(r'<div class="status details">(.*?)</div>', b, re.S)
        ]
        texts = [
            html.unescape(re.sub(r"<[^>]+>", " ", t)).strip()
            for t in re.findall(r'<div class="text">(.*?)</div>', b, re.S)
        ]
        caption = re.sub(r"\s+", " ", " ".join(texts)).strip()
        ext = os.path.splitext(fname)[1].lower()

        if ext == ".pdf":
            pdf_info = {
                "msgId": msg_id,
                "originalFileName": fname,
                "srcPath": src_path,
                "sizeBytes": os.path.getsize(src_path),
                "caption": caption,
            }
            continue

        part_num = len(lessons) + 1
        dur_raw = statuses[0] if statuses else "0:00"
        dur_sec = parse_duration_seconds(dur_raw)
        size_bytes = os.path.getsize(src_path)
        size_mb = round(size_bytes / (1024 * 1024), 1)

        clean_rel = f"lesson_{part_num:03d}{ext}"
        part_label = f"{part_num:02d}"

        lessons.append({
            "id": f"ad_da_l{part_num:03d}",
            "partNumber": part_num,
            "partLabel": part_label,
            "title_am": f"ክፍል {part_label} — አዳእ ወደዋእ",
            "title_ar": f"الدرس {part_label} — الداء والدواء",
            "title_en": f"Part {part_label} — Ad-Da' wad-Dawa'",
            "durationSec": dur_sec,
            "durationFormatted": format_duration(dur_sec),
            "sizeBytes": size_bytes,
            "sizeMB": size_mb,
            "format": ext.lstrip("."),
            "remotePath": clean_rel,
            "fileName": f"lesson_{part_num:03d}{ext}",
            "telegramMsgId": msg_id,
            "originalFileName": fname,
            "originalTitle": titles[0] if titles else fname,
            "caption": caption,
            "srcPath": src_path,
        })

    return lessons, pdf_info


def build_export_and_catalog(project_root, source_dir, hf_repo, compute_hashes=True):
    lessons, pdf_info = parse_source_messages(source_dir)
    export_dir = os.path.join(project_root, "hf_dataset_export")
    audio_dir = os.path.join(export_dir, "audio")
    pdfs_dir = os.path.join(export_dir, "pdfs")
    os.makedirs(audio_dir, exist_ok=True)
    os.makedirs(pdfs_dir, exist_ok=True)

    cdn_base = f"https://huggingface.co/datasets/{hf_repo}/resolve/main"

    # 1. Copy Kitab PDF to both assets/kitab/kitab.pdf and hf_dataset_export/pdfs/ad_da_wad_dawa.pdf
    if pdf_info:
        app_pdf_dest = os.path.join(project_root, "assets", "kitab", "kitab.pdf")
        os.makedirs(os.path.dirname(app_pdf_dest), exist_ok=True)
        if not os.path.exists(app_pdf_dest) or os.path.getsize(app_pdf_dest) != pdf_info["sizeBytes"]:
            shutil.copy2(pdf_info["srcPath"], app_pdf_dest)

        hf_pdf_dest = os.path.join(pdfs_dir, "ad_da_wad_dawa.pdf")
        if not os.path.exists(hf_pdf_dest) or os.path.getsize(hf_pdf_dest) != pdf_info["sizeBytes"]:
            shutil.copy2(pdf_info["srcPath"], hf_pdf_dest)

    # 2. Copy all 130 audio files into structured hf_dataset_export/audio/lesson_XXX.<ext>
    copied = 0
    skipped = 0
    total_sec = 0
    total_bytes = 0
    metadata_rows = []
    app_lessons = []
    media_files_map = {}

    for item in lessons:
        dest = os.path.join(export_dir, item["remotePath"].replace("/", os.sep))
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        if os.path.exists(dest) and os.path.getsize(dest) == item["sizeBytes"]:
            skipped += 1
        else:
            shutil.copy2(item["srcPath"], dest)
            copied += 1

        total_sec += item["durationSec"]
        total_bytes += item["sizeBytes"]
        file_hash = sha256_file(dest) if compute_hashes else ""

        media_files_map[item["id"]] = item["remotePath"]

        app_lessons.append({
            "id": item["id"],
            "partNumber": item["partNumber"],
            "partLabel": item["partLabel"],
            "title_am": item["title_am"],
            "title_ar": item["title_ar"],
            "title_en": item["title_en"],
            "durationSec": item["durationSec"],
            "durationFormatted": item["durationFormatted"],
            "sizeMB": item["sizeMB"],
            "sizeBytes": item["sizeBytes"],
            "format": item["format"],
            "fileName": item["fileName"],
            "remotePath": item["remotePath"],
            "telegramMsgId": item["telegramMsgId"],
        })

        metadata_rows.append({
            "file_name": item["remotePath"],
            "lesson_number": item["partNumber"],
            "id": item["id"],
            "part_label": item["partLabel"],
            "title_am": item["title_am"],
            "title_ar": item["title_ar"],
            "title_en": item["title_en"],
            "duration_sec": item["durationSec"],
            "duration_formatted": item["durationFormatted"],
            "size_bytes": item["sizeBytes"],
            "size_mb": item["sizeMB"],
            "format": item["format"],
            "sha256": file_hash,
            "telegram_msg_id": item["telegramMsgId"],
            "original_file_name": item["originalFileName"],
            "book_ar": "الداء والدواء (الجزء الأول)",
            "book_am": "አዳእ ወደዋእ (ክፍል 1)",
            "author_ar": "الإمام ابن قيم الجوزية رحمه الله",
            "teacher_am": "ኡስታዝ ያሲን ሙሀመድ አቡ ዩስራ (አል-መርሲይ)",
            "teacher_ar": "الأستاذ ياسين محمد أبو يسرى المرسي",
            "source_channel": "https://t.me/yasinmohammed05",
            "url": f"{cdn_base}/{item['remotePath']}",
        })

    if pdf_info:
        media_files_map["kitab_pdf"] = "pdfs/ad_da_wad_dawa.pdf"

    # 3. Write app data files
    app_data_dir = os.path.join(project_root, "src", "data")
    os.makedirs(app_data_dir, exist_ok=True)
    with open(os.path.join(app_data_dir, "lessonsData.json"), "w", encoding="utf-8") as f:
        json.dump(app_lessons, f, ensure_ascii=False, indent=2)

    with open(os.path.join(app_data_dir, "mediaFilesMap.json"), "w", encoding="utf-8") as f:
        json.dump(media_files_map, f, ensure_ascii=False, indent=2)

    # 4. Write Hugging Face dataset metadata files (catalog.json, metadata.jsonl, .gitattributes, README.md)
    total_hours = total_sec // 3600
    total_mins = (total_sec % 3600) // 60
    catalog_doc = {
        "courseId": "ad_da_wad_dawa_part1",
        "title_am": "አዳእ ወደዋእ (ክፍል 1)",
        "title_ar": "الداء والدواء (الجزء الأول)",
        "title_en": "Ad-Da' wad-Dawa' (Part 1)",
        "author_am": "ኢማም ኢብኑል ቀዩም አል-ጀውዚያህ [ረሒመሁሏህ]",
        "author_ar": "الإمام ابن قيم الجوزية رحمه الله",
        "teacher_am": "ኡስታዝ ያሲን ሙሀመድ አቡ ዩስራ [ሀፊዞሁሏህ] አል-መርሲይ",
        "teacher_ar": "الأستاذ ياسين محمد أبو يسرى المرسي حفظه الله",
        "telegramChannel": "https://t.me/yasinmohammed05",
        "githubRepo": f"https://github.com/{DEFAULT_GITHUB_REPO}",
        "hfRepo": hf_repo,
        "cdnBaseUrl": cdn_base,
        "totalLessons": len(metadata_rows),
        "totalDurationSec": total_sec,
        "totalDurationLabel": f"{total_hours}h {total_mins}m",
        "totalAudioSizeMB": round(total_bytes / (1024 * 1024), 2),
        "kitabPdf": {
            "remotePath": "pdfs/ad_da_wad_dawa.pdf",
            "originalFileName": pdf_info["originalFileName"] if pdf_info else "",
            "sizeBytes": pdf_info["sizeBytes"] if pdf_info else 0,
            "sizeMB": round(pdf_info["sizeBytes"] / (1024 * 1024), 2) if pdf_info else 0,
            "pages": 600,
        },
        "lessons": metadata_rows,
    }

    with open(os.path.join(export_dir, "catalog.json"), "w", encoding="utf-8") as f:
        json.dump(catalog_doc, f, ensure_ascii=False, indent=2)

    with open(os.path.join(export_dir, "metadata.jsonl"), "w", encoding="utf-8") as f:
        for row in metadata_rows:
            f.write(json.dumps(row, ensure_ascii=False) + "\n")

    gitattributes_content = (
        "*.ogg filter=lfs diff=lfs merge=lfs -text\n"
        "*.m4a filter=lfs diff=lfs merge=lfs -text\n"
        "*.mp3 filter=lfs diff=lfs merge=lfs -text\n"
        "*.pdf filter=lfs diff=lfs merge=lfs -text\n"
    )
    with open(os.path.join(export_dir, ".gitattributes"), "w", encoding="utf-8", newline="\n") as f:
        f.write(gitattributes_content)

    readme_content = f"""---
license: cc-by-4.0
task_categories:
- automatic-speech-recognition
- audio-classification
language:
- am
- ar
pretty_name: Ad-Da wad-Dawa (Part 1) - Ustaz Yasin Mohammed Abu Yusra
tags:
- islamic-lectures
- amharic
- arabic
- ad-da-wad-dawa
- ibn-al-qayyim
- audiofolder
---

# الداء والدواء (الجزء الأول) — አዳእ ወደዋእ (ክፍል 1)

Complete structured audio & Kitab archive for **Lessons 001–{len(metadata_rows)}** of **Ad-Da' wad-Dawa' (Al-Jawab Al-Kafi)** by **Imam Ibn Qayyim Al-Jawziyyah (رحمه الله)**, explained in Amharic by **Ustaz Yasin Mohammed Abu Yusra Al-Mersiy (حفظه الله)**.

- **Total Lessons**: {len(metadata_rows)} audio lessons (`{total_hours}h {total_mins}m`, `{round(total_bytes / (1024 * 1024 * 1024), 2)} GB`)
- **Kitab PDF**: `pdfs/ad_da_wad_dawa.pdf` (600 pages, `{round((pdf_info["sizeBytes"] if pdf_info else 0) / (1024 * 1024), 2)} MB`)
- **Structured Metadata**: `catalog.json` & `metadata.jsonl`
- **Source Channel**: https://t.me/yasinmohammed05
- **Companion Android App**: https://github.com/{DEFAULT_GITHUB_REPO}

## Directory Structure

```text
├── README.md
├── .gitattributes
├── catalog.json          # Full structured course & lesson manifest
├── metadata.jsonl        # Row-per-lesson dataset metadata
├── pdfs/
│   └── ad_da_wad_dawa.pdf
└── audio/
    ├── lesson_001.m4a
    ├── lesson_002.mp3
    ├── lesson_003.ogg
    └── ... (through lesson_{len(metadata_rows):03d})
```
"""
    with open(os.path.join(export_dir, "README.md"), "w", encoding="utf-8", newline="\n") as f:
        f.write(readme_content)

    print(
        f"Export complete in {export_dir}: {copied} copied, {skipped} already up-to-date | "
        f"{len(metadata_rows)} lessons ({total_hours}h {total_mins}m, {round(total_bytes/(1024*1024), 1)} MB)"
    )
    return export_dir, catalog_doc


def upload_to_huggingface(export_dir, hf_repo, token):
    try:
        from huggingface_hub import HfApi
    except ImportError:
        print("Error: huggingface_hub not installed. Install with: pip install huggingface_hub")
        raise SystemExit(1)

    if not token:
        print("Error: Missing Hugging Face write token. Pass --token hf_xxx or set HF_TOKEN env var.")
        raise SystemExit(1)

    api = HfApi(token=token)
    api.create_repo(repo_id=hf_repo, repo_type="dataset", private=False, exist_ok=True)
    cdn_url = f"https://huggingface.co/datasets/{hf_repo}/resolve/main"

    try:
        existing = set(api.list_repo_files(repo_id=hf_repo, repo_type="dataset"))
    except Exception:
        existing = set()

    pending = []
    for root_file in ["README.md", ".gitattributes", "catalog.json", "metadata.jsonl"]:
        fp = os.path.join(export_dir, root_file)
        if os.path.isfile(fp):
            pending.append((fp, root_file, os.path.getsize(fp)))

    for sub in ["pdfs", "audio"]:
        sub_dir = os.path.join(export_dir, sub)
        if not os.path.isdir(sub_dir):
            continue
        sub_items = []
        for fn in sorted(os.listdir(sub_dir)):
            fp = os.path.join(sub_dir, fn)
            rel = f"{sub}/{fn}"
            if os.path.isfile(fp) and rel not in existing:
                sub_items.append((fp, rel, os.path.getsize(fp)))
        sub_items.sort(key=lambda x: (x[2], x[1]))
        pending.extend(sub_items)

    total = len(pending)
    print(f"Uploading to {hf_repo} | already remote: {len(existing)} | uploading: {total}")
    for idx, (fp, rel, sz) in enumerate(pending, 1):
        for attempt in range(1, 4):
            try:
                api.upload_file(
                    path_or_fileobj=fp,
                    path_in_repo=rel,
                    repo_id=hf_repo,
                    repo_type="dataset",
                    token=token,
                )
                print(f"[{idx}/{total}] OK  {rel} ({sz / 1048576:.1f} MB)", flush=True)
                break
            except Exception as exc:
                if attempt >= 3:
                    print(f"[{idx}/{total}] FAIL {rel}: {exc}", flush=True)
                    raise SystemExit(1)
                print(f"[{idx}/{total}] retry {attempt} for {rel}: {exc}", flush=True)
                time.sleep(5 * attempt)

    print(f"\nDONE! Public CDN base URL: {cdn_url}")


def main():
    parser = argparse.ArgumentParser(description="Build structured Hugging Face dataset and app catalog")
    parser.add_argument("--source-dir", default=DEFAULT_SOURCE_DIR, help="Path to Telegram export directory")
    parser.add_argument("--hf-repo", default=DEFAULT_HF_REPO, help="Hugging Face dataset repo ID")
    parser.add_argument("--export-only", action="store_true", help="Only export files and catalog locally")
    parser.add_argument("--upload", action="store_true", help="Upload exported dataset to Hugging Face")
    parser.add_argument("--token", default="", help="Hugging Face write token (or HF_TOKEN env var)")
    parser.add_argument("--skip-hash", action="store_true", help="Skip SHA-256 computation")
    args = parser.parse_args()

    project_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    export_dir, _ = build_export_and_catalog(
        project_root,
        args.source_dir,
        args.hf_repo,
        compute_hashes=not args.skip_hash,
    )

    if args.upload and not args.export_only:
        token = args.token or os.environ.get("HF_TOKEN", "")
        upload_to_huggingface(export_dir, args.hf_repo, token)


if __name__ == "__main__":
    main()
