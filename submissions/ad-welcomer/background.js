// Ad Welcomer — background worker. Asks Gemini for creepily personal parody ads.

chrome.runtime.onMessage.addListener((msg, _sender, send) => {
  if (!msg || msg.type !== 'aw-ai') return;
  (async () => {
    try {
      const { aw } = await chrome.storage.local.get('aw');
      const key = (aw && aw.aiKey || '').trim();
      if (!key) return send({ ok: false, reason: 'no-key' });
      const model = ((aw && aw.aiModel) || 'gemini-2.5-flash').trim();
      const c = msg.ctx || {};

      const prompt = `You write ads for "Ad Welcomer", a satire browser extension built for a student hackathon (track: "Most Inconvenient").
The user is currently viewing this page:
Search query: ${c.q || '(none)'}
Title: ${c.title || ''}
Site: ${c.url || ''}
Snippet: ${(c.text || '').slice(0, 600)}

Write 4 fake, absurd, hyper-targeted parody ads about EXACTLY what they are viewing or searching.
They should feel creepily personal ("we know what you're doing at this hour") but stay harmless, PG-13 and kind.
Rules: invent fake brand names (never real brands), no slurs, no politics, no religion jokes.
Audience: Pakistani university students; light Roman-Urdu desi humor is welcome but keep most text in English.
Return ONLY a JSON array of 4 objects with keys:
brand (invented brand), headline (max 8 words), body (max 22 words), cta (button text, max 4 words), emoji (one emoji).`;

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: { temperature: 1.1, responseMimeType: 'application/json' }
          })
        }
      );
      if (!res.ok) return send({ ok: false, reason: 'HTTP ' + res.status });
      const data = await res.json();
      const text = (data?.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('') || '[]';
      let ads = JSON.parse(text.replace(/^\s*```(?:json)?/i, '').replace(/```\s*$/, '').trim());
      if (!Array.isArray(ads)) ads = ads.ads || [];
      ads = ads
        .filter(a => a && a.headline)
        .map(a => ({
          brand: String(a.brand || 'Sponsored').slice(0, 40),
          headline: String(a.headline).slice(0, 90),
          body: String(a.body || '').slice(0, 180),
          cta: String(a.cta || 'Click now').slice(0, 30),
          emoji: String(a.emoji || '🎯').slice(0, 4)
        }));
      send({ ok: true, ads });
    } catch (e) {
      send({ ok: false, reason: String(e && e.message || e) });
    }
  })();
  return true; // async response
});
