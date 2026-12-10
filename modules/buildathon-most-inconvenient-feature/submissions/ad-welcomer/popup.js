const DEFAULTS = { enabled: true, intensity: 2, desi: true, jingles: true, aiKey: '', aiModel: 'gemini-2.5-flash' };
const NAMES = { 1: 'Mild', 2: 'Times Square', 3: 'Free Mobile Game', 4: 'Pakistani Drama Break' };
const $ = id => document.getElementById(id);
let S = { ...DEFAULTS };
let saying = false;

chrome.storage.local.get(['aw', 'awTotal'], r => {
  S = { ...DEFAULTS, ...(r.aw || {}) };
  $('total').textContent = r.awTotal || 0;
  render();
});

function render() {
  $('enabled').checked = S.enabled;
  $('intensity').value = S.intensity;
  $('lvlName').textContent = NAMES[S.intensity];
  $('desi').checked = S.desi;
  $('jingles').checked = S.jingles;
  $('aiKey').value = S.aiKey;
  $('aiModel').value = S.aiModel;
}
const save = cb => chrome.storage.local.set({ aw: S }, cb);

$('intensity').oninput = e => { $('lvlName').textContent = NAMES[e.target.value]; };
$('intensity').onchange = e => { S.intensity = +e.target.value; save(); };
$('desi').onchange = e => { S.desi = e.target.checked; save(); };
$('jingles').onchange = e => { S.jingles = e.target.checked; save(); };
$('aiKey').onchange = e => { S.aiKey = e.target.value.trim(); save(); };
$('aiModel').onchange = e => { S.aiModel = e.target.value.trim() || DEFAULTS.aiModel; save(); };

// Turning ads OFF requires watching a mandatory farewell ad.
$('enabled').onchange = e => {
  if (e.target.checked) { S.enabled = true; save(); return; }
  e.target.checked = true;
  if (saying) return;
  saying = true;
  const f = $('farewell');
  f.hidden = false;
  const lines = ['Are you sure? 🥺', 'The ads will miss you.', 'Think of the influencers.', 'A pop-up somewhere just cried.', 'Your cookies are packing their bags.', 'Mandatory farewell ad playing…'];
  let c = 10;
  const tick = () => {
    if (c <= 0) {
      S.enabled = false; save();
      $('enabled').checked = false;
      f.innerHTML = 'Ads disabled. 😢<br>They will be waiting for you.';
      saying = false;
      return;
    }
    f.innerHTML = `<b>📺 Mandatory farewell ad</b><br>${lines[c % lines.length]}<br>Disabling in <b>${c}</b>…`;
    c--;
    setTimeout(tick, 1000);
  };
  tick();
};

$('test').onclick = () => {
  S.aiKey = $('aiKey').value.trim();
  S.aiModel = $('aiModel').value.trim() || DEFAULTS.aiModel;
  $('testOut').textContent = 'Asking Gemini…';
  save(() => {
    chrome.runtime.sendMessage(
      { type: 'aw-ai', ctx: { q: 'how to pass exams without studying', title: 'Google Search', url: 'google.com/search', text: '' } },
      r => {
        if (r && r.ok && r.ads && r.ads.length) {
          const a = r.ads[0];
          $('testOut').textContent = `${a.emoji} ${a.brand}: ${a.headline}. ${a.body}`;
        } else {
          $('testOut').textContent = 'Failed: ' + ((r && r.reason) || (chrome.runtime.lastError && chrome.runtime.lastError.message) || 'unknown');
        }
      }
    );
  });
};
