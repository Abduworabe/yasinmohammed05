import lessonsData from './lessonsData.json';

export const COURSE = {
  id: 'ad_da_wad_dawa_part1',
  title_am: 'አዳእ ወደዋእ (ክፍል 1)',
  title_ar: 'الداء والدواء (الجزء الأول)',
  title_en: "Ad-Da' wad-Dawa' (Part 1)",
  shortTitle_am: 'አዳእ ወደዋእ • ክፍል 1',
  shortTitle_ar: 'الداء والدواء • ١',
  shortTitle_en: "Ad-Da' wad-Dawa' • Pt 1",
  subtitle_am: 'አል-ጀዋቡል ካፊ ሊመን ሰአለ ዐኒ-ደዋኢ-ሻፊ (ክፍል 01–130)',
  subtitle_ar: 'الجواب الكافي لمن سأل عن الدواء الشافي (الدروس 01–130)',
  subtitle_en: 'The Disease & The Cure (Lessons 01–130)',
  author_am: 'ኢማም ኢብኑል ቀዩም አል-ጀውዚያህ [ረሒመሁሏህ]',
  author_ar: 'الإمام ابن قيم الجوزية رحمه الله',
  author_en: 'Imam Ibn Qayyim Al-Jawziyyah (Rahimahullah)',
  ustaz_am: 'ኡስታዝ ያሲን ሙሀመድ አቡ ዩስራ [ሀፊዞሁሏህ] አል-መርሲይ',
  ustaz_ar: 'الأستاذ ياسين محمد أبو يسرى المرسي حفظه الله',
  ustaz_en: 'Ustaz Yasin Mohammed Abu Yusra Al-Mersiy',
  description_am:
    'የኢማም ኢብኑል ቀዩም ታላቅ ኪታብ «አዳእ ወደዋእ (አል-ጀዋቡል ካፊ)» ክፍል 1 — 130 ተከታታይ የድምፅ ደርሶች (83 ሰዓት ከ26 ደቂቃ) ከሙሉ 600 ገጽ PDF ኪታብ ጋር። ኪታቡ ያለ ኢንተርኔት (Offline) በአፑ ውስጥ የተካተተ ሲሆን ደርሶችን በቀጥታ ማዳመጥ ወይም አውርደው ያለ ኢንተርኔት መከታተል ይችላሉ።',
  description_ar:
    'الشرح الصوتي الكامل لكتاب «الداء والدواء — الجواب الكافي» للإمام ابن القيم (الجزء الأول: 130 درساً، 83 ساعة و26 دقيقة) مع نسخة PDF كاملة للكتاب (600 صفحة) مدمجة للعمل بدون إنترنت، وإمكانية البث أو تنزيل الدروس للاستماع دون نت.',
  description_en:
    "Complete Part 1 audio series of Imam Ibn al-Qayyim's Ad-Da' wad-Dawa' (130 lessons, 83h 26m) taught by Ustaz Yasin Mohammed Abu Yusra, with the full 600-page Arabic Kitab PDF bundled offline and stream/offline audio download support.",
  pdfPages: 600,
  pdfSizeMB: 20.8,
  totalDurationLabel: '83h 26m',
  totalAudioSizeLabel: '1.85 GB',
  telegramChannel: 'https://t.me/yasinmohammed05',
  telegramHandle: '@yasinmohammed05',
  githubRepoUrl: 'https://github.com/Abduworabe/yasinmohammed05',
  hfDatasetUrl: 'https://huggingface.co/datasets/Mobile101le/ad-da-wad-dawa-media',
  palette: {
    primary: '#059669',
    primaryDark: '#022C22',
    primarySoft: '#D1FAE5',
    accent: '#F59E0B',
    splashBg: '#022C22',
  },
  coverImage: require('../../assets/cover.png'),
  pdfAsset: require('../../assets/kitab/kitab.pdf'),
};

export const LESSONS = lessonsData;
