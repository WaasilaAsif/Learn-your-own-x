/* lines.js — every speech-bubble line, grouped by tier / event.
   Lines in a group never repeat until the whole group has been used. */
var LINES = {
  tier1: [
    'Abhi nahi, please.',
    'Thoda sa aur try karo.',
    'Nope.',
    'Close tha!',
    'Aap ka click is important to us.',
    'Ek minute, chai pi raha hoon.',
    'Sorry, main busy hoon.',
    'Appointment le kar aaiye.',
    'Aaj meri chutti hai.',
    'Please queue mein rahiye.',
    'Hehe, gudgudi hoti hai!',
    'Main thoda shy hoon.',
    'Kal aana, pakka.',
    'Try again later. Much later.',
    'Itna ghoor ke mat dekho.'
  ],
  tier2: [
    'NUST mein aa gaye, ek button nahi pakra ja raha?',
    'Aim kamzor hai bhai.',
    'Mouse ki battery check karo.',
    'Skill issue.',
    'Ammi ko bulaun?',
    'Itni jaldi kya hai?',
    'Trackpad pe khel rahe ho kya?',
    'Practice karke aao.',
    'Too slow, too slow!',
    'Main rickshaw se tez hoon.',
    'Lag nahi hai, tum slow ho.',
    'Assignment bhi aise hi chase karte ho?',
    'Aur zor se click karo!',
    'Catch me if you can. You can\'t.',
    'Quiz se pehle bhi itni mehnat ki thi?'
  ],
  tier3: [
    'MUJHE CHOR DO!',
    'Main HOD ko complain karunga!',
    'Mere bhi ghar wale hain!',
    'Yeh harassment hai!',
    'Help! Koi hai?!',
    'Main viva mein bhi aise hi bhaagta hoon!',
    'Security! SECURITY!',
    'Main sirf ek button hoon!',
    'Meri zindagi barbaad kar di!',
    'Yeh sab mere saath hi kyun?!',
    'Main Dean ko email karunga!',
    'Bachaooo!',
    'Kisi ko meri parwah nahi!',
    'I want my lawyer!',
    'Main CR ko bata raha hoon!'
  ],
  tier4: [
    'Bas... saans... lene do...',
    'Mujhe pani chahiye...',
    'Main 2 credit hour ka button hoon...',
    'Teri... cardio... acchi hai...',
    'Ruko... ek... minute...',
    'Mera stamina... khatam...',
    'Main itna fit nahi hoon...',
    'Bhaag bhaag ke thak gaya...',
    'Koi... chai... laao...',
    'Gym chorna nahi chahiye tha...',
    'Main... retire... ho raha hoon...',
    'Pair... jawab de gaye...',
    'Tum thakte nahi ho kya...'
  ],
  nearMiss: ['OOOH!', 'Bal bal bach gaya!', 'Mera dil!', 'Uff, itna kareeb!', 'Bas ek pixel!', 'Dil dhak dhak!'],
  decoy: ['HAHAHA nakli tha!', 'Photocopy pe click kar diya!', 'Original toh main hoon!', 'Wrong one, bestie!'],
  fakeFaint: ['Acting bhi aati hai mujhe!', 'Oscar mujhe do!', 'Drama mera hobby hai!'],
  idle: ['Haar maan li?', 'Hello? Click karna hai ya nahi?', 'Chalo ab main bore ho gaya.', 'Kahan chale gaye?', 'Main yahin hoon... akela...'],
  timeUp: ['Dignity khatam! Main jeet gaya!', 'Lo! Saari dignity khatam!', 'Dignity: 0%. Game over, bestie!'],
  // the big line on the "YOU LOST" screen
  verdict: [
    'Button 1 — Insaan 0',
    'Tumhari dignity ab Lost & Found mein hai.',
    'Itni koshish. Ek button. Zero clicks.',
    'Aim itna kamzor, hum bhi hairan hain.',
    'Ek button se haar gaye. Ek. Button. Se.'
  ],
  // the button roasting the player during its victory dance
  roast: [
    'Itni der ek button ke peeche? Wah!',
    'Itni mehnat padhai mein karte toh topper hote.',
    'Mouse bhi sharminda hai tumse.',
    'CV mein likh dena: "Lost to a button".',
    'Screenshot le liya. Group mein jayega.',
    'Dignity: 0%. Recharge karwa lo.',
    'Aim training ki fees main bhej doon?',
    'Tumne time waste kiya, maine enjoy kiya.',
    'Kal phir aana. Main phir jeetunga.',
    'Trackpad ko bhi tum pe taras aa raha hai.',
    'GG. Matlab: Gaye Gaye.',
    'Mujhe pakarna tha, khud pakre gaye!'
  ],
  won: ['Theek hai... tum jeet gaye.', 'Pakar liya?! Ye kaise hua?!', 'Nahi! Mera record!'],
  // the line on the "YOU CLICKED IT" screen, and the button's parting shot
  winRoast: [
    'Mubarak ho! Ab dignity bhi dhoond lo.',
    'Jeet gaye... par kis keemat pe?',
    'Ek button pakarne mein itna time? Wah, champion.',
    'Itihaas yaad rakhega. Shayad nahi.',
    'Main thak gaya tha, isliye. Warna...'
  ],
  lateClick: ['Ab? Ab kya fayda?', 'Late ho gaye, bestie!', 'Match khatam, ghar jao!', 'Ab click karke kya milega?'],
  wake: ['AAAH! Kaun hai?!', 'Neend kharab kar di!', 'Mujhe click karoge? NAHI!'],
  teleport: ['Jadoo!', 'Poof! Gayab!', 'Abracadabra!'],
  hide: ['Shhh... main yahan nahi hoon.', 'Mujhe koi nahi dhoondh sakta.'],
  found: ['Dhoondh liya?!', 'Kaise pata chala?!'],
  cursorSwap: ['Cursor kahan gaya? Hehe.', 'Ulta chal raha hai? Hehe!'],
  trip: ['Aah! Gir gaya!', 'Mera ghutna!'],
  nextRound: ['Main chota hoon, par tez hoon!', 'Round 2? Dignity toh pehle hi zero hai!', 'Ek aur try? Hehe, pakro mujhe!']
};

var Lines = (function () {
  'use strict';
  var bags = {};
  var lastLine = {};

  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  // Shuffle-bag: every line in a group is used once before any repeats,
  // and a refilled bag never starts with the line that was just said.
  function next(group) {
    var src = LINES[group];
    if (!src || !src.length) return '';
    var bag = bags[group];
    if (!bag || !bag.length) {
      bag = shuffle(src.slice());
      if (bag.length > 1 && bag[bag.length - 1] === lastLine[group]) {
        var t = bag[0]; bag[0] = bag[bag.length - 1]; bag[bag.length - 1] = t;
      }
      bags[group] = bag;
    }
    var line = bag.pop();
    lastLine[group] = line;
    return line;
  }

  return { next: next };
})();
