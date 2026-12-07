# አዳእ ወደዋእ (ክፍል 1) — الداء والدواء (الجزء الأول)

Expo (React Native) mobile application built for the **Ad-Da' wad-Dawa' (Part 1, Lessons 01–130)** dars series taught by **Ustaz Yasin Mohammed Abu Yusra Al-Mersiy (`@yasinmohammed05`)**, authored by **Imam Ibn Qayyim Al-Jawziyyah (رحمه الله)**.

## Key Features
- **Bundled 100% Offline Kitab PDF (600 Pages)**: The complete `20.8 MB` Arabic PDF (`الداء والدواء - ت. أسامة العتيبي`) is packaged inside the APK with a built-in native Android offline vertical page reader (`Paper`, `Sepia`, `Night` palettes, `1.0x–1.8x` zoom, instant page jump `1–600`), plus external PDF open & share.
- **130 Audio Lessons (`83h 26m` / `1.85 GB`)**: Stream lessons online from Hugging Face (`Mobile101le/ad-da-wad-dawa-media`) or download individual lessons / batch download all remaining lessons for **100% offline playback**.
- **Full Audio Learning Suite**: Background playback with lock-screen controls, persistent mini-player, full-screen player with interactive tap+drag scrubber, `-15s` / `+15s` skip, `0.75x`–`2.0x` playback speed, sleep timer, auto-play next, resume position per lesson, completion tracking, favorites, and search/filters.
- **Remote Config & Future Lesson Sync**: Reads `media_config.json` and `catalog_updates.json` from `Abduworabe/yasinmohammed05` so future lessons (`131+`) or CDN updates can be pushed without forcing a full app reinstall.
- **Trilingual UI**: Amharic (`አማርኛ`), Arabic (`العربية` with full RTL), and English (`EN`), plus Light/Dark themes and Compact/Normal/Large text scaling.

## 1. Hugging Face Dataset (`Mobile101le/ad-da-wad-dawa-media`)

All 130 audio files (`lesson_001.m4a` ... `lesson_130.m4a`) are hosted publicly at the root of `https://huggingface.co/datasets/Mobile101le/ad-da-wad-dawa-media` (`.../resolve/main/lesson_001.m4a`), while the 600-page Kitab PDF is bundled 100% offline inside the app at `assets/kitab/kitab.pdf`.

If adding or syncing additional files from `hf_dataset_export/`:

```powershell
.\UPLOAD_TO_HF.ps1 -Token "hf_YOUR_WRITE_TOKEN"
```

Or directly via Python:

```powershell
python scripts/prepare_and_upload_hf.py --upload --hf-repo Mobile101le/ad-da-wad-dawa-media --token hf_YOUR_WRITE_TOKEN
```

## 2. Push App Code to GitHub (`Abduworabe/yasinmohammed05`)

`hf_dataset_export/` is automatically excluded via `.gitignore` so the GitHub repository stays compact (~21 MB including `assets/kitab/kitab.pdf`):

```powershell
git init
git branch -M main
git remote add origin https://github.com/Abduworabe/yasinmohammed05.git
git add .
git commit -m "Add Ad-Da wad-Dawa (Part 1) Expo app and APK release workflow"
git push -u origin main
```

Once pushed to `main`, GitHub Actions (`.github/workflows/build-apk.yml`) automatically runs ESLint, `npx expo prebuild --platform android`, builds the release APK, and publishes it to **GitHub Releases**.
