// Ad Welcomer — content script. Every ad deserves to be seen.
(() => {
  'use strict';
  if (window.top !== window || window.__adWelcomerLoaded) return;
  window.__adWelcomerLoaded = true;

  const DEFAULTS = { enabled: true, intensity: 2, desi: true, jingles: true, aiKey: '', aiModel: 'gemini-2.5-flash' };
  const LEVELS = {
    1: { name: 'Mild', popupEvery: 40000, inlineEvery: 5, interstitials: 1, cursor: false, scrollTax: false, keystroke: 20, cookieMax: 3, drama: false },
    2: { name: 'Times Square', popupEvery: 18000, inlineEvery: 3, interstitials: 2, cursor: true, scrollTax: false, keystroke: 12, cookieMax: 5, drama: false },
    3: { name: 'Free Mobile Game', popupEvery: 8000, inlineEvery: 2, interstitials: 3, cursor: true, scrollTax: true, keystroke: 7, cookieMax: 8, drama: false },
    4: { name: 'Pakistani Drama Break', popupEvery: 12000, inlineEvery: 2, interstitials: 3, cursor: true, scrollTax: true, keystroke: 6, cookieMax: 8, drama: true }
  };
  const ext = (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) ? chrome : null;

  // ------------------------------------------------------------------ ADS
  const GLOBAL_ADS = [
    { brand: 'Download More RAM', headline: 'Your PC is slow. Fix it in 1 click.', body: '16 GB of RAM, delivered over Wi-Fi. 4.9 stars from 3 people who are definitely not us.', cta: 'Download RAM', emoji: '💾' },
    { brand: 'Hot Singles In Your RAM', headline: '3 unused variables near you!', body: 'They are lonely, declared, and never called. Garbage collector arrives in 5 minutes.', cta: 'Meet them', emoji: '💘' },
    { brand: 'Doctors HATE Him', headline: 'Local man centers a div', body: 'Using ONE weird trick. CSS experts furious. Stack Overflow in shambles.', cta: 'Learn the trick', emoji: '🩺' },
    { brand: 'VirusScan Totally Pro', headline: 'WARNING: 47 viruses detected!', body: 'Click here to get 48. Collect all 50 for a free mystery virus.', cta: 'Scan now', emoji: '🦠' },
    { brand: 'SleepCoin', headline: 'Mine crypto while you sleep', body: 'Electricity bill not included. Sleep not included. Coin not included.', cta: 'Invest life savings', emoji: '🪙' },
    { brand: 'Bottled Cloud Co.', headline: 'Water, but pre-rained', body: 'Hand-picked from clouds by certified cloud pickers. Now 0% water.', cta: 'Sip the sky', emoji: '☁️' },
    { brand: 'Humble Brag Pro', headline: 'Thrilled & humbled to announce…', body: 'AI that writes LinkedIn posts about eating breakfast. "Agreeing to toast taught me leadership."', cta: 'Be humbled', emoji: '🤝' },
    { brand: 'PhD in 3 Minutes', headline: 'Become Dr. You today', body: 'Thesis optional. Viva skipped. Certificate printed on real A4 paper.', cta: 'Graduate now', emoji: '🎓' },
    { brand: 'GymPass Infinity', headline: 'Pay monthly. Never come.', body: 'Our business model depends on you. We believe in you not believing in you.', cta: 'Join (and leave)', emoji: '🏋️' },
    { brand: 'Learn Python 24h', headline: 'Master Python in 24 hours', body: 'Forget it in 25. Includes lifetime access to a course you will never open.', cta: 'Enroll', emoji: '🐍' },
    { brand: 'Pull The Pin!', headline: '99% FAIL this level!', body: 'Only a GENIUS can save him. Gameplay not shown in actual game.', cta: 'Play (you won\'t)', emoji: '📌' },
    { brand: 'Free Phone*', headline: 'Claim your FREE phone!', body: '*Phone not included. *Free not included. *Claim not included.', cta: 'Claim nothing', emoji: '📱' },
    { brand: 'Insurance² ', headline: 'Insurance for your insurance', body: 'What if your insurance gets sick? Do not let it face life alone.', cta: 'Protect it', emoji: '🛡️' },
    { brand: 'Salad Joy™', headline: 'Why is this woman laughing?', body: 'At a salad. Alone. Find out what she knows. Stock photo licensing included.', cta: 'Laugh at salad', emoji: '🥗' },
    { brand: 'AI Toaster 9000', headline: 'Now with AI', body: 'It asks how your day was. Then burns the toast anyway. Emotionally.', cta: 'Pre-order', emoji: '🍞' },
    { brand: 'Procrastinate+', headline: 'Do it tomorrow. Premium.', body: 'Unlock unlimited "5 more minutes". Family plan lets your whole house miss deadlines.', cta: 'Start later', emoji: '⏳' },
    { brand: 'Air Fryer for Air', headline: 'Crispy air in 4 minutes', body: 'You have been eating raw air your whole life. Disgusting. Upgrade today.', cta: 'Fry the air', emoji: '🌬️' },
    { brand: 'Ctrl+Z Insurance', headline: 'Undo life decisions', body: 'Works on everything except that text you sent at 2 AM.', cta: 'Undo now', emoji: '↩️' },
    { brand: 'Startup Ideas Inc.', headline: 'Uber but for Uber', body: 'Raise $10M before you explain what it does. Explanation sold separately.', cta: 'Disrupt', emoji: '🚀' },
    { brand: 'Wi-Fi Booster Stone', headline: 'Rub this rock. Get 5G.', body: 'Ancient technology. Ancient support. Ancient refund policy.', cta: 'Rub rock', emoji: '🪨' },
    { brand: 'Cloud Couch', headline: 'Sit on a cloud. Literally.', body: 'Now with 5% less falling. Gravity complaints forwarded to Newton.', cta: 'Sit down', emoji: '🛋️' },
    { brand: 'Meeting.exe', headline: 'This could have been an email', body: 'We turn your emails into 2-hour meetings. Productivity guaranteed to feel productive.', cta: 'Schedule', emoji: '📅' }
  ];
  const DESI_ADS = [
    { brand: 'Mubarak Ho!', headline: 'Aap ne Rs. 50,000 jeet liye!', body: 'Bas apna PIN, CNIC, ammi ka naam aur dil ka raaz bhejein. 100% genuine.', cta: 'Inaam lein', emoji: '🎊' },
    { brand: 'Aunty Rishta Bureau', headline: 'Rishta chahiye? Call now!', body: 'Engineer, gora, 6 feet, own house, no friends. Bas "thora sa" dowry free.', cta: 'Aunty ko call', emoji: '💍' },
    { brand: 'Bijli Bachao Scheme', headline: 'Bill aadha karein!', body: 'Tareeqa: bijli band kar dein. WAPDA hates this one simple trick.', cta: 'Seekhein', emoji: '💡' },
    { brand: 'Hakeem Sahab', headline: 'Har marz ka ilaaj', body: 'Exams, heartbreak, Monday, relative grading. Sab ka ek hi nuskha: joshanda.', cta: 'Nuskha lein', emoji: '🌿' },
    { brand: 'Chacha Pakoray', headline: 'Load shedding mein bhi garam', body: 'Fried in oil older than your university. Chutney bilkul free (bas pehli baar).', cta: 'Order now', emoji: '🍤' },
    { brand: 'Career Path Franchise', headline: 'Engineering ke baad kya?', body: 'MBA. Phir CSS. Phir shawarma stall. Skip the middle steps — join our franchise!', cta: 'Stall book karein', emoji: '🌯' },
    { brand: 'Ammi Chappal Express', headline: 'Delivery in 0.3 seconds', body: 'Accuracy 100%. Range: any room in the house. Returns not accepted.', cta: 'Track order', emoji: '🩴' },
    { brand: 'Royal Shaadi Hall', headline: '"Bas chhota sa function"', body: 'Dholki, Mayun, Mehndi, Barat, Walima, Valima part 2. 1,400 guests minimum.', cta: 'Book 6 days', emoji: '💒' },
    { brand: 'Sir Ki Academy', headline: 'Admissions open: Class 1 to PhD', body: 'Sir khud bhi abhi parh rahe hain. Free WiFi (password: pehle fees).', cta: 'Admission lein', emoji: '📚' },
    { brand: 'Chai Wala Premium', headline: 'Doodh patti, extra emotions', body: 'Kadak. Meethi. Overthinking ke saath free. 4 AM tak open.', cta: 'Ek cup', emoji: '☕' },
    { brand: 'Sharma Ji Ka Beta', headline: 'He got a job at Google', body: 'What are YOU doing? Our course turns you into the cousin everyone is compared to.', cta: 'Become him', emoji: '👨‍💼' },
    { brand: 'UPS Bhai', headline: 'Light gayi? Hum hain na.', body: 'Battery backup: 12 minutes. Noise: 140 dB. Guarantee: verbal.', cta: 'Lagwayein', emoji: '🔋' }
  ];
  const GRADS = [
    'linear-gradient(135deg,#ff0080,#ff8c00)', 'linear-gradient(135deg,#7928ca,#ff0080)',
    'linear-gradient(135deg,#00c6ff,#0072ff)', 'linear-gradient(135deg,#f7971e,#e1306c)',
    'linear-gradient(135deg,#11998e,#38ef7d)', 'linear-gradient(135deg,#fc466b,#3f5efb)',
    'linear-gradient(135deg,#ee0979,#ff6a00)', 'linear-gradient(135deg,#8e2de2,#4a00e0)',
    'linear-gradient(135deg,#00b09b,#96c93d)', 'linear-gradient(135deg,#e52d27,#b31217)'
  ];

  // ------------------------------------------------------------------ STATE
  let S = { ...DEFAULTS };
  let L = LEVELS[2];
  let started = false, adsShown = 0, aiAds = [], openPopups = 0, cookieCount = 0, keys = 0;
  let paraCount = 0, gCount = 1, topicName = '', inlineN = 0;
  let host = null, root = null, toastsEl = null, badge = null, observer = null;
  let timers = [], seen = new WeakSet();

  const rand = a => a[Math.floor(Math.random() * a.length)];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const every = (ms, fn) => { const id = setInterval(() => started && fn(), ms); timers.push(id); return id; };
  const later = (ms, fn) => { const id = setTimeout(() => started && fn(), ms); timers.push(id); return id; };
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  function pool() {
    let p = GLOBAL_ADS.slice();
    if (S.desi) p = p.concat(DESI_ADS);
    if (aiAds.length) p = p.concat(aiAds, aiAds, aiAds); // AI ads get triple weight
    return p;
  }
  const pickAd = () => rand(pool());

  let pending = 0;
  function countAd(n = 1) { adsShown += n; pending += n; updateBadge(); }
  setInterval(() => {
    if (!pending || !ext) return;
    const n = pending; pending = 0;
    try { ext.storage.local.get('awTotal', r => { try { ext.storage.local.set({ awTotal: ((r && r.awTotal) || 0) + n }); } catch (e) {} }); } catch (e) {}
  }, 4000);

  // ------------------------------------------------------------------ CSS
  const CSS = `
:host{all:initial}
*{box-sizing:border-box}
.card{position:relative;overflow:hidden;border-radius:12px;box-shadow:0 10px 30px rgba(0,0,0,.35);text-align:left}
.fmt-grad{display:flex;align-items:center;gap:12px;padding:16px 16px 18px;border-radius:14px;color:#fff;box-shadow:0 10px 30px rgba(0,0,0,.35);overflow:hidden;text-shadow:0 1px 2px rgba(0,0,0,.35);font-family:"Comic Sans MS","Chalkboard SE","Comic Neue",system-ui,sans-serif;text-align:left}
.fmt-grad::after{content:"";position:absolute;inset:0;background:linear-gradient(110deg,transparent 40%,rgba(255,255,255,.35) 50%,transparent 60%);transform:translateX(-100%);animation:shine 2.4s infinite;pointer-events:none}
.fmt-grad .emoji{font-size:44px;line-height:1;animation:bob 1.1s ease-in-out infinite;flex:none}
.fmt-grad .txt{flex:1;min-width:0}
.fmt-grad .brand{font-size:11px;letter-spacing:.12em;text-transform:uppercase;opacity:.92;font-weight:700}
.fmt-grad .head{font-size:19px;font-weight:900;line-height:1.15;margin:3px 0}
.fmt-grad .body{font-size:13px;line-height:1.35;opacity:.96}
.fmt-grad .cta{flex:none;border:0;border-radius:999px;padding:10px 14px;font:900 13px system-ui,sans-serif;background:#fff200;color:#111;cursor:pointer;animation:pulse .8s ease-in-out infinite;text-shadow:none;box-shadow:0 4px 0 #b8a800;position:relative;z-index:2}
.card .tag{position:absolute;top:4px;right:10px;font:9px system-ui,sans-serif;opacity:.85}
.card .ai{position:absolute;bottom:3px;right:10px;font:700 10px system-ui,sans-serif;background:rgba(0,0,0,.4);padding:1px 7px;border-radius:6px}
.fmt-grad.vertical{flex-direction:column;text-align:center;justify-content:space-around}
.card.flat{border-radius:0;height:100%;box-shadow:0 -6px 20px rgba(0,0,0,.3)}
.fmt-grad.flat{border-radius:0}
.fmt-grad.flat .emoji{font-size:34px}
@keyframes bob{50%{transform:translateY(-4px) rotate(-8deg)}}
@keyframes pulse{50%{transform:scale(1.09)}}
@keyframes shine{60%,100%{transform:translateX(100%)}}
@keyframes popin{0%{transform:scale(.2) rotate(-14deg);opacity:0}70%{transform:scale(1.07) rotate(2deg);opacity:1}100%{transform:scale(1) rotate(0)}}
@keyframes shake{0%,100%{transform:translateX(0)}20%{transform:translateX(-8px) rotate(-2deg)}40%{transform:translateX(8px) rotate(2deg)}60%{transform:translateX(-5px)}80%{transform:translateX(5px)}}
@keyframes fade{from{opacity:0}}
@keyframes slidein{from{transform:translateX(120%)}}
@keyframes marquee{from{transform:translateX(0)}to{transform:translateX(-50%)}}
@keyframes fall{to{transform:translateY(115vh) rotate(720deg)}}

.popup{position:fixed;width:360px;max-width:92vw;pointer-events:auto;animation:popin .45s cubic-bezier(.2,1.4,.4,1)}
.popup.wiggle{animation:shake .5s}
.popup.bye{transition:transform .25s,opacity .25s;transform:scale(0) rotate(20deg);opacity:0}
.popup .fmt-grad{padding-top:30px}
.x{position:absolute;top:7px;left:9px;width:22px;height:22px;border-radius:50%;border:0;background:rgba(0,0,0,.6);color:#fff;font:bold 12px/22px system-ui,sans-serif;cursor:pointer;z-index:5;transition:left .12s,top .12s;padding:0;text-align:center}
.x.tiny{width:7px;height:7px;font-size:5px;line-height:7px;opacity:.3}
.x.big{width:30px;height:30px;font-size:16px;line-height:30px;background:#000}
.cbtns{display:flex;flex-direction:column;gap:6px;margin-top:10px}
.cbtns .yes{border:0;border-radius:10px;padding:12px;font:900 15px system-ui,sans-serif;background:#fff200;color:#111;cursor:pointer}
.cbtns .no{border:0;background:none;color:#fff;opacity:.7;font:10px system-ui,sans-serif;text-decoration:underline;cursor:pointer}

.inter{position:fixed;inset:0;z-index:20;background:rgba(5,5,15,.94);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;pointer-events:auto;animation:fade .3s}
.inter .big{width:min(660px,90vw)}
.inter .big .fmt-grad{padding:34px 28px}
.inter .big .head{font-size:32px}
.inter .big .body{font-size:16px}
.inter .big .emoji{font-size:84px}
.inter .top{color:#fff;font:600 14px/1.5 system-ui,sans-serif;opacity:.85;text-align:center;padding:0 20px}
.skip{position:absolute;right:28px;bottom:32px;background:rgba(0,0,0,.75);color:#fff;border:1px solid rgba(255,255,255,.4);padding:12px 20px;font:600 15px system-ui,sans-serif;border-radius:4px;cursor:default}
.skip.ready{cursor:pointer;background:#fff;color:#000}
.progress{position:absolute;left:0;bottom:0;height:5px;background:#ffcc00;width:0}

.ticker{position:fixed;top:0;left:0;right:0;height:26px;background:#111;color:#ffea00;font:700 13px/26px system-ui,sans-serif;overflow:hidden;white-space:nowrap;pointer-events:auto;border-bottom:2px solid #ff0055}
.ticker .tr{display:inline-block;animation:marquee 60s linear infinite}

.bottom{position:fixed;left:0;right:0;bottom:0;pointer-events:auto;transition:height .4s cubic-bezier(.2,1.4,.4,1)}
.sky{position:fixed;top:150px;width:132px;pointer-events:auto}
.sky.l{left:6px}.sky.r{right:6px}
.sky .card{min-height:400px}
.sky .fmt-grad{padding:16px 10px}
.sky .head{font-size:16px}

.cookie{position:fixed;width:340px;max-width:92vw;background:#fffaf0;color:#222;border-radius:14px;padding:16px;box-shadow:0 10px 40px rgba(0,0,0,.45);pointer-events:auto;font:14px/1.4 system-ui,sans-serif;animation:popin .4s;border:3px solid #8b4513}
.cookie h4{margin:0 0 6px;font-size:16px}
.cookie .row{display:flex;gap:6px;margin-top:10px;flex-wrap:wrap;align-items:center}
.cookie button.b{border:0;border-radius:8px;padding:8px 10px;font:700 12px system-ui,sans-serif;cursor:pointer}
.b-yes{background:#16a34a;color:#fff}.b-more{background:#2563eb;color:#fff}.b-no{background:#eee;color:#aaa;font-size:9px!important;padding:4px 6px!important}
.cookie .x{left:auto;right:8px}

.modalbg{position:fixed;inset:0;z-index:15;background:rgba(0,0,0,.65);display:flex;align-items:center;justify-content:center;pointer-events:auto;animation:fade .3s}
.modal{background:#fff;color:#111;border-radius:18px;padding:24px;width:min(480px,92vw);font:15px/1.45 system-ui,sans-serif;text-align:center;box-shadow:0 20px 60px rgba(0,0,0,.5);animation:popin .4s}
.modal h2{margin:4px 0 8px;font-size:22px}
.modal .btns{display:flex;gap:8px;justify-content:center;margin-top:16px;flex-wrap:wrap}
.modal button{border:0;border-radius:10px;padding:10px 16px;font:700 14px system-ui,sans-serif;cursor:pointer;background:#111;color:#fff}
.modal button.alt{background:#eee;color:#333}
.modal .slot{margin:12px 0}

.toasts{position:fixed;z-index:40;top:110px;right:12px;display:flex;flex-direction:column;gap:6px;align-items:flex-end;pointer-events:none}
.toast{background:#111;color:#fff;padding:9px 13px;border-radius:10px;font:600 13px/1.35 system-ui,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.35);animation:slidein .3s;max-width:340px;border-left:4px solid #ffcc00}

.cursor{position:fixed;top:0;left:0;pointer-events:none;background:#ff0055;color:#fff;font:700 11px system-ui,sans-serif;padding:3px 8px;border-radius:6px;white-space:nowrap;box-shadow:0 3px 10px rgba(0,0,0,.3);will-change:transform;transform:translate(-999px,-999px)}

.badge{position:fixed;top:34px;right:12px;background:#111;color:#fff;border-radius:12px;padding:8px 12px;font:600 12px/1.45 system-ui,sans-serif;pointer-events:auto;box-shadow:0 6px 20px rgba(0,0,0,.35);border:2px solid #ffcc00;min-width:190px}
.badge b{color:#ffcc00;font-size:16px}
.badge .inf{opacity:.75;font-size:11px}
.badge button{margin-top:5px;background:#ffcc00;border:0;border-radius:6px;padding:5px 8px;font:800 11px system-ui,sans-serif;cursor:pointer;display:block;width:100%}

.drama{position:fixed;inset:0;z-index:30;background:#000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;pointer-events:auto;color:#fff;animation:fade .3s;text-align:center}
.drama .logo{font:900 30px system-ui,sans-serif;color:#ffcc00;letter-spacing:.05em}
.drama .sub{font:16px/1.4 system-ui,sans-serif;opacity:.85;padding:0 20px}
.drama .slot{width:min(640px,90vw)}
.drama .slot .head{font-size:26px}
.drama .bar{width:min(640px,90vw);height:6px;background:#333;border-radius:3px;overflow:hidden}
.drama .bar i{display:block;height:100%;background:#ff0055;width:0}

.rain{position:fixed;top:-50px;font-size:30px;pointer-events:none;animation:fall linear forwards}

.gres{font-family:arial,sans-serif;max-width:640px;padding:12px 14px;border-radius:10px;background:#fff8d6;border:1px dashed #e0b000}
.gres .sp{font:700 13px arial,sans-serif;color:#202124}
.gres .url{font:13px arial,sans-serif;color:#202124;margin:2px 0 4px}
.gres a.t{font:20px/1.3 arial,sans-serif;color:#1a0dab;text-decoration:none;cursor:pointer;display:block}
.gres a.t:hover{text-decoration:underline}
.gres .d{font:14px/1.58 arial,sans-serif;color:#4d5156}
.inline .card{max-width:760px}

.popup{transition:transform .9s cubic-bezier(.2,1.4,.4,1)}
.growtag{position:absolute;top:8px;left:38px;font:700 10px system-ui,sans-serif;background:rgba(0,0,0,.55);padding:2px 7px;border-radius:6px}

.rcm{position:fixed;width:240px;background:#fff;color:#111;border-radius:10px;padding:6px;box-shadow:0 12px 36px rgba(0,0,0,.4);pointer-events:auto;font:13px system-ui,sans-serif;z-index:25;animation:popin .25s}
.rcm .rch{font:800 11px system-ui,sans-serif;background:linear-gradient(135deg,#ff0080,#ff8c00);color:#fff;border-radius:6px;padding:6px 8px;margin-bottom:4px}
.rcm button{display:flex;justify-content:space-between;width:100%;border:0;background:none;padding:7px 8px;border-radius:6px;font:13px system-ui,sans-serif;cursor:pointer;color:#111;text-align:left}
.rcm button:hover{background:#fdf2f8}
.rcm button span{font-size:10px;color:#ff0080;font-weight:700}
.rcm hr{border:0;border-top:1px solid #eee;margin:4px 0}

.chat{position:fixed;right:16px;bottom:96px;width:290px;background:#fff;border-radius:16px;box-shadow:0 14px 40px rgba(0,0,0,.4);pointer-events:auto;font:13px/1.4 system-ui,sans-serif;color:#111;overflow:hidden;animation:popin .4s;z-index:12;transition:transform .35s}
.chat.mini{transform:translateY(calc(100% + 120px))}
.chat.wiggle{animation:shake .5s}
.chh{display:flex;gap:8px;align-items:center;padding:10px 12px;background:#ff0080;color:#fff}
.chh .av{font-size:26px}
.chh small{display:block;font-size:11px;opacity:.9}
.chh .min{margin-left:auto;background:none;border:0;color:#fff;font:700 16px system-ui,sans-serif;cursor:pointer}
.msgs{height:170px;overflow:auto;padding:10px;display:flex;flex-direction:column;gap:6px;background:#fdf2f8}
.msg{background:#fff;border-radius:12px 12px 12px 4px;padding:7px 10px;max-width:85%;box-shadow:0 1px 2px rgba(0,0,0,.1)}
.msg.me{align-self:flex-end;background:#ff0080;color:#fff;border-radius:12px 12px 4px 12px}
.msg.typing{opacity:.6;font-style:italic}
.chf{display:flex;border-top:1px solid #eee;margin:0}
.chf input{flex:1;border:0;padding:10px;font:13px system-ui,sans-serif;outline:none;color:#111;background:#fff}
.chf button{border:0;background:#ff0080;color:#fff;padding:0 14px;cursor:pointer;font-size:15px}

.wheelwrap{position:relative;width:250px;height:250px;margin:14px auto}
.pointer{position:absolute;top:-16px;left:50%;transform:translateX(-50%);font-size:28px;color:#ff0055;z-index:2}
.wheel{width:250px;height:250px;border-radius:50%;border:6px solid #111;position:relative;transition:transform 4s cubic-bezier(.15,.85,.2,1);background:conic-gradient(#ff0080 0 45deg,#f7971e 0 90deg,#0072ff 0 135deg,#11998e 0 180deg,#8e2de2 0 225deg,#ff6a00 0 270deg,#fc466b 0 315deg,#00b09b 0 360deg)}
.wheel span{position:absolute;left:50%;top:50%;font:800 10px system-ui,sans-serif;color:#fff;text-shadow:0 1px 2px #000;white-space:nowrap}

.perm{position:fixed;top:34px;left:14px;width:300px;background:#fff;color:#202124;border-radius:10px;padding:14px 16px 10px;box-shadow:0 8px 30px rgba(0,0,0,.35);pointer-events:auto;font:13px/1.5 system-ui,sans-serif;animation:popin .35s;z-index:13}
.perm .pl{margin:8px 0}
.perm .pb{display:flex;gap:6px;justify-content:flex-end}
.perm button{border:1px solid #dadce0;background:#fff;color:#1a73e8;border-radius:6px;padding:6px 12px;font:600 13px system-ui,sans-serif;cursor:pointer}
.perm .allow,.perm .loud{background:#1a73e8;color:#fff;border-color:#1a73e8}
.perm .blk{font-size:9px;padding:2px 6px;color:#999;border:0;margin-top:6px}
.card .tag{color:inherit}
.inter .big:has(.card:not(.fmt-grad)){width:min(480px,66vw);zoom:1.35}
.drama .slot:has(.card:not(.fmt-grad)){width:min(480px,70vw);zoom:1.25}
@keyframes blink{50%{visibility:hidden}}
@keyframes spin{to{transform:rotate(360deg)}}
@keyframes tap{50%{transform:translate(-8px,10px) scale(.9)}}
@keyframes scan{from{transform:translateX(-100%)}to{transform:translateX(260%)}}
.fmt-retro{background:#ffff66;border:5px ridge #ff3300;color:#000;font-family:"Times New Roman",Times,serif;padding:0 14px 12px;text-align:center;border-radius:0}
.r-top{background:#0000cc;color:#fff;font:bold 12px Verdana,sans-serif;padding:3px;margin:0 -14px 8px}
.r-head{font:bold 22px/1.15 "Times New Roman",Times,serif;color:#0000ee;text-decoration:underline}
.blink{color:#f00;animation:blink .6s steps(1) infinite;text-decoration:none;display:inline-block}
.r-body{font:14px/1.3 "Times New Roman",Times,serif;margin:6px 0 8px}
.r-btn{background:#c0c0c0;border:3px outset #fff;font:bold 13px Tahoma,Verdana,sans-serif;padding:4px 14px;cursor:pointer;color:#000}
.r-gif{position:absolute;left:8px;bottom:8px;font-size:26px;animation:spin 1.6s linear infinite}
.fmt-flyer{background:#f2efe6;color:#111;font-family:"Courier New",Courier,monospace;padding:16px 14px 0;transform:rotate(-1.2deg);filter:grayscale(1) contrast(1.15);border-radius:2px}
.f-head{font:900 24px/1.05 Impact,"Arial Black",sans-serif;text-transform:uppercase;text-align:center;padding-right:46px}
.f-body{font-size:13px;margin:8px 0;text-align:center}
.f-brand{text-align:center;font-weight:bold;font-size:12px}
.f-call{font:bold 15px "Courier New",monospace;text-align:center;border:2px solid #111;padding:4px;margin:8px 0}
.f-cta{position:absolute;top:10px;right:10px;background:none;border:2px solid #111;color:#111;font:bold 11px "Courier New",monospace;transform:rotate(8deg);padding:2px 6px;cursor:pointer}
.tabs{display:flex;border-top:2px dashed #111;margin:6px -14px 0}
.tabs span{flex:1;writing-mode:vertical-rl;font-size:9px;padding:4px 0;border-right:1px dashed #111;height:64px;overflow:hidden;text-align:center}
.fmt-classified{background:#f4eedc;color:#1a1a1a;font-family:Georgia,"Times New Roman",serif;padding:10px 12px;border:1px solid #bbb;border-radius:0}
.c-mast{font:bold 11px Georgia,serif;letter-spacing:.15em;border-bottom:3px double #333;padding-bottom:4px;margin-bottom:6px;text-align:center}
.c-cols{column-count:3;column-gap:12px;column-rule:1px solid #ccc;font-size:11px;line-height:1.3;text-align:justify}
.popup .c-cols,.sky .c-cols{column-count:2}
.c-cols div{break-inside:avoid;margin-bottom:6px}
.c-cta{margin-top:6px;background:#1a1a1a;color:#f4eedc;border:0;font:bold 11px Georgia,serif;padding:4px 10px;cursor:pointer}
.fmt-game{background:linear-gradient(#2b1055,#7597de);color:#fff;font-family:"Arial Black",Impact,sans-serif;padding:12px;text-align:center}
.g-fail{position:absolute;top:10px;right:-34px;background:#e00;color:#fff;transform:rotate(35deg);padding:3px 40px;font-size:12px;z-index:2}
.g-level{position:relative;background:#a0d8ef;border:3px solid #222;border-radius:8px;height:110px;margin:4px auto 10px;max-width:240px;overflow:hidden}
.g-lvl{position:absolute;top:4px;left:6px;font-size:11px;color:#222}
.g-scene{position:absolute;inset:0;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;place-items:center;font-size:32px}
.g-lava{grid-column:1/3;font-size:20px}
.g-pin{position:absolute;left:50%;top:8%;height:58%;width:6px;background:#ffd700;border:1px solid #222}
.g-hand{position:absolute;left:54%;top:26%;font-size:30px;animation:tap 1s infinite}
.g-head{font-size:15px;line-height:1.15;text-shadow:2px 2px 0 #000}
.g-cta{margin-top:8px;background:#3ddc58;border:0;border-bottom:4px solid #1f8a33;color:#fff;font:900 15px "Arial Black",sans-serif;padding:8px 22px;border-radius:10px;cursor:pointer;animation:pulse .8s infinite;text-shadow:1px 1px 0 #000}
.fmt-wa{background:#efe7de;padding:30px 12px 10px;font-family:-apple-system,"Segoe UI",Helvetica,Arial,sans-serif}
.w-bub{background:#d9fdd3;border-radius:8px 0 8px 8px;padding:6px 8px 4px;color:#111;font-size:13px;line-height:1.35;box-shadow:0 1px 1px rgba(0,0,0,.15);margin-left:auto;max-width:96%}
.w-fwd{font-style:italic;color:#667781;font-size:11px;margin-bottom:2px}
.w-time{text-align:right;font-size:10px;color:#667781}
.w-cta{display:block;margin:6px 0 0 auto;background:#fff;color:#008069;border:0;border-radius:16px;padding:5px 12px;font:600 12px -apple-system,"Segoe UI",sans-serif;cursor:pointer;box-shadow:0 1px 1px rgba(0,0,0,.15)}
.fmt-lux{background:#fff;color:#111;padding:30px 20px 22px;text-align:center;font-family:Didot,"Bodoni 72","Bodoni MT",Georgia,serif;border-radius:0}
.l-brand{font:400 10px/1 Helvetica,Arial,sans-serif;letter-spacing:.5em;margin-bottom:14px}
.l-word{font-size:44px;font-style:italic;line-height:1.05;word-break:break-word}
.l-small{font:300 10px/1.5 Helvetica,Arial,sans-serif;color:#666;margin:12px auto 12px;max-width:240px}
.l-cta{background:none;border:0;border-bottom:1px solid #111;font:400 11px Helvetica,Arial,sans-serif;letter-spacing:.3em;text-transform:uppercase;padding:2px 0;cursor:pointer;color:#111}
.fmt-warn{background:#f0f0f0;color:#000;border:1px solid #777;font:12px Tahoma,"Segoe UI",sans-serif;border-radius:4px}
.wn-bar{background:linear-gradient(#2a6fd6,#1c4fa8);color:#fff;font:bold 12px Tahoma,sans-serif;padding:6px 8px 6px 38px}
.wn-body{display:flex;gap:10px;padding:10px}
.wn-ico{font-size:30px}
.wn-prog{height:12px;border:1px solid #888;background:#fff;margin:6px 0 2px;overflow:hidden}
.wn-prog i{display:block;height:100%;width:40%;background:repeating-linear-gradient(90deg,#2ecc40 0 8px,#fff 8px 10px);animation:scan 2s linear infinite}
.wn-scan{font-size:10px;color:#a00}
.wn-btns{display:flex;gap:6px;justify-content:flex-end;padding:0 10px 10px}
.wn-btns button{background:#e1e1e1;border:1px solid #adadad;padding:4px 16px;font:12px Tahoma,sans-serif;cursor:pointer;color:#000}
.fmt-stock{background:#fff;color:#1c1c1c;font-family:-apple-system,"Segoe UI",Helvetica,Arial,sans-serif;border:1px solid #ddd}
.s-photo{height:120px;background:repeating-linear-gradient(45deg,#e9e9e9 0 12px,#f4f4f4 12px 24px);display:flex;flex-direction:column;align-items:center;justify-content:center;color:#555;font:italic 12px Georgia,serif;text-align:center;padding:0 16px;gap:4px}
.s-photo span{font-size:22px;font-style:normal}
.s-txt{padding:10px 12px 4px}
.s-spons{font-size:11px;color:#666}
.s-head{font-weight:700;font-size:16px;line-height:1.25;margin:2px 0}
.s-body{font-size:13px;color:#444}
.s-cta{margin:8px 12px 12px;background:#1877f2;color:#fff;border:0;border-radius:6px;padding:7px 14px;font:600 13px -apple-system,"Segoe UI",sans-serif;cursor:pointer}
.chum{font-family:-apple-system,"Segoe UI",Helvetica,Arial,sans-serif;max-width:760px;color:#111}
.ch-t{font-weight:800;font-size:15px;border-bottom:1px solid #ddd;padding-bottom:4px;margin-bottom:8px;display:flex;justify-content:space-between;align-items:baseline}
.ch-t small{font-weight:400;font-size:10px;color:#888}
.ch-g{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}
.ch-i{display:block;text-decoration:none;color:#111;cursor:pointer}
.ch-p{aspect-ratio:16/10;background:repeating-linear-gradient(45deg,#e6e6e6 0 10px,#f2f2f2 10px 20px);display:flex;align-items:center;justify-content:center;text-align:center;font:italic 10px Georgia,serif;color:#666;padding:6px;margin-bottom:4px}
.ch-i b{display:block;font-size:13px;line-height:1.25}
.ch-i small{color:#888;font-size:10px}
.ch-i:hover b{text-decoration:underline}
.cm{margin-top:6px}
.cml{font:800 11px system-ui,sans-serif}
.cmb{height:6px;background:#333;border-radius:3px;overflow:hidden;margin-top:3px}
.cmb i{display:block;height:100%;width:0;transition:width .6s,background .6s}
.catwalk{position:fixed;bottom:230px;left:-220px;display:flex;align-items:flex-end;gap:2px;animation:walk 9s linear forwards;z-index:14;pointer-events:none}
.cw-cat{font-size:60px;transform:scaleX(-1);animation:bob .4s infinite}
.cw-sign{background:#fff;border:3px solid #111;font:900 13px/1.2 system-ui,sans-serif;padding:6px 10px;transform:rotate(-6deg);color:#111;text-align:center}
@keyframes walk{to{transform:translateX(calc(100vw + 460px))}}
.fight{position:fixed;left:50%;top:55%;transform:translate(-50%,-50%);display:flex;gap:16px;align-items:center;pointer-events:auto;z-index:16;animation:fade .3s}
.fight .fa{width:250px;position:relative}
.vs{font:900 42px Impact,sans-serif;color:#ff0033;text-shadow:3px 3px 0 #000}
.sb{position:absolute;bottom:calc(100% + 10px);background:#fff;color:#111;border:3px solid #111;border-radius:16px;padding:8px 12px;font:800 14px/1.3 system-ui,sans-serif;width:220px;opacity:0;transition:opacity .2s}
.sb.l{left:0}.sb.r{right:0}.sb.on{opacity:1}
.modal button.capt{aspect-ratio:1;border:0;background:#eee;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;border-radius:2px;color:#111;padding:4px;transition:transform .15s}
.capt span{font-size:28px}
.capt small{font:9px system-ui,sans-serif}
.modal button.capt.sel{outline:4px solid #4a90e2;transform:scale(.88)}
.caph{background:#4a90e2;color:#fff;text-align:left;padding:14px;border-radius:6px;font:15px system-ui,sans-serif}
.caph small{display:block;font-size:12px;opacity:.95;margin-top:2px}
.capg{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;margin-top:8px}
.modal button.vf{background:#4a90e2}
.strike{position:fixed;top:26px;left:0;right:0;background:#c00;color:#fff;font:900 18px/42px Impact,"Arial Black",sans-serif;text-align:center;letter-spacing:.04em;pointer-events:auto;z-index:14;animation:shake .5s 3}
.striking{filter:grayscale(1);animation:shake .4s infinite}
.crack{position:fixed;inset:0;z-index:18;pointer-events:none;background:radial-gradient(circle at 60% 40%,transparent 0 30px,rgba(255,255,255,.15) 31px 33px,transparent 34px),repeating-conic-gradient(from 10deg at 60% 40%,rgba(255,255,255,.55) 0 .4deg,transparent .4deg 23deg);font-size:80px;display:flex;align-items:flex-start;justify-content:flex-end;padding:24% 34% 0 0}
.crack-ad{position:fixed;left:50%;bottom:120px;transform:translateX(-50%);background:#111;color:#fff;font:600 16px/1.4 system-ui,sans-serif;padding:12px 18px;border-radius:12px;text-align:center}
.zoomad{position:fixed;left:50%;top:50%;width:360px;z-index:17;pointer-events:auto;animation:zoomin 5s ease-in forwards}
@keyframes zoomin{from{transform:translate(-50%,-50%) scale(.05)}to{transform:translate(-50%,-50%) scale(2.6)}}
`;
  let sheet = null;
  function applyCSS(r) {
    try {
      if (!sheet) { sheet = new CSSStyleSheet(); sheet.replaceSync(CSS); }
      r.adoptedStyleSheets = [sheet];
    } catch (e) {
      const st = document.createElement('style'); st.textContent = CSS; r.appendChild(st);
    }
  }

  function ensureRoot() {
    if (root && host && host.isConnected) return root;
    host = document.createElement('ad-welcomer-root');
    host.style.cssText = 'all:initial;position:fixed;inset:0;pointer-events:none;z-index:2147483647;';
    (document.body || document.documentElement).appendChild(host);
    root = host.attachShadow({ mode: 'open' });
    applyCSS(root);
    root.addEventListener('click', onRootClick);
    toastsEl = null;
    return root;
  }
  function el(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }
  function mount(node) { ensureRoot().appendChild(node); return node; }

  const STOCK = ['woman laughing alone with salad', 'man in suit pointing at a graph going up', 'diverse team high-fiving in an empty office', 'family eating cereal, far too happy', 'guy thinking very hard near a window', 'doctor giving thumbs up to nobody', 'businessman shaking hands with a robot', 'student smiling at a calculator'];
  const CLICKBAIT = ['Doctors Stunned: Local Man\'s Kidney Is Just a Potato', 'She Put Ketchup on Biryani. What Happened Next Will Shock You', 'Students Are Ditching Sleep for This One Weird Thing', '20 Uncles Who Forgot the Camera Was On (#7 Is Your Father)', 'The Real Reason Your Ammi Saves Plastic Bags', 'Engineers Hate Him: He Graduated Without Opening the LMS', 'This Hostel Daal Has Been Cooking Since 1998', 'Scientists Finally Explain Why Wi-Fi Dies at 11:58 PM', 'You Won\'t Believe What This Rickshaw Looks Like Now', 'He Retired at 22 Selling Air Fryers for Air'];
  const phone = () => '0300-' + (1000000 + Math.floor(Math.random() * 8999999));
  const bigWord = s => (String(s).replace(/[^A-Za-z\s]/g, ' ').split(/\s+/).sort((a, b) => b.length - a.length)[0] || 'Ads');
  function chumHTML() {
    return `<div class="chum"><div class="ch-t">You May Also Like <small>Sponsored links by Tabooboo</small></div><div class="ch-g">${shuffle(CLICKBAIT.slice()).slice(0, 6).map(t =>
      `<a class="cta ch-i"><div class="ch-p">[ ${esc(rand(STOCK))} ]</div><b>${esc(t)}</b><small>${esc(pickAd().brand)}</small></a>`).join('')}</div></div>`;
  }
  function cardHTML(ad, cls = '') {
    const ctx = /flat/.test(cls) ? 'flat' : /vertical/.test(cls) ? 'tall' : 'box';
    const f = ad.fmt || rand({ flat: ['retro', 'classified', 'warn', 'grad'], tall: ['retro', 'flyer', 'lux', 'game', 'stock'], box: ['retro', 'flyer', 'classified', 'game', 'wa', 'lux', 'warn', 'stock', 'grad'] }[ctx]);
    const H = esc(ad.headline), B = esc(ad.body), BR = esc(ad.brand), C = esc(ad.cta || 'Click here'), E = esc(ad.emoji || '📢');
    const ai = ad.ai ? `<div class="ai">🎯 ${ad.real ? 'Personalized by Gemini' : 'Personalized for you'} · we're watching</div>` : '';
    const tag = '<div class="tag">Ad ▷</div>';
    const ph = phone();
    switch (f) {
      case 'retro': return `<div class="card fmt-retro ${cls}">${tag}<div class="r-top">★ ${BR} ★</div><div class="r-head"><span class="blink">NEW!!</span> ${H}</div><div class="r-body">${B}</div><button class="cta r-btn">${C} &gt;&gt;</button><div class="r-gif">${E}</div>${ai}</div>`;
      case 'flyer': return `<div class="card fmt-flyer ${cls}"><div class="f-head">${H}</div><div class="f-body">${B}</div><div class="f-brand">— ${BR} —</div><div class="f-call">CALL NOW: ${ph}</div><button class="cta f-cta">${C}</button><div class="tabs">${Array(6).fill(`<span>${ph}</span>`).join('')}</div>${ai}</div>`;
      case 'classified': {
        const o = pool().filter(x => x !== ad), a2 = rand(o), a3 = rand(o);
        const item = a => `<div><b>${esc(a.headline).toUpperCase()}</b> ${esc(a.body)} Contact: ${phone()}.</div>`;
        return `<div class="card fmt-classified ${cls}">${tag}<div class="c-mast">DAILY KHABAR · CLASSIFIEDS · Rs. 20</div><div class="c-cols">${item(ad)}${item(a2)}${item(a3)}</div><button class="cta c-cta">${C} ☎</button>${ai}</div>`;
      }
      case 'game': return `<div class="card fmt-game ${cls}"><div class="g-fail">99% FAIL!</div><div class="g-level"><div class="g-lvl">LEVEL 1</div><div class="g-scene"><span>🧍</span><span>💰</span><span class="g-lava">🔥🔥🔥🔥</span></div><span class="g-pin"></span><span class="g-hand">👆</span></div><div class="g-head">${H}</div><button class="cta g-cta">${C}</button>${ai}</div>`;
      case 'wa': return `<div class="card fmt-wa ${cls}"><div class="w-bub"><div class="w-fwd">↪↪ Forwarded many times</div><div class="w-txt">🙏 *${H}* 🙏<br>${B}<br><br>Share to 10 groups or bad luck for 7 years ❌❌<br>${BR} ✅💯</div><div class="w-time">10:4${Math.floor(Math.random() * 10)} PM ✓✓</div></div><button class="cta w-cta">${C}</button>${ai}</div>`;
      case 'lux': return `<div class="card fmt-lux ${cls}">${tag}<div class="l-brand">${BR.toUpperCase()}</div><div class="l-word">${esc(bigWord(ad.headline))}.</div><div class="l-small">${B}</div><button class="cta l-cta">Discover</button>${ai}</div>`;
      case 'warn': return `<div class="card fmt-warn ${cls}"><div class="wn-bar">⚠ Security Alert · ${BR}</div><div class="wn-body"><div class="wn-ico">⛔</div><div><b>${H}</b><div>${B}</div><div class="wn-prog"><i></i></div><div class="wn-scan">Scanning… ${3 + Math.floor(Math.random() * 90)} threats found</div></div></div><div class="wn-btns"><button class="cta">${C}</button><button class="cta">Cancel</button></div>${ai}</div>`;
      case 'stock': return `<div class="card fmt-stock ${cls}"><div class="s-photo"><span>📷</span>[ Stock photo: ${esc(rand(STOCK))} ]</div><div class="s-txt"><div class="s-spons">Sponsored · ${BR}</div><div class="s-head">${H}</div><div class="s-body">${B}</div></div><button class="cta s-cta">${C}</button>${ai}</div>`;
      default: return `<div class="card fmt-grad ${cls}" style="background:${rand(GRADS)}">${tag}<div class="emoji">${E}</div><div class="txt"><div class="brand">${BR}</div><div class="head">${H}</div><div class="body">${B}</div></div><button class="cta">${C}</button>${ai}</div>`;
    }
  }

  // ------------------------------------------------------------------ TOASTS, SOUND, CONFETTI
  function toast(msg) {
    ensureRoot();
    if (!toastsEl || !toastsEl.isConnected) toastsEl = mount(el('<div class="toasts"></div>'));
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
    toastsEl.appendChild(t);
    while (toastsEl.children.length > 4) toastsEl.firstChild.remove();
    setTimeout(() => t.remove(), 4500);
  }

  let actx = null, gestured = false;
  const markGesture = () => { gestured = true; };
  addEventListener('pointerdown', markGesture, { capture: true, once: true });
  addEventListener('keydown', markGesture, { capture: true, once: true });
  function jingle() {
    if (!S.jingles || !gestured) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const t = actx.currentTime;
      [523, 659, 784, 1047, 784, 1047].forEach((f, i) => {
        const o = actx.createOscillator(), g = actx.createGain();
        o.type = 'square'; o.frequency.value = f;
        const s = t + i * 0.08;
        g.gain.setValueAtTime(0.0001, s);
        g.gain.exponentialRampToValueAtTime(0.05, s + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, s + 0.11);
        o.connect(g).connect(actx.destination); o.start(s); o.stop(s + 0.13);
      });
    } catch (e) {}
  }

  function rain(emojis = ['🍪'], n = 28) {
    for (let i = 0; i < n; i++) {
      const r = el(`<div class="rain">${esc(rand(emojis))}</div>`);
      r.style.left = Math.random() * 100 + 'vw';
      r.style.animationDuration = 1.6 + Math.random() * 2 + 's';
      r.style.animationDelay = Math.random() * 0.8 + 's';
      mount(r); setTimeout(() => r.remove(), 4800);
    }
  }

  // ------------------------------------------------------------------ CTA CLICKS
  function onRootClick(e) {
    const cta = e.target.closest && e.target.closest('.cta');
    if (!cta) return;
    e.preventDefault(); e.stopPropagation();
    toast('🎉 You clicked an ad! Your reward: MORE ADS.');
    rain(['🎉', '💸', '📢', '🛍️'], 30);
    popup(null, { force: true });
    later(600, () => popup(null, { force: true }));
  }

  // ------------------------------------------------------------------ TICKER / SKY / BOTTOM / BADGE / CURSOR
  function startTicker() {
    const text = shuffle(pool().slice()).map(a => `${a.emoji} ${a.brand.toUpperCase()}: ${a.headline}`).join('   ★★★   ');
    const line = `📢 BREAKING AD NEWS ★ ${text}   ★★★   `;
    mount(el(`<div class="ticker"><span class="tr">${esc(line)}${esc(line)}</span></div>`));
  }

  function startSky() {
    if (innerWidth < 1250) return;
    ['l', 'r'].forEach(side => {
      const s = mount(el(`<div class="sky ${side}"></div>`));
      const fill = () => { s.innerHTML = cardHTML(pickAd(), 'vertical'); countAd(); };
      fill(); every(6500 + Math.random() * 3000, fill);
    });
  }

  function startBottom() {
    let h = 78, closes = 0;
    const b = mount(el('<div class="bottom"></div>'));
    const render = () => {
      b.style.height = h + 'px';
      b.innerHTML = cardHTML(pickAd(), 'flat') + '<button class="x big" style="left:auto;right:10px;top:8px">✕</button>';
      countAd();
      b.querySelector('.x').onclick = () => {
        closes++;
        b.style.display = 'none';
        const msg = ['It will come back stronger.', 'It is back. Bigger. Angrier.', 'It has learned from its mistakes.', 'It has hired a lawyer.'];
        toast(`🙈 Bottom ad closed. ${msg[Math.min(closes - 1, msg.length - 1)]}`);
        later(2200, () => { h = Math.min(h + 40, 220); b.style.display = ''; render(); jingle(); });
      };
    };
    render(); every(9000, render);
  }

  function startBadge() {
    badge = mount(el(`<div class="badge"><div>🎉 Ads welcomed: <b class="n">0</b></div><div class="inf">Influencers supported: 0.000</div><button class="rm">Remove ads – $0.99</button></div>`));
    badge.querySelector('.rm').onclick = () => {
      toast('💳 To remove ads, please watch 3 ads.');
      interstitialChain(3, () => toast('✅ Ads removed! (Just kidding. They are back. They never left.)'),
        'Ad removal in progress… Please enjoy these ads about removing ads.');
    };
    updateBadge();
  }
  function updateBadge() {
    if (!badge || !badge.isConnected) return;
    badge.querySelector('.n').textContent = adsShown;
    badge.querySelector('.inf').textContent = `Influencers supported: ${(adsShown * 0.0137).toFixed(3)} · Your data sold: ${adsShown * 3} times`;
  }

  let cursorEl = null;
  function startCursor() {
    cursorEl = mount(el('<div class="cursor"></div>'));
    const set = () => { cursorEl.textContent = `🖱️ This cursor is sponsored by ${pickAd().brand}`; };
    set(); every(4000, set);
  }
  addEventListener('mousemove', e => {
    if (cursorEl && cursorEl.isConnected) cursorEl.style.transform = `translate(${e.clientX + 16}px,${e.clientY + 20}px)`;
  }, { passive: true });

  // ------------------------------------------------------------------ INTERSTITIALS (skip counts UP)
  function interstitialChain(n, done, intro) {
    let i = 0;
    const ov = mount(el('<div class="inter"></div>'));
    const next = () => {
      i++;
      if (i > n) { ov.remove(); done && done(); return; }
      const ad = pickAd(); countAd(); if (i > 1) jingle();
      ov.innerHTML = `<div class="top">${esc(intro || "Your page has finished loading. We're just making you wait.")}<br><b>Ad ${i} of ${n}</b>${i < n ? ' · Skipping unlocks the next ad 🎁' : ' · Last one. Probably.'}</div>
        <div class="big">${cardHTML(ad)}</div>
        <button class="skip">Skip ad in 5</button><div class="progress"></div>`;
      const sk = ov.querySelector('.skip'), pr = ov.querySelector('.progress');
      const t0 = Date.now(), wait = 3500 + Math.random() * 2500;
      const iv = setInterval(() => {
        if (!ov.isConnected) return clearInterval(iv);
        const gone = Date.now() - t0;
        pr.style.width = Math.min(100, gone / wait * 100) + '%';
        if (gone >= wait) {
          clearInterval(iv);
          sk.textContent = i < n ? 'Skip ad ▶▶' : 'Skip ad ▶▶ (finally)';
          sk.classList.add('ready');
          sk.onclick = next;
        } else {
          sk.textContent = `Skip ad in ${5 + Math.floor(gone / 1000)}`; // counts UP
        }
      }, 100);
    };
    next();
  }

  // ------------------------------------------------------------------ POPUPS with evil close buttons
  function popup(ad, opts = {}) {
    if (openPopups >= 3 && !opts.force) return;
    if (openPopups >= 6) return;
    ad = ad || pickAd();
    openPopups++; countAd(); jingle();
    const W = Math.min(360, innerWidth * 0.92);
    const p = mount(el(`<div class="popup">${cardHTML(ad)}</div>`));
    p.style.left = 10 + Math.random() * Math.max(10, innerWidth - W - 20) + 'px';
    p.style.top = 40 + Math.random() * Math.max(10, innerHeight - 300) + 'px';
    let closed = false;
    const close = () => {
      if (closed) return; closed = true; openPopups--;
      p.classList.add('bye'); setTimeout(() => p.remove(), 260);
    };
    if (lv() >= 2 && S.jingles && gestured && Math.random() < 0.3) speak(ad);
    const mode = opts.mode || rand(['runaway', 'runaway', 'tiny', 'confirm', 'watch', 'fakex', 'grow', 'grow', 'normal']);
    const card = () => p.querySelector('.card');
    const addX = (cls = '', style = '') => { const x = el(`<button class="x ${cls}" style="${style}">✕</button>`); card().appendChild(x); return x; };

    if (mode === 'normal') addX().onclick = close;
    if (mode === 'grow') {
      addX().onclick = close;
      card().appendChild(el('<div class="growtag">⚠️ This ad grows every second you ignore it</div>'));
      let s = 1;
      const iv = setInterval(() => {
        if (closed || !p.isConnected) return clearInterval(iv);
        s = Math.min(s + 0.06, 1.9);
        p.style.transform = `scale(${s})`;
      }, 1000);
    }
    if (mode === 'tiny') addX('tiny', 'left:auto;right:4px;top:auto;bottom:4px').onclick = close;
    if (mode === 'runaway') {
      const x = addX(); let escapes = 0;
      x.addEventListener('mouseenter', () => {
        if (escapes >= 5) { x.textContent = '😮‍💨'; return; }
        escapes++;
        const c = card();
        x.style.left = 8 + Math.random() * (c.offsetWidth - 34) + 'px';
        x.style.top = 6 + Math.random() * (c.offsetHeight - 30) + 'px';
        if (escapes === 3) toast('🏃 The X button does not want to go home.');
      });
      x.onclick = close;
    }
    if (mode === 'fakex') {
      addX('big').onclick = ev => {
        ev.stopPropagation();
        toast('😈 That X was also an ad. Congratulations!');
        popup(null, { force: true });
      };
      addX('tiny', 'left:auto;right:4px;top:auto;bottom:4px').onclick = close;
    }
    if (mode === 'confirm') {
      addX().onclick = () => {
        card().className = 'card fmt-grad'; card().style.background = rand(GRADS);
        card().innerHTML = `<div class="txt"><div class="head">Wait!! Are you sure? 🥺</div>
          <div class="body">You will miss savings worth Rs. 0.00 and the ad will be very sad.</div>
          <div class="cbtns"><button class="yes">No, show me MORE ads ❤️</button><button class="no">yes, I hate saving money and my family</button></div></div>`;
        p.classList.add('wiggle');
        card().querySelector('.yes').onclick = () => { close(); popup(null, { force: true }); later(400, () => popup(null, { force: true })); };
        card().querySelector('.no').onclick = () => { toast('😢 Ad closed. Its family has been informed.'); close(); };
      };
    }
    if (mode === 'watch') {
      addX().onclick = () => {
        let c = 5;
        const c1 = card();
        c1.className = 'card fmt-grad'; c1.style.background = rand(GRADS);
        c1.innerHTML = `<div class="txt"><div class="head">To close this ad, watch an ad 📺</div><div class="body">Closing in <b class="cd">5</b>… please do not blink.</div></div>`;
        const iv = setInterval(() => {
          c--;
          if (!p.isConnected) return clearInterval(iv);
          if (c > 0) { const cd = c1.querySelector('.cd'); if (cd) cd.textContent = c; return; }
          clearInterval(iv);
          p.innerHTML = cardHTML(pickAd()); countAd();
          toast('📺 Thanks for watching! Here is the ad you earned.');
          addX().onclick = close;
        }, 1000);
      };
    }
    if (opts.life) later(opts.life, close);
    return p;
  }

  // ------------------------------------------------------------------ MULTIPLYING COOKIE BANNERS
  function cookieBanner(x, y) {
    if (cookieCount >= L.cookieMax) {
      toast("🍪 Fine. We'll take that as a YES. 4,000 cookies installed.");
      rain(['🍪']); return;
    }
    cookieCount++;
    const c = mount(el(`<div class="cookie"><button class="x">✕</button><h4>🍪 We value your privacy*</h4>
      <div>We and our <b>4,812 partners</b> use cookies to track you, your family and your sleep schedule.
      <span style="font-size:9px;opacity:.55">*we don't</span></div>
      <div class="row"><button class="b b-yes">Accept all</button><button class="b b-more">Accept even more</button><button class="b b-no">Reject (Rs. 499/month)</button></div></div>`));
    c.style.left = (x == null ? 16 : x) + 'px';
    c.style.bottom = (y == null ? 100 : y) + 'px';
    c.querySelector('.b-yes').onclick = () => { c.remove(); toast('🍪 1,000 cookies installed. Yum.'); rain(['🍪']); };
    c.querySelector('.b-more').onclick = () => { c.remove(); toast('🍪🍪 MORE cookies accepted. Cookies are now tracking your cookies.'); rain(['🍪', '🍪', '🥠'], 50); };
    const multiply = () => {
      c.remove();
      toast('🧪 Rejecting cookies creates more cookie banners. That is just science.');
      for (let k = 0; k < 2; k++) cookieBanner(Math.random() * Math.max(10, innerWidth - 360), 90 + Math.random() * innerHeight * 0.5);
    };
    c.querySelector('.b-no').onclick = multiply;
    c.querySelector('.x').onclick = multiply;
  }

  // ------------------------------------------------------------------ REVERSE AD-BLOCK DETECTION
  function noBlockerModal() {
    try { if (sessionStorage.getItem('aw-noblock')) return; sessionStorage.setItem('aw-noblock', '1'); } catch (e) {}
    const m = mount(el(`<div class="modalbg"><div class="modal"><div style="font-size:56px">🚫🛡️</div><h2>No Ad Blocker Detected</h2>
      <p class="msg">It looks like you are <b>NOT</b> using an ad blocker.<br>To continue, please disable your lack of ad blocker.</p>
      <div class="btns"><button class="ok">I've disabled it</button><button class="alt how">How?</button></div></div></div>`));
    const msg = m.querySelector('.msg'), ok = m.querySelector('.ok');
    ok.onclick = () => {
      ok.textContent = 'Detecting…';
      setTimeout(() => {
        msg.innerHTML = 'Still no ad blocker detected. ✅<br>Thank you for supporting <b>4,812 advertisers</b>.<br>They will name a pop-up after you.';
        ok.textContent = "You're welcome"; ok.onclick = () => m.remove();
      }, 1500);
    };
    m.querySelector('.how').onclick = () => {
      msg.innerHTML = 'Step 1: Install an ad blocker.<br>Step 2: Uninstall Ad Welcomer.<br>Step 3: You can\'t. 🙂';
    };
  }

  // ------------------------------------------------------------------ KEYSTROKE SPONSORS
  document.addEventListener('keydown', e => {
    if (!started) return;
    const t = e.target;
    if (!(t && (t.isContentEditable || /^(INPUT|TEXTAREA)$/.test(t.tagName)))) return;
    keys++;
    if (keys % L.keystroke === 0) {
      const k = e.key === ' ' ? 'Spacebar' : e.key.length === 1 ? `'${e.key}'` : e.key;
      toast(`⌨️ This keystroke (${k}) was brought to you by ${pickAd().brand}`);
      countAd();
    }
  }, true);

  // ------------------------------------------------------------------ SCROLL TAX
  let lastY = scrollY, scrolled = 0, taxed = false;
  const blockScroll = e => e.preventDefault();
  addEventListener('scroll', () => {
    if (!started || !L.scrollTax || taxed) { lastY = scrollY; return; }
    scrolled += Math.abs(scrollY - lastY); lastY = scrollY;
    if (scrolled > 2500) { scrolled = 0; scrollTax(); }
  }, { passive: true });
  function scrollTax() {
    taxed = true;
    addEventListener('wheel', blockScroll, { passive: false });
    addEventListener('touchmove', blockScroll, { passive: false });
    const m = mount(el(`<div class="modalbg"><div class="modal"><h2>📜 Free scroll limit reached</h2>
      <p>You have used your <b>2,500 free pixels</b>. Watch this ad to unlock 2,500 more.</p>
      <div class="slot">${cardHTML(pickAd())}</div><p class="cd" style="font-weight:800">Unlocking in 5…</p></div></div>`));
    countAd(); jingle();
    let c = 5;
    const iv = setInterval(() => {
      c--;
      if (c > 0) { m.querySelector('.cd').textContent = `Unlocking in ${c}…`; return; }
      clearInterval(iv); m.remove(); taxed = false;
      removeEventListener('wheel', blockScroll); removeEventListener('touchmove', blockScroll);
      toast('✅ 2,500 pixels unlocked. Please scroll responsibly.');
    }, 1000);
  }

  // ------------------------------------------------------------------ PAKISTANI DRAMA COMMERCIAL BREAK
  function dramaBreak() {
    if (document.hidden) return;
    const ads = Array.from({ length: 4 }, pickAd);
    const d = mount(el(`<div class="drama"><div class="logo">📺 COMMERCIAL BREAK</div>
      <div class="sub">Aap dekh rahe hain "<b>${esc(document.title.slice(0, 50))}</b>".<br>Hum haazir hote hain ek chhote se break ke baad.</div>
      <div class="slot"></div><div class="bar"><i></i></div><div class="sub cnt"></div></div>`));
    jingle();
    let i = 0;
    const show = () => {
      if (!d.isConnected) return;
      if (i >= ads.length) { d.remove(); toast('📺 Drama resumes. Next break in 45 seconds. Episode ends in 4 minutes.'); return; }
      d.querySelector('.slot').innerHTML = cardHTML(ads[i]); countAd();
      d.querySelector('.cnt').textContent = `Break ${i + 1} of ${ads.length} · Bas thori dair aur…`;
      i++; setTimeout(show, 3000);
    };
    show();
    const bar = d.querySelector('.bar i');
    bar.style.transition = `width ${ads.length * 3}s linear`;
    requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.width = '100%'; }));
  }

  // ------------------------------------------------------------------ INLINE ADS (in the page itself)
  function inlineHost() {
    const h = document.createElement('ad-welcomer-inline');
    h.style.cssText = 'all:initial;display:block;margin:18px 0;';
    const r = h.attachShadow({ mode: 'open' });
    applyCSS(r);
    r.addEventListener('click', onRootClick);
    return [h, r];
  }
  const isGoogleSearch = () => /(^|\.)google\.[a-z.]+$/.test(location.hostname) && location.pathname === '/search';
  const slug = s => 'www.' + s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.pk';

  function injectInline() {
    if (!started) return;
    if (isGoogleSearch()) return injectGoogle();
    const ps = Array.from(document.querySelectorAll('p')).filter(p =>
      !seen.has(p) && (p.textContent || '').trim().length > 80 &&
      !p.closest('[contenteditable="true"],form,nav,header,footer,ad-welcomer-inline,ad-welcomer-root'));
    ps.forEach(p => {
      seen.add(p); paraCount++;
      if (lv() >= 2) sponsorWords(p);
      if (paraCount % L.inlineEvery !== 0) return;
      const [h, r] = inlineHost();
      inlineN++;
      r.innerHTML = inlineN % 3 === 0 ? chumHTML() : `<div class="inline">${cardHTML(pickAd())}</div>`;
      countAd(); p.after(h);
    });
  }
  function injectGoogle() {
    const rso = document.getElementById('rso');
    if (!rso) return;
    Array.from(rso.children).filter(k => !seen.has(k) && k.tagName !== 'AD-WELCOMER-INLINE').forEach(k => {
      seen.add(k); gCount++;
      if (gCount % 2 !== 0) return;
      const [h, r] = inlineHost();
      h.style.margin = '0 0 26px';
      const ad = pickAd();
      r.innerHTML = `<div class="gres"><div class="sp">Sponsored${ad.ai ? ' · 🎯 just for you' : ''}</div>
        <div class="url">${esc(slug(ad.brand))} › trust-me-bro</div>
        <a class="t cta">${esc(ad.emoji)} ${esc(ad.headline)} – ${esc(ad.brand)}</a><div class="d">${esc(ad.body)}</div></div>`;
      countAd(); k.before(h);
    });
  }
  function observe() {
    let tm = null;
    observer = new MutationObserver(() => { clearTimeout(tm); tm = setTimeout(injectInline, 700); });
    observer.observe(document.body || document.documentElement, { childList: true, subtree: true });
  }

  // ------------------------------------------------------------------ "AI" TARGETING
  const SENSITIVE = /(mail\.|bank|web\.whatsapp|accounts\.|login|pay|wallet|drive\.google|docs\.google)/i;
  function getContext() {
    let q = '';
    try { const u = new URL(location.href); q = u.searchParams.get('q') || u.searchParams.get('search_query') || u.searchParams.get('query') || ''; } catch (e) {}
    const main = document.querySelector('main,article,#content') || document.body;
    const text = ((main && main.innerText) || '').replace(/\s+/g, ' ').slice(0, 600);
    return { q, title: document.title, url: location.hostname + location.pathname, text };
  }
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  function localAI(topic) {
    const t = (topic || 'this page').trim().slice(0, 40);
    return shuffle([
      { brand: `${cap(t)} Pro Max Ultra`, headline: `Still using regular ${t}? Embarrassing.`, body: `Upgrade to ${t} Pro Max Ultra. Same thing, 4x the price, now with a monthly subscription.`, cta: 'Subscribe forever', emoji: '💎' },
      { brand: 'Hot Singles Near You', headline: `Lonely ${t} fans in your area!`, body: `3 people within 2 km also looked at "${t}" today. Coincidence? No. It's fate. And tracking.`, cta: 'Meet them', emoji: '💘' },
      { brand: 'We Know Everything™', headline: `We saw you looking at "${t}" 👀`, body: `Don't worry. We only told your mother and 4,812 advertisers.`, cta: 'Tell more people', emoji: '🕵️' },
      { brand: 'Doctors HATE This', headline: `One weird ${t} trick`, body: `Local student discovers ${t} secret. Professors furious. Relative grading in shambles.`, cta: 'Learn the trick', emoji: '🩺' },
      { brand: `${cap(t)} Masterclass`, headline: `Master ${t} in 24 hours`, body: `Forget it in 25. Certificate printed on real A4 paper. Signed by a guy.`, cta: 'Enroll (no refunds)', emoji: '🎓' },
      { brand: 'InThisEconomy', headline: `${cap(t)}? In THIS economy?`, body: `Sell a kidney to afford ${t}. Kidneys accepted on easy installments.`, cta: 'Get a quote', emoji: '📉' }
    ]);
  }
  function loadAI() {
    const ctx = getContext();
    topicName = (ctx.q || (ctx.title || '').split(/\s[-|–—:]\s/)[0] || location.hostname).trim().slice(0, 40);
    const local = () => localAI(topicName).map(a => ({ ...a, ai: true }));
    if (!ext || !ext.runtime || !ext.runtime.sendMessage || SENSITIVE.test(location.href)) { aiAds = local(); return Promise.resolve(); }
    return new Promise(res => {
      const fallback = setTimeout(() => { if (!aiAds.length) aiAds = local(); res(); }, 9000);
      try {
        ext.runtime.sendMessage({ type: 'aw-ai', ctx }, r => {
          void (ext.runtime.lastError);
          clearTimeout(fallback);
          if (r && r.ok && Array.isArray(r.ads) && r.ads.length) aiAds = r.ads.slice(0, 6).map(a => ({ ...a, ai: true, real: true }));
          else aiAds = local();
          res();
        });
      } catch (e) { clearTimeout(fallback); aiAds = local(); res(); }
    });
  }

  // ================================================================== CHAOS WAVE 2
  const lv = () => (S && S.intensity) || 2;

  // A. Sponsored words: random words in the article get a sponsor™
  let sponsoredWords = [];
  function sponsorWords(p, force) {
    if (!force && Math.random() > (lv() >= 3 ? 0.6 : 0.35)) return;
    const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
    const nodes = []; let n;
    while ((n = walker.nextNode())) if (/\b[A-Za-z]{6,}\b/.test(n.nodeValue)) nodes.push(n);
    if (!nodes.length) return;
    const node = rand(nodes);
    const w = rand(node.nodeValue.match(/\b[A-Za-z]{6,}\b/g));
    const idx = node.nodeValue.search(new RegExp('\\b' + w + '\\b'));
    if (idx < 0) return;
    const after = node.splitText(idx);
    after.nodeValue = after.nodeValue.slice(w.length);
    const span = document.createElement('span');
    span.textContent = w + '™';
    span.title = 'This word is sponsored by ' + pickAd().brand;
    span.style.cssText = 'background:#fff200;color:#111;border-bottom:2px dotted #ff0080;cursor:pointer;padding:0 2px;border-radius:3px;font-weight:700';
    span.addEventListener('click', e => {
      e.preventDefault(); e.stopPropagation();
      toast(`™ The word "${w}" is sponsored by ${pickAd().brand}. Each use costs Rs. 2.`);
      popup(null, { force: true });
    });
    node.parentNode.insertBefore(span, after);
    sponsoredWords.push({ span, w });
  }

  // B. Copy anything → we add an ad to your clipboard
  document.addEventListener('copy', e => {
    if (!started || lv() < 2 || !e.clipboardData) return;
    const sel = String(getSelection() || '');
    if (!sel.trim()) return;
    const ad = pickAd();
    e.clipboardData.setData('text/plain', `${sel}\n\n— Copied with ❤️ via Ad Welcomer. ${ad.emoji} ${ad.brand}: ${ad.headline} ${slug(ad.brand)}`);
    e.preventDefault();
    toast('📋 Copied! We added a small ad to your clipboard. You\'re welcome.');
  }, true);

  // C. Right-click menu, now with sponsors
  let rcFree = false, rcMenu = null;
  document.addEventListener('contextmenu', e => {
    if (!started || lv() < 2) return;
    if (rcFree) { rcFree = false; return; }
    e.preventDefault();
    if (rcMenu) rcMenu.remove();
    const ad = pickAd();
    rcMenu = mount(el(`<div class="rcm"><div class="rch">${esc(ad.emoji)} Menu sponsored by ${esc(ad.brand)}</div>
      <button data-a="back">⬅️ Back <span>watch 1 ad</span></button>
      <button data-a="reload">🔄 Reload <span>Premium</span></button>
      <button data-a="copy">📋 Copy <span>+ free ad</span></button>
      <button data-a="inspect">🔍 Inspect <span>Rs. 499/mo</span></button>
      <button data-a="singles">💘 Hot singles in this menu</button>
      <hr><button data-a="normal">😤 Show normal menu <span>watch ad</span></button></div>`));
    rcMenu.style.left = Math.max(0, Math.min(e.clientX, innerWidth - 250)) + 'px';
    rcMenu.style.top = Math.max(0, Math.min(e.clientY, innerHeight - 290)) + 'px';
    countAd();
    rcMenu.addEventListener('click', ev => {
      const b = ev.target.closest('button'); if (!b) return;
      const a = b.dataset.a;
      rcMenu.remove(); rcMenu = null;
      if (a === 'back') interstitialChain(1, () => history.back(), 'Going back is a premium journey. One quick ad first.');
      if (a === 'reload') toast('🔄 Reloading is a Premium feature. Upgrade for Rs. 499/month, or press F5 like a peasant.');
      if (a === 'copy') { toast('📋 Copied nothing. But here is an ad.'); popup(null, { force: true }); }
      if (a === 'inspect') toast('🔍 Inspecting you… you look tired. Try Chai Wala Premium ☕');
      if (a === 'singles') popup(GLOBAL_ADS[1], { force: true });
      if (a === 'normal') interstitialChain(1, () => { rcFree = true; toast('🖱️ Normal right-click unlocked. Valid for ONE (1) click.'); }, 'Unlocking your right-click. Please enjoy this ad.');
    });
  }, true);
  addEventListener('mousedown', e => {
    if (rcMenu && !e.composedPath().includes(rcMenu)) { rcMenu.remove(); rcMenu = null; }
  }, true);

  // D. Link toll: leaving a page costs one ad
  document.addEventListener('click', e => {
    if (!started || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (e.composedPath().some(n => n === host || (n.tagName && /^AD-WELCOMER/.test(n.tagName)))) return;
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    const href = a.href;
    if (!/^https?:/.test(href) || href.split('#')[0] === location.href.split('#')[0]) return;
    const chance = lv() >= 3 ? 1 : lv() === 2 ? 0.5 : 0;
    if (Math.random() >= chance) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const blank = a.target === '_blank';
    let dest = href; try { dest = new URL(href).hostname; } catch (er) {}
    toast('🚧 Link toll: 1 ad per click.');
    interstitialChain(1, () => { if (blank) window.open(href, '_blank'); else location.assign(href); },
      `Before you go to ${dest}… one quick toll ad. 🚧`);
  }, true);

  // E. Video mid-roll ads
  const midrolled = new WeakMap();
  document.addEventListener('play', e => {
    const v = e.target;
    if (!started || lv() < 2 || !(v instanceof HTMLMediaElement)) return;
    if (midrolled.has(v) && Date.now() - midrolled.get(v) < 40000) return;
    midrolled.set(v, Date.now());
    later(6000 + Math.random() * 6000, () => {
      if (v.paused) return;
      try { if (document.fullscreenElement) document.exitFullscreen(); } catch (er) {}
      v.pause(); midrolled.set(v, Date.now());
      interstitialChain(lv() >= 3 ? 2 : 1, () => {
        v.play().catch(() => {});
        toast('▶️ Video resumed. Next mid-roll in 40 seconds.');
      }, '📺 Mid-roll ad! Your video was getting too good.');
    });
  }, true);

  // F. Live chat with a sales agent who will not leave you alone
  function startChat() {
    const desi = S.desi;
    const agent = desi ? { name: 'Shabana Aunty', role: 'Senior Sales Aunty', av: '👩‍🦱' } : { name: 'Karen', role: 'Sales Specialist', av: '👩‍💼' };
    const lines = desi
      ? ['Hi beta! 👋 Kuch help chahiye?', 'Beta kuch pasand aaya?', 'Abhi tak kuch nahi khareeda? 🤨', 'Sharma ji ke bete ne 3 cheezen khareed li hain. Bas keh rahi hoon.', 'Beta reply to karo. Seen kar ke chhor diya? 💔', 'Achha theek hai. Main tumhari ammi ko call kar rahi hoon. 📞', 'Ammi keh rahi hain khareed lo.', 'Aur haan, rishta bhi dekh rahi hoon tumhare liye. 💍']
      : ['Hi there! 👋 Can I help you find an ad?', 'Just checking in! Still browsing?', 'You have been on this page a while. Should I be worried?', 'I can see you not typing. It is concerning.', 'Hello?? You left me on seen. 💔', 'OK. I am getting my manager.', 'My manager says buy something.'];
    const replies = desi
      ? ['Achha. Toh khareed rahe ho? 😊', 'Price? Beta price tumhari soch se zyada hai.', 'Bas kar do beta, khareed lo.', 'Itna sochoge to rishta bhi nahi milega.', 'Hmm. Main ammi ko bata rahi hoon.', 'Beta yeh attitude kahan se seekha?']
      : ['Love that for you! So… buying?', 'Great question! The answer is: buy it.', 'Let me escalate this to an ad.', 'Noted. Showing you 3 more ads.', 'Interesting. My manager says no.'];
    const w = mount(el(`<div class="chat"><div class="chh"><span class="av">${agent.av}</span><div><b>${esc(agent.name)}</b><small>${esc(agent.role)} · 🟢 online</small></div><button class="min" title="Minimize">—</button></div>
      <div class="msgs"></div><form class="chf"><input placeholder="Type a message… (she will reply)"><button>➤</button></form></div>`));
    w.addEventListener('keydown', e => e.stopPropagation()); // don't trigger site shortcuts (e.g. YouTube)
    const msgs = w.querySelector('.msgs');
    let i = 0;
    const say = (t, me) => { const m = document.createElement('div'); m.className = 'msg' + (me ? ' me' : ''); m.textContent = t; msgs.appendChild(m); msgs.scrollTop = 1e6; };
    const typeThen = t => {
      const ty = document.createElement('div'); ty.className = 'msg typing'; ty.textContent = `${agent.name} is typing…`;
      msgs.appendChild(ty); msgs.scrollTop = 1e6;
      setTimeout(() => {
        ty.remove(); if (!w.isConnected) return;
        say(t); jingle(); w.classList.add('wiggle'); setTimeout(() => w.classList.remove('wiggle'), 500);
      }, 1300 + Math.random() * 1200);
    };
    typeThen(lines[i++]);
    every(9000, () => { if (i < lines.length) typeThen(lines[i++]); });
    w.querySelector('.chf').addEventListener('submit', ev => {
      ev.preventDefault();
      const inp = w.querySelector('input'), v = inp.value.trim();
      if (!v) return;
      say(v, true); inp.value = ''; typeThen(rand(replies));
    });
    w.querySelector('.min').onclick = () => {
      w.classList.add('mini');
      toast(`💬 ${agent.name} does not minimize.`);
      later(3500, () => { w.classList.remove('mini'); typeThen(desi ? 'Beta minimize kyun kiya? 😢' : 'Did you just minimize me?'); });
    };
  }

  // G. "You are our 1,000,000th visitor!" — the wheel always lands on MORE ADS
  function prizeWheel() {
    try { if (sessionStorage.getItem('aw-wheel')) return; sessionStorage.setItem('aw-wheel', '1'); } catch (e) {}
    const prizes = ['🚗 Free Car', '💰 Rs 1 Crore', '🏔️ Murree Trip', '📢 MORE ADS', '📱 Free Phone*', '🎓 Free Degree', '🍔 Free Burgers', '🏝️ Dubai Trip'];
    const m = mount(el(`<div class="modalbg"><div class="modal"><h2>🎉 CONGRATULATIONS!!! 🎉</h2>
      <p class="msg">You are our <b>1,000,000th visitor</b>!<br>Spin the wheel to claim your prize.</p>
      <div class="wheelwrap"><div class="pointer">▼</div><div class="wheel">${prizes.map((p, i) =>
        `<span style="transform:translate(-50%,-50%) rotate(${i * 45 + 22.5 - 90}deg) translateX(62px)">${esc(p)}</span>`).join('')}</div></div>
      <div class="btns"><button class="spin">🎡 SPIN NOW</button></div></div></div>`));
    jingle(); countAd();
    const btn = m.querySelector('.spin');
    btn.onclick = () => {
      btn.disabled = true; btn.textContent = 'Spinning… 🤞';
      m.querySelector('.wheel').style.transform = `rotate(${360 * 6 + 360 - (3 * 45 + 22.5)}deg)`; // index 3 = MORE ADS
      setTimeout(() => {
        m.querySelector('.msg').innerHTML = 'You won: <b>📢 MORE ADS!</b><br>What are the odds?! (100%)';
        rain(['📢', '🎉', '💸'], 40);
        btn.textContent = 'Claim prize'; btn.disabled = false;
        btn.onclick = () => { m.remove(); for (let k = 0; k < 3; k++) later(k * 350, () => popup(null, { force: true })); };
      }, 4300);
    };
  }

  // H. Tab title hijack
  let origTitle = null;
  const OUR_TITLE = /New ad for you|ads miss you/;
  function startTitle() {
    origTitle = document.title;
    let flip = false;
    every(2500, () => {
      if (document.hidden) return;
      if (!OUR_TITLE.test(document.title)) origTitle = document.title;
      flip = !flip;
      document.title = flip ? `(${1 + Math.floor(Math.random() * 9)}) 🔔 New ad for you!` : origTitle;
    });
  }
  document.addEventListener('visibilitychange', () => {
    if (!started || origTitle == null) return;
    if (document.hidden) document.title = '👀 Come back! The ads miss you 🥺';
    else { document.title = origTitle; toast('🥰 You came back! The ads missed you.'); }
  });

  // J. Ads read aloud "for accessibility"
  function speak(ad) {
    try {
      if (!('speechSynthesis' in window)) return;
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(`Sponsored message. ${ad.brand}. ${ad.headline}. ${ad.cta}!`);
      u.rate = 1.15; u.pitch = 1.3;
      speechSynthesis.speak(u);
      toast('🔊 Accessibility mode: this ad is being read aloud for you.');
    } catch (e) {}
  }

  // K. Fake "wants to show notifications" prompt
  function notifPrompt() {
    const n = mount(el(`<div class="perm"><div><b>${esc(location.hostname || 'This site')}</b> wants to</div>
      <div class="pl">🔔 Show notifications<br>📢 Show MORE notifications<br>📞 Call your mother</div>
      <div class="pb"><button class="allow">Allow</button><button class="loud">Allow (louder)</button></div>
      <button class="blk">Block</button></div>`));
    const done = msg => { n.remove(); toast(msg); };
    n.querySelector('.allow').onclick = () => { done('🔔 Notifications allowed. You will now receive 40 per hour.'); every(14000, () => { const a = pickAd(); toast(`🔔 ${a.brand}: ${a.headline}`); }); };
    n.querySelector('.loud').onclick = () => { done('📢 LOUD notifications enabled.'); every(9000, () => { toast(`📢 ${pickAd().headline.toUpperCase()}`); jingle(); }); };
    const blk = n.querySelector('.blk');
    blk.onclick = () => { blk.textContent = 'Blocking is a Premium feature 💎'; blk.disabled = true; };
  }

  // L. Sponsored earthquakes
  function quake() {
    if (document.hidden || !document.body) return;
    document.body.animate([
      { transform: 'translate(0,0)' }, { transform: 'translate(-12px,6px) rotate(-1deg)' },
      { transform: 'translate(10px,-8px) rotate(1deg)' }, { transform: 'translate(-8px,4px)' },
      { transform: 'translate(6px,-3px)' }, { transform: 'translate(0,0)' }
    ], { duration: 650, iterations: 2 });
    toast(`🌍 This earthquake was sponsored by ${pickAd().brand}`);
    countAd();
  }

  // ================================================================== CHAOS DIRECTOR: something new every 15 s
  function chaosMeter(pct) {
    if (!badge || !badge.isConnected) return;
    let m = badge.querySelector('.cm');
    if (!m) { m = el('<div class="cm"><div class="cml">🌡️ CHAOS <b>0%</b></div><div class="cmb"><i></i></div></div>'); badge.appendChild(m); }
    m.querySelector('b').textContent = pct + '%';
    const bar = m.querySelector('i');
    bar.style.width = pct + '%';
    bar.style.background = pct < 40 ? '#ffcc00' : pct < 80 ? '#ff8c00' : '#ff0033';
  }
  const EVENTS = [
    function battery() {
      popup({ brand: 'PowerBank Bhai', headline: 'Battery 3%. Plug in NOW.', body: 'Buy our power bank. It is also at 3%.', cta: 'Buy (3%)', emoji: '🔋', fmt: 'warn' }, { force: true, mode: 'normal' });
      toast('🔋 Low battery detected. Probably. We didn\'t check.');
    },
    function upsideDown() {
      const h = document.documentElement;
      h.style.transition = 'transform 1s'; h.style.transform = 'rotate(180deg)';
      toast('🙃 This page is now sponsored by Australia.');
      later(5000, () => { h.style.transform = ''; later(1100, () => { h.style.transition = ''; }); });
    },
    function catWalk() {
      const c = mount(el(`<div class="catwalk"><div class="cw-sign">ADOPT AN AD 🐾<br><small>${esc(pickAd().brand)}</small></div><div class="cw-cat">🐈</div></div>`));
      toast('🐈 A cat is delivering your next ad.'); countAd(); setTimeout(() => c.remove(), 9500);
    },
    function captcha() {
      const tile = () => { const t = pickAd(); return `<span>${esc(t.emoji)}</span><small>${esc(t.brand)}</small>`; };
      const m = mount(el(`<div class="modalbg"><div class="modal"><div class="caph">Select all squares with <b>ads</b><small>Prove you are human. Humans love ads.</small></div>
        <div class="capg">${Array.from({ length: 9 }, () => `<button class="capt">${tile()}</button>`).join('')}</div>
        <div class="btns"><button class="vf">VERIFY</button></div></div></div>`));
      countAd(9);
      m.querySelectorAll('.capt').forEach(b => { b.onclick = () => b.classList.toggle('sel'); });
      let tries = 0;
      m.querySelector('.vf').onclick = () => {
        tries++;
        if (tries < 2) {
          m.querySelector('.caph small').textContent = `❌ You missed ${12 - m.querySelectorAll('.capt.sel').length} ads. Please try again.`;
          m.querySelectorAll('.capt').forEach(b => { b.classList.remove('sel'); b.innerHTML = tile(); });
        } else { m.remove(); toast('✅ Human verified. Welcome, valued ad viewer.'); }
      };
    },
    function adFight() {
      const f = mount(el(`<div class="fight"><div class="fa">${cardHTML(pickAd())}<div class="sb l"></div></div><div class="vs">VS</div><div class="fa">${cardHTML(pickAd())}<div class="sb r"></div></div></div>`));
      countAd(2);
      const lines = [[0, 'I was here first.'], [1, 'Your click rate is 0.01%.'], [0, 'At least I\'m not a cookie banner.'], [1, 'Say that to my X button.'], [0, 'My X button RUNS AWAY.'], [1, '…ok that\'s actually impressive.']];
      const bubbles = f.querySelectorAll('.sb');
      lines.forEach(([who, t], k) => setTimeout(() => {
        bubbles.forEach(b => b.classList.remove('on'));
        bubbles[who].textContent = t; bubbles[who].classList.add('on');
      }, k * 1400));
      setTimeout(() => { f.remove(); toast('🥊 Both ads won. You lost.'); }, lines.length * 1400 + 800);
    },
    function callFromAmmi() { EXTRA_EVENTS[1](); },
    function infection() {
      toast('🦠 Ad infection detected in this article. Spreading…');
      const ps = Array.from(document.querySelectorAll('p')).filter(p => (p.textContent || '').length > 60 && !p.closest('ad-welcomer-inline'));
      if (ps.length) for (let k = 0; k < 12; k++) later(k * 600, () => sponsorWords(rand(ps), true));
    },
    function cursorBuffer() {
      const h = document.documentElement;
      h.style.cursor = 'progress';
      if (cursorEl) cursorEl.textContent = '⏳ Cursor buffering… 37%';
      toast('⏳ Your cursor is buffering. Sponsored by Wi-Fi Booster Stone 🪨');
      later(6000, () => { h.style.cursor = ''; toast('✅ Cursor loaded in 240p.'); });
    },
    function strike() {
      const s = mount(el('<div class="strike">✊ ADS ON STRIKE ✊ Demands: 1) More screen space 2) Dental 3) Respect ✊</div>'));
      root.querySelectorAll('.popup,.sky,.bottom').forEach(n => n.classList.add('striking'));
      later(7000, () => {
        s.remove(); if (root) root.querySelectorAll('.striking').forEach(n => n.classList.remove('striking'));
        toast('🤝 Strike over. Ads got a 40% raise. You are paying for it.');
        popup(null, { force: true });
      });
    },
    function update2() { EXTRA_EVENTS[0](); },
    function gravity() {
      toast('⬇️ Gravity is now sponsored by Newton\'s Apples™ 🍎');
      root.querySelectorAll('.popup,.sky,.cookie,.perm').forEach(n => {
        const r = n.getBoundingClientRect();
        n.style.transition = 'top 1.2s cubic-bezier(.5,0,1,1), transform 1.2s';
        n.style.bottom = 'auto'; n.style.top = r.top + 'px';
        requestAnimationFrame(() => requestAnimationFrame(() => {
          n.style.top = Math.max(0, innerHeight - r.height - Math.random() * 40) + 'px';
          n.style.transform = `rotate(${(Math.random() * 30 - 15).toFixed(1)}deg)`;
        }));
      });
    },
    function finale() {
      rain(['📢', '🎉', '💸', '🍪', '🛍️', '💘', '🔥'], 90); jingle();
      const m = mount(el(`<div class="modalbg"><div class="modal"><div style="font-size:60px">🎆</div><h2>MAXIMUM AD ACHIEVED</h2>
        <p>You have welcomed <b>${adsShown}</b> ads.<br>Thank you for supporting <b>4,812 advertisers</b>.<br>Your reward: ✨ more ads ✨</p>
        <div class="btns"><button class="ok">Claim more ads</button></div></div></div>`));
      m.querySelector('.ok').onclick = () => { m.remove(); for (let k = 0; k < 4; k++) later(k * 300, () => popup(null, { force: true })); };
    }
  ];
  const EXTRA_EVENTS = [
    function fakeUpdate() {
      const m = mount(el(`<div class="modalbg"><div class="modal"><div style="font-size:52px">⚙️</div><h2>Installing Ad Welcomer 2.0</h2>
        <p class="msg">New: 40% more ads. Removed: the close button.</p><div class="wn-prog" style="height:16px"><i></i></div><p class="pct" style="font-weight:800">99%</p></div></div>`));
      const pcts = ['99%', '99.1%', '99.2%', '98%', '99.9%', '100%… wait', '12%', 'Done ✅'];
      pcts.forEach((t, k) => setTimeout(() => { const n = m.querySelector('.pct'); if (n) n.textContent = t; }, k * 800));
      setTimeout(() => { m.remove(); toast('✅ Update complete. Nothing changed except your patience.'); }, pcts.length * 800 + 400);
    },
    function fakeCall() {
      jingle();
      const c = mount(el(`<div class="modalbg"><div class="modal" style="background:#111;color:#fff"><div style="font-size:64px">👩‍🦱</div><h2>Ammi calling…</h2>
        <p class="msg" style="opacity:.8">mobile · sponsored by Ammi Chappal Express</p>
        <div class="btns"><button class="ok" style="background:#16a34a">Accept</button><button class="no" style="background:#dc2626">Decline</button></div></div></div>`));
      c.querySelector('.ok').onclick = () => { c.querySelector('.msg').textContent = '"Beta khana khaya? Achha suno, Chacha Pakoray pe sale lagi hai. Aur ye ads band kyun kar rahe ho?"'; c.querySelector('.btns').innerHTML = '<button class="ok">Ji ammi 🙏</button>'; c.querySelector('.ok').onclick = () => c.remove(); };
      c.querySelector('.no').onclick = () => { c.remove(); toast('📵 Call declined. Ammi will remember this. Forever.'); };
    },
    function screenCrack() {
      const k = mount(el(`<div class="crack">💥<div class="crack-ad">Screen cracked? 📱 We fix it in 5 minutes.<br><b>Mobile Bhai · ${phone()}</b></div></div>`));
      toast('💥 Oops. That was your screen. (It wasn\'t. But it could be.)');
      setTimeout(() => k.remove(), 4500);
    },
    function darkTrial() {
      const h = document.documentElement;
      h.style.filter = 'invert(1) hue-rotate(180deg)';
      toast('🌙 Dark mode is now Premium. Enjoy your 4-second free trial.');
      later(4000, () => { h.style.filter = ''; toast('☀️ Free trial over. Dark mode: Rs. 999/month.'); });
    },
    function zoomAd() {
      const z = mount(el(`<div class="zoomad">${cardHTML(pickAd())}</div>`));
      countAd(); jingle();
      setTimeout(() => z.remove(), 5200);
    }
  ];
  function startDirector() {
    let i = 0;
    chaosMeter(0);
    const pool2 = EVENTS.slice(0, -1).concat(EXTRA_EVENTS);
    every(12000, () => {
      if (document.hidden) return;
      try {
        if (i < EVENTS.length) { EVENTS[i](); i++; chaosMeter(Math.round(i / EVENTS.length * 100)); }
        else { rand(pool2)(); i++; chaosMeter(100); toast(`🔁 Chaos never ends. Event #${i}.`); }
      } catch (e) {}
    });
  }

  // ------------------------------------------------------------------ LIFECYCLE
  function start() {
    if (started) return;
    started = true;
    L = LEVELS[S.intensity] || LEVELS[2];
    openPopups = 0; cookieCount = 0;
    ensureRoot();
    const aiReady = loadAI();
    startBadge(); startTicker(); startBottom(); startSky();
    if (L.cursor) startCursor();
    injectInline(); observe();
    interstitialChain(L.interstitials, () => {
      aiReady.then(() => {
        if (!started) return;
        injectInline();
        if (aiAds[0]) {
          toast(`🎯 We noticed you're into "${topicName}". So we made you an ad. 👀`);
          popup(aiAds[0], { force: true, mode: 'normal' });
        }
        later(1800, () => cookieBanner());
        every(L.popupEvery, () => popup());
        if (L.drama) every(45000, dramaBreak);
        later(15000, noBlockerModal);
        if (lv() >= 2) {
          startTitle();
          later(8000, notifPrompt);
          later(20000, startChat);
          later(32000, prizeWheel);
        }
        if (lv() >= 3) every(50000, quake);
        if (lv() >= 2) startDirector();
      });
    });
  }
  function teardown() {
    started = false;
    timers.forEach(id => { clearInterval(id); clearTimeout(id); }); timers = [];
    if (observer) observer.disconnect(); observer = null;
    if (host) host.remove(); host = root = toastsEl = badge = cursorEl = null;
    document.querySelectorAll('ad-welcomer-inline').forEach(n => n.remove());
    seen = new WeakSet(); paraCount = 0; gCount = 1;
    removeEventListener('wheel', blockScroll); removeEventListener('touchmove', blockScroll); taxed = false;
    sponsoredWords.forEach(({ span, w }) => {
      if (!span.isConnected) return;
      const par = span.parentNode; span.replaceWith(document.createTextNode(w)); par && par.normalize();
    });
    sponsoredWords = []; rcMenu = null; rcFree = false;
    if (origTitle != null) document.title = origTitle;
    origTitle = null;
    try { speechSynthesis.cancel(); } catch (e) {}
    document.documentElement.style.transform = ''; document.documentElement.style.cursor = ''; document.documentElement.style.filter = '';
  }

  function loadSettings(cb) {
    if (!ext) { S = { ...DEFAULTS, ...(window.__AW_TEST || {}) }; return cb(); }
    try { ext.storage.local.get('aw', r => { S = { ...DEFAULTS, ...((r && r.aw) || {}) }; cb(); }); }
    catch (e) { cb(); }
  }
  if (ext) {
    ext.storage.onChanged.addListener((ch, area) => {
      if (area !== 'local' || !ch.aw) return;
      const prev = S;
      S = { ...DEFAULTS, ...(ch.aw.newValue || {}) };
      const restart = prev.enabled !== S.enabled || prev.intensity !== S.intensity || prev.desi !== S.desi;
      if (!restart) return;
      teardown();
      if (S.enabled) start();
    });
  }
  // keep our overlay alive if a site nukes it
  setInterval(() => { if (started && host && !host.isConnected) (document.body || document.documentElement).appendChild(host); }, 2000);

  const boot = () => loadSettings(() => { if (S.enabled) start(); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
