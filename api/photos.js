// Vercel serverless function: /api/photos?topic=islam&n=0
// Gets topic-matched photos from Pixabay. The API key stays on the server (env var PIXABAY_API_KEY),
// so visitors never see it. The answer has the same shape the Learn page already uses.
//
// Pixabay rules this file follows:
// - Requests are cached (s-maxage) so the API limit of 100 requests per minute is never a problem.
// - Image links are valid for 24 hours, so the cache is kept just under 24 hours and never served stale.
// - The Learn page shows "Pixabay" and the photographer's name next to every photo.
const TOPICS = {
  islam:  ["mosque architecture", "islamic geometric pattern", "quran book", "crescent moon night", "prayer beads"],
  career: ["workspace desk", "open book study", "laptop notebook", "city morning", "library shelves"],
  health: ["healthy food", "morning walk nature", "glass of water", "fruit bowl", "forest trail"],
  life:   ["sunrise", "mountain path", "ocean calm", "rain window", "forest light"],
  ayah:   ["quran", "mosque dome", "night sky stars", "sunset sky"],
  hadith: ["mosque minaret", "open book", "olive tree", "desert dunes"]
};

const PLACEHOLDER = "#1b2433"; // Pixabay gives no average colour, so photos wait on a calm dark box

module.exports = async (req, res) => {
  const key = process.env.PIXABAY_API_KEY;
  const topic = String(req.query.topic || "");
  const list = Object.prototype.hasOwnProperty.call(TOPICS, topic) ? TOPICS[topic] : null;
  if (!list) return res.status(400).json({ error: "bad_topic" });
  if (!key) return res.status(503).json({ error: "no_key" });

  const n = Math.max(0, parseInt(req.query.n, 10) || 0);
  const q = list[n % list.length];
  const url = "https://pixabay.com/api/?" + new URLSearchParams({
    key,
    q,
    image_type: "photo",
    orientation: "horizontal",
    safesearch: "true",
    order: "popular",
    per_page: "30"
  });

  const timer = new AbortController();
  const stop = setTimeout(() => timer.abort(), 8000);
  try {
    const r = await fetch(url, { signal: timer.signal });
    if (!r.ok) return res.status(502).json({ error: "pixabay_" + r.status });
    const j = await r.json();
    const photos = (j.hits || []).map((p) => ({
      id: p.id,
      // webformatURL is 640 px wide; "_960" is the same photo in a sharper size for phone screens
      src: p.webformatURL ? p.webformatURL.replace("_640", "_960") : p.largeImageURL,
      w: p.imageWidth,
      h: p.imageHeight,
      c: PLACEHOLDER,
      alt: p.tags || q,
      photographer: p.user,
      url: p.pageURL
    })).filter((p) => p.src && p.w && p.h);
    // links last 24 hours, so keep the answer for 20 hours and do not reuse it after that
    res.setHeader("Cache-Control", "public, s-maxage=72000, max-age=3600");
    return res.status(200).json({ photos });
  } catch (e) {
    return res.status(502).json({ error: "fetch_failed" });
  } finally {
    clearTimeout(stop);
  }
};
