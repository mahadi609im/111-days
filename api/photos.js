// Vercel serverless function: /api/photos?topic=islam&n=0
// Gets topic-matched photos from Pixabay. The API key stays on the server (env var PIXABAY_API_KEY),
// so visitors never see it. The answer has the same shape the Learn page already uses.
//
// Pixabay rules this file follows:
// - Requests are cached (s-maxage) so the API limit of 100 requests per minute is never a problem.
// - Image links are valid for 24 hours, so a saved answer is never served for longer than 22 hours.
// - The Learn page shows "Pixabay" and the photographer's name next to every photo.
// One search for each caption on the Learn page, in the same order as the captions (PHCAP in index.html).
// "need" is a list of word groups. A photo is used only if its tags contain at least one word from EVERY group,
// so a photo under "drink water" really is about drinking, not just any water.
const TOPICS = {
  islam: [
    { q: "muslim praying", need: [["pray", "praying", "prayer", "dua", "worship"]] },
    { q: "prayer beads", need: [["beads", "tasbih", "misbaha", "rosary"]] },
    { q: "mosque sunrise", need: [["mosque", "minaret", "masjid"], ["sunrise", "dawn", "morning", "sunset", "sky"]] },
    { q: "crescent moon mosque night", need: [["moon", "crescent"], ["mosque", "minaret", "night", "islam"]] }
  ],
  career: [
    { q: "checklist to do list", need: [["checklist", "list", "to do", "task", "tasks", "planner"]] },
    { q: "student studying", need: [["student", "studying", "study", "learning", "reading"]] },
    { q: "working on laptop", need: [["laptop", "computer", "working", "work"]] },
    { q: "writing plan notebook", need: [["writing", "write", "notebook", "planner", "planning", "plan"], ["pen", "notebook", "paper", "writing", "planner"]] }
  ],
  health: [
    { q: "drinking water", need: [["drinking", "drink", "drinks"], ["water"]] },
    { q: "jogging exercise outdoors", need: [["jogging", "running", "runner", "exercise", "workout", "fitness"]] },
    { q: "walking in nature", need: [["walking", "walk", "hiking", "hike", "stroll"]] },
    { q: "healthy meal", need: [["healthy", "salad", "breakfast", "meal", "vegetables"], ["food", "meal", "salad", "breakfast", "vegetables", "fruit"]] }
  ],
  life: [
    { q: "sunrise morning", need: [["sunrise", "morning", "dawn"]] },
    { q: "stairs steps", need: [["stairs", "steps", "staircase", "step", "climbing"]] },
    { q: "happy sunny day", need: [["happy", "sunshine", "sunny", "joy", "smile", "smiling"]] },
    { q: "river flowing", need: [["river", "stream", "creek", "waterfall", "flowing"]] }
  ],
  ayah: [
    { q: "reading quran", need: [["quran", "koran"]] },
    { q: "mosque interior", need: [["mosque", "masjid"], ["interior", "inside", "prayer", "carpet", "architecture", "dome"]] },
    { q: "quran holy book", need: [["quran", "koran"]] }
  ],
  hadith: [
    { q: "masjid nabawi madinah", need: [["madinah", "medina", "nabawi", "mosque", "masjid"]] },
    { q: "prayer rug", need: [["rug", "mat", "carpet", "prayer"]] },
    { q: "reading book", need: [["reading", "book", "books", "read"]] }
  ]
};

// true when the tags contain a word from every group (whole words only)
const fits = (tags, need) => {
  const text = " " + String(tags || "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ") + " ";
  return need.every((group) => group.some((w) => text.includes(" " + w + " ")));
};

const PLACEHOLDER = "#1b2433"; // Pixabay gives no average colour, so photos wait on a calm dark box

module.exports = async (req, res) => {
  const key = process.env.PIXABAY_API_KEY;
  const topic = String(req.query.topic || "");
  const list = Object.prototype.hasOwnProperty.call(TOPICS, topic) ? TOPICS[topic] : null;
  if (!list) return res.status(400).json({ error: "bad_topic" });
  if (!key) return res.status(503).json({ error: "no_key" });

  const n = Math.max(0, parseInt(req.query.n, 10) || 0);
  const pick = list[n % list.length];
  const q = pick.q;
  const page = Math.min(Math.floor(n / list.length) + 1, 5); // a bigger n gives the next page of the same search
  const url = "https://pixabay.com/api/?" + new URLSearchParams({
    key,
    q,
    image_type: "photo",
    orientation: "horizontal",
    safesearch: "true",
    order: "popular",
    per_page: "100",
    page: String(page)
  });

  const timer = new AbortController();
  const stop = setTimeout(() => timer.abort(), 8000);
  try {
    const r = await fetch(url, { signal: timer.signal });
    if (!r.ok) return res.status(502).json({ error: "pixabay_" + r.status });
    const j = await r.json();
    const photos = (j.hits || []).filter((p) => fits(p.tags, pick.need)).slice(0, 30).map((p) => ({
      id: p.id,
      // webformatURL (640 px wide) is the link Pixabay promises to work, so it is used as it is
      src: p.webformatURL || p.largeImageURL,
      w: p.imageWidth,
      h: p.imageHeight,
      c: PLACEHOLDER,
      alt: (p.tags || q).split(",").slice(0, 4).join(",").trim(),
      photographer: p.user,
      url: p.pageURL
    })).filter((p) => p.src && p.w && p.h);
    // links last 24 hours: serve the saved answer for 18 hours, then for up to 4 more hours while a fresh one
    // is fetched quietly in the background (so visitors do not wait for Pixabay). 18 + 4 = 22 hours, under 24.
    res.setHeader("Cache-Control", "public, s-maxage=64800, stale-while-revalidate=14400");
    return res.status(200).json({ photos });
  } catch (e) {
    return res.status(502).json({ error: "fetch_failed" });
  } finally {
    clearTimeout(stop);
  }
};
