// Vercel serverless function: /api/tafsir?ed=bn-tafsir-abu-bakr-zakaria&key=55:77
// The server asks the tafsir sources, so the visitor's browser or network cannot block them (no CORS problem).
// It only passes the text on. Nothing is rewritten or added. Only the editions listed below are allowed.
const ED = {
  "bn-tafsir-abu-bakr-zakaria": 166,
  "bn-tafsir-ahsanul-bayaan": 165,
  "bn-tafseer-ibn-e-kaseer": 164,
  "bn-tafisr-fathul-majid": 381,
  "bengali-mokhtasar": 0
};

async function get(url) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), 6000);
  try {
    const r = await fetch(url, { signal: c.signal, headers: { accept: "application/json" } });
    if (!r.ok) throw new Error(String(r.status));
    return await r.json();
  } finally { clearTimeout(t); }
}

function pick(j) {
  return (j && ((j.tafsir && j.tafsir.text) || (j.tafsirs && j.tafsirs[0] && j.tafsirs[0].text) || j.text)) || "";
}

module.exports = async (req, res) => {
  const ed = String((req.query && req.query.ed) || "");
  const m = /^(\d{1,3}):(\d{1,3})$/.exec(String((req.query && req.query.key) || ""));
  if (!(ed in ED) || !m) { res.status(400).json({ error: "bad request" }); return; }
  const id = ED[ed], s = m[1], a = m[2];
  const urls = [];
  if (id) urls.push(
    "https://api.quran.com/api/v4/tafsirs/" + id + "/by_ayah/" + s + ":" + a,
    "https://api.qurancdn.com/api/qdc/tafsirs/" + id + "/by_ayah/" + s + ":" + a
  );
  urls.push(
    "https://raw.githubusercontent.com/spa5k/tafsir_api/main/tafsir/" + ed + "/" + s + "/" + a + ".json",
    "https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@main/tafsir/" + ed + "/" + s + "/" + a + ".json"
  );
  for (const u of urls) {
    try {
      const text = String(pick(await get(u))).trim();
      if (text.length > 20) {
        res.setHeader("Cache-Control", "public, s-maxage=604800, stale-while-revalidate=86400");
        res.status(200).json({ text });
        return;
      }
    } catch (e) { /* try the next source */ }
  }
  res.status(404).json({ error: "not found" });
};
