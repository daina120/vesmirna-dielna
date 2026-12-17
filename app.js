/* =========================================================
   Vesmírna dielňa — prototyp
   Kresli → oživ → hraj sa. Všetko beží lokálne, bez servera.
   ========================================================= */

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------------- Úložisko (localStorage) ---------------- */
const store = {
  get(key, fallback) {
    try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
    catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch { return false; }
  },
};

function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove("show"), 2000);
}

/* ---------------- Zvuky (Web Audio, nič sa nesťahuje) ---------------- */
const sfx = (() => {
  let ctx = null;
  const ac = () => {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  };

  function tone({ type = "sine", from = 440, to = from, dur = 0.2, vol = 0.25, delay = 0 }) {
    const c = ac();
    const t0 = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(from, t0);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g).connect(c.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }

  function noise({ dur = 0.3, vol = 0.3, freq = 2000, delay = 0 }) {
    const c = ac();
    const t0 = c.currentTime + delay;
    const buf = c.createBuffer(1, c.sampleRate * dur, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = freq;
    const g = c.createGain();
    g.gain.value = vol;
    src.connect(f).connect(g).connect(c.destination);
    src.start(t0);
  }

  return {
    unlock: ac,
    pop: () => tone({ from: 600, to: 1200, dur: 0.08, vol: 0.2 }),
    sneeze() {
      tone({ type: "triangle", from: 300, to: 700, dur: 0.35, vol: 0.15 });
      noise({ dur: 0.35, vol: 0.6, freq: 3000, delay: 0.38 });
    },
    burp() {
      const c = ac();
      const t0 = c.currentTime;
      const o = c.createOscillator();
      const lfo = c.createOscillator();
      const lg = c.createGain();
      const g = c.createGain();
      o.type = "sawtooth";
      o.frequency.setValueAtTime(110, t0);
      o.frequency.linearRampToValueAtTime(70, t0 + 0.6);
      lfo.frequency.value = 28;
      lg.gain.value = 25;
      lfo.connect(lg).connect(o.frequency);
      g.gain.setValueAtTime(0.25, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.65);
      o.connect(g).connect(c.destination);
      o.start(t0); lfo.start(t0);
      o.stop(t0 + 0.7); lfo.stop(t0 + 0.7);
    },
    inflate: () => tone({ from: 200, to: 900, dur: 0.8, vol: 0.18 }),
    deflate: () => noise({ dur: 0.5, vol: 0.4, freq: 800 }),
    giggle() {
      [0, 0.12, 0.24, 0.36, 0.48].forEach((d, i) =>
        tone({ type: "square", from: 900 + i * 60, to: 700 + i * 60, dur: 0.09, vol: 0.08, delay: d }));
    },
    spin() {
      tone({ type: "triangle", from: 300, to: 1500, dur: 0.5, vol: 0.15 });
      tone({ type: "triangle", from: 1500, to: 600, dur: 0.4, vol: 0.12, delay: 0.5 });
    },
    boing: () => tone({ from: 150, to: 600, dur: 0.35, vol: 0.3 }),
    jump: () => tone({ type: "triangle", from: 300, to: 900, dur: 0.18, vol: 0.2 }),
    note: (f) => tone({ from: f, dur: 0.18, vol: 0.15 }),
    land: () => tone({ from: 520, to: 260, dur: 0.1, vol: 0.2 }),
    chomp() {
      tone({ type: "square", from: 320, to: 120, dur: 0.08, vol: 0.12 });
      noise({ dur: 0.08, vol: 0.35, freq: 1500, delay: 0.06 });
      tone({ type: "square", from: 280, to: 110, dur: 0.08, vol: 0.1, delay: 0.16 });
    },
    star() {
      tone({ from: 880, dur: 0.08, vol: 0.15 });
      tone({ from: 1320, dur: 0.12, vol: 0.15, delay: 0.07 });
    },
    moo() {
      tone({ type: "sawtooth", from: 180, to: 140, dur: 0.9, vol: 0.12 });
      tone({ type: "sine", from: 360, to: 280, dur: 0.9, vol: 0.06 });
    },
    gameOver() {
      [523, 440, 349, 262].forEach((f, i) => tone({ type: "triangle", from: f, dur: 0.2, vol: 0.2, delay: i * 0.18 }));
    },
  };
})();

/* ---------------- Vesmírne správy ---------------- */
const FACTS = [
  "Na Venuši trvá jeden deň dlhšie ako celý jej rok!",
  "Saturn je taký ľahký, že keby existovala obrovská vaňa, plával by na vode.",
  "Na Mesiaci zostanú stopy astronautov milióny rokov, lebo tam nefúka vietor.",
  "Slnko je také veľké, že by sa doň zmestilo asi milión Zemí.",
  "Na Marse sú západy slnka modré!",
  "Vo vesmíre astronauti nemôžu plakať slzy, ktoré tečú dole – slzy sa im zlepia do guľôčky.",
  "Jupiter má obrovskú búrku, ktorá je väčšia ako celá Zem a trvá už stovky rokov.",
  "Neutrónová hviezda je taká hustá, že lyžička z nej by vážila ako hora.",
  "Medzinárodná vesmírna stanica obletí Zem za 90 minút. Astronauti vidia 16 východov slnka za deň!",
  "Na Uráne prší diamantmi (asi!).",
  "Vo vesmíre je úplné ticho, lebo tam nie je vzduch, ktorý by niesol zvuk.",
  "Mesiac sa od Zeme každý rok vzďaľuje asi o 4 centimetre.",
  "Na Merkúre je cez deň horúcejšie ako v rúre a v noci mrznúcejšie ako v mrazničke.",
  "Prvé zviera, ktoré obletelo Zem, bol pes Lajka.",
  "Hviezdy, ktoré vidíš v noci, sú v skutočnosti obrovské slnká veľmi, veľmi ďaleko.",
  "Astronauti vo vesmíre narastú o pár centimetrov, lebo ich chrbát netlačí gravitácia.",
  "Na Mesiaci by si vážila šesťkrát menej ako na Zemi, takže by si vyskočila oveľa vyššie!",
  "Mars je červený, lebo jeho piesok a kamene obsahujú hrdzu.",
  "Najvyššia hora v slnečnej sústave je Olympus Mons na Marse. Je asi dva a pol krát vyššia ako Mount Everest.",
  "Jupiter je taký veľký, že by sa doň zmestili všetky ostatné planéty dokopy.",
  "Saturn má viac ako sto mesiacov!",
  "Saturnove prstence sú z ľadu a kameňov. Niektoré kúsky sú malé ako zrnko piesku, iné veľké ako dom.",
  "Svetlo zo Slnka letí k Zemi asi 8 minút.",
  "Keby si išla autom na Mesiac, cesta by trvala asi päť mesiacov bez zastavenia.",
  "Keby si išla autom k Slnku, cesta by trvala viac ako sto rokov!",
  "Na Neptúne fúkajú najsilnejšie vetry v slnečnej sústave, rýchlejšie ako letí lietadlo.",
  "Jeden rok na Neptúne trvá asi 165 našich rokov.",
  "Merkúr je najmenšia planéta a je najbližšie k Slnku.",
  "Venuša je najhorúcejšia planéta, aj keď nie je najbližšie k Slnku. Jej hustý vzduch drží teplo ako perina.",
  "Venuša sa točí opačne ako väčšina planét, takže tam Slnko vychádza na západe.",
  "Na Venuši je taký ťažký vzduch, že by si sa cítila, akoby si bola hlboko pod morom.",
  "Urán sa kotúľa okolo Slnka na boku, ako guľa.",
  "Urán a Neptún sú modré, lebo majú vo vzduchu plyn metán.",
  "Na Zemi rastie viac stromov, ako je hviezd v našej galaxii.",
  "Naša galaxia sa volá Mliečna dráha a je v nej viac ako sto miliárd hviezd.",
  "Najbližšia hviezda po Slnku sa volá Proxima Centauri. Jej svetlo k nám letí viac ako štyri roky.",
  "Keď sa pozeráš na hviezdy, vidíš svetlo, ktoré od nich vyletelo dávno, niekedy aj pred tisíckami rokov.",
  "Slnko je hviezda. Iné hviezdy sú tiež slnká, len veľmi, veľmi ďaleko.",
  "Hviezdy majú rôzne farby: červené, žlté, biele aj modré. Modré sú najhorúcejšie!",
  "Kométy sú ako špinavé snehové gule. Keď priletia k Slnku, narastie im dlhý žiariaci chvost.",
  "Padajúca hviezda nie je hviezda, ale malý kamienok, ktorý zhorí vysoko vo vzduchu nad nami.",
  "Na Mesiaci nie je vzduch, preto je tam obloha čierna aj cez deň.",
  "Mesiac je k Zemi otočený stále tou istou stranou. Jeho druhú stranu ľudia prvýkrát videli až z vesmírnej sondy.",
  "Po Mesiaci sa doteraz prechádzalo 12 astronautov.",
  "Jeden astronaut si na Mesiac zobral golfové loptičky a odpálil ich tam!",
  "Na Mesiaci sú tmavé škvrny, ktorým sa hovorí moria. Nie je v nich voda, je to stará stuhnutá láva.",
  "Mesiac sám nesvieti. Svieti preto, lebo naň svieti Slnko.",
  "Zatmenie Slnka nastane, keď sa Mesiac postaví presne medzi Slnko a Zem.",
  "Slnko je asi 400-krát väčšie ako Mesiac, ale aj asi 400-krát ďalej. Preto na oblohe vyzerajú skoro rovnako veľké.",
  "Medzi Zem a Mesiac by sa zmestili skoro všetky planéty slnečnej sústavy, keby stáli vedľa seba.",
  "Mesiac svojou gravitáciou ťahá vodu v moriach, a tak vzniká príliv a odliv.",
  "Vo vesmírnej stanici astronauti spia v spacákoch pripevnených na stene, aby počas spánku neodleteli.",
  "Astronauti si vo vesmíre nesypú soľ ani korenie. Zrniečka by lietali všade, preto ich majú rozpustené v tekutine.",
  "Na vesmírnej stanici sa skoro všetka voda čistí a pije znova, dokonca aj tá z potu a cikania.",
  "Plameň sviečky je vo vesmíre guľatý a modrý.",
  "Astronauti na vesmírnej stanici cvičia každý deň asi dve hodiny, aby im neoslabli svaly a kosti.",
  "Skafander je ako malá vesmírna loď. Má v sebe vzduch, kúrenie aj chladenie.",
  "Vesmírna stanica je veľká skoro ako futbalové ihrisko.",
  "Vesmírnu stanicu môžeš niekedy vidieť aj zo Zeme. Vyzerá ako jasná hviezda, ktorá rýchlo letí a nebliká.",
  "Vo vesmíre astronautom jedlo chutí slabšie, preto majú radi pikantné omáčky.",
  "Vo vesmíre zvuk nepočuť, ale vo vesmírnej stanici je vzduch, takže tam sa astronauti normálne rozprávajú.",
  "Keby si vo vesmírnej stanici pustila loptu, nespadla by, ale vznášala by sa.",
  "Prvý človek vo vesmíre bol Jurij Gagarin v roku 1961. Jeho let trval menej ako dve hodiny.",
  "Prvá žena vo vesmíre bola Valentina Tereškovová v roku 1963.",
  "Prvý človek na Mesiaci bol Neil Armstrong v roku 1969.",
  "Prvý Slovák vo vesmíre bol Ivan Bella. V roku 1999 letel na vesmírnu stanicu Mir.",
  "Posledný človek, ktorý sa prechádzal po Mesiaci, Eugene Cernan, mal slovenské korene.",
  "Kozmonaut a astronaut je to isté. Len v Rusku sa im hovorilo kozmonauti.",
  "Psy Belka a Strelka boli prvé zvieratká, ktoré obleteli Zem a vrátili sa domov živé.",
  "Do vesmíru leteli aj opice, myši, pavúky, ryby a dokonca aj medúzy.",
  "Raketa musí letieť rýchlosťou asi 28 000 kilometrov za hodinu, aby nespadla späť na Zem.",
  "Rakety zvyčajne štartujú smerom na východ, lebo im pri tom pomáha otáčanie Zeme.",
  "Na Marse jazdia robotické autíčka, ktorým sa hovorí rovery. Jeden z nich sa volá Perseverance.",
  "Malý vrtuľník Ingenuity bol prvý stroj, ktorý lietal na inej planéte, na Marse.",
  "Na Marse bývajú obrovské prachové búrky. Niekedy zakryjú celú planétu.",
  "Mars má dva malé mesiace: Phobos a Deimos. Ich mená znamenajú Strach a Hrôza.",
  "Na Marse je obrovský kaňon. Je dlhší ako cesta z Bratislavy do Moskvy a späť!",
  "Do Zeme by sa zmestilo asi šesť Marsov.",
  "Jupiterov mesiac Io má stovky sopiek.",
  "Pod ľadom na Jupiterovom mesiaci Európa je obrovský oceán.",
  "Ganymedes, mesiac Jupitera, je väčší ako planéta Merkúr.",
  "Jeden deň na Jupiteri trvá iba asi 10 hodín.",
  "Na Jupiteri ani Saturne nie je pevná zem. Sú to obrovské gule plynu.",
  "Saturnov mesiac Titan má jazerá a rieky, ale nie z vody. Sú z tekutého plynu metánu.",
  "Saturn má na severnom póle búrku v tvare šesťuholníka.",
  "Venuša ani Merkúr nemajú žiadny mesiac.",
  "Pluto je trpasličia planéta a na jeho povrchu je veľké ľadové srdce.",
  "Na Plute by si mala narodeniny iba raz za 248 rokov, lebo tak dlho tam trvá jeden rok.",
  "Zem letí okolo Slnka rýchlosťou asi 30 kilometrov za sekundu, a my to vôbec necítime.",
  "Zem nie je úplne guľatá. Na rovníku je trochu tučnejšia.",
  "Zem je jediná planéta, o ktorej vieme, že na nej žijú zvieratá a rastú rastliny.",
  "Astronautom sa Zem z vesmíru zdá modrá, preto sa jej hovorí Modrá planéta.",
  "Polárna žiara vzniká, keď zo Slnka priletia neviditeľné čiastočky a rozsvietia vzduch vysoko nad Zemou.",
  "Vo vesmíre ďaleko od hviezd je strašná zima, skoro mínus 270 stupňov!",
  "Slnko je staré asi 4 a pol miliardy rokov.",
  "O veľa miliárd rokov sa Slnko nafúkne a stane sa z neho červený obor.",
  "Čierna diera má takú silnú gravitáciu, že z nej nevie uniknúť ani svetlo.",
  "Vo vesmíre sú miliardy galaxií a v každej sú miliardy hviezd.",
  "Galaxie majú rôzne tvary. Niektoré vyzerajú ako špirála, iné ako vajíčko.",
  "Galaxiu Andromedu môžeš za tmavej noci vidieť aj bez ďalekohľadu. Je to najvzdialenejšia vec, ktorú vidíš len očami.",
  "Ďalekohľad Jamesa Webba vidí svetlo, ktoré vyletelo, keď bol vesmír ešte úplne mladý.",
  "Hubblov ďalekohľad obieha okolo Zeme už od roku 1990.",
  "Sonda Voyager 1 letí vesmírom od roku 1977. Je najďalej od Zeme zo všetkého, čo ľudia vyrobili.",
  "Na sondách Voyager je zlatá platňa so zvukmi a hudbou zo Zeme, keby ju raz našli mimozemšťania. 👽",
  "Hviezdy na oblohe blikajú, lebo ich svetlo prechádza cez nepokojný vzduch nad nami.",
  "Planéty na oblohe neblikajú ako hviezdy, svietia pokojne.",
  "Najjasnejšia „hviezda“ na večernej oblohe býva často planéta Venuša. Hovorí sa jej Večernica.",
  "Na oblohe nájdeš Veľký voz: sedem hviezd, ktoré vyzerajú ako vozík alebo naberačka.",
  "Polárka stojí na oblohe skoro stále na tom istom mieste. Podľa nej sa kedysi orientovali námorníci.",
  "Asteroidy sú kamene, ktoré obiehajú okolo Slnka. Najviac ich je medzi Marsom a Jupiterom.",
  "Vedci si myslia, že dinosaury vyhynuli aj preto, lebo na Zem kedysi dopadol obrovský asteroid.",
  "Na Zem každý deň popadajú tony drobného vesmírneho prachu.",
];

// výročia: v daný deň majú prednosť pred bežnou správou
const DATED_FACTS = {
  "02-18": "Dnes je výročie! 18. februára 1930 objavil Clyde Tombaugh Pluto. 🪐",
  "02-20": "Dnes je výročie! 20. februára 1999 odštartoval Ivan Bella, prvý Slovák vo vesmíre! 🇸🇰🚀",
  "03-13": "Dnes je výročie! 13. marca 1781 objavil William Herschel planétu Urán ďalekohľadom vo svojej záhrade. 🔭",
  "04-12": "Dnes je výročie! 12. apríla 1961 letel Jurij Gagarin ako prvý človek do vesmíru! 🚀",
  "04-24": "Dnes je výročie! 24. apríla 1990 vyletel do vesmíru Hubblov ďalekohľad. 🔭",
  "06-16": "Dnes je výročie! 16. júna 1963 letela Valentina Tereškovová ako prvá žena do vesmíru! 👩‍🚀",
  "07-20": "Dnes je výročie! 20. júla 1969 pristáli prví ľudia na Mesiaci! 🌕👨‍🚀",
  "09-05": "Dnes je výročie! 5. septembra 1977 odštartovala sonda Voyager 1. Letí dodnes! 🛰️",
  "10-04": "Dnes je výročie! 4. októbra 1957 obletela Zem prvá umelá družica Sputnik. Vedela iba pípať! 🛰️",
  "11-03": "Dnes je výročie! 3. novembra 1957 letela do vesmíru fenka Lajka. 🐕",
  "12-14": "Dnes je výročie! 14. decembra 1972 odišli z Mesiaca zatiaľ poslední ľudia. Jeden z nich, Eugene Cernan, mal slovenské korene. 🌕",
  "12-25": "Na Vianoce 2021 odštartoval obrovský ďalekohľad Jamesa Webba. 🎄🔭",
};

function showFact() {
  const now = new Date();
  const day = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 86400000);
  const key = String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");
  $("#fact-text").textContent = DATED_FACTS[key] || FACTS[day % FACTS.length];
  const total = totalStars();
  $("#total-stars").textContent = total;
  const next = STICKERS.find((st) => st.cost > total);
  $("#next-sticker").textContent = next
    ? `🎁 Ďalšia nálepka ${next.e} pri ${next.cost} ⭐ (chýba ${next.cost - total})`
    : "🎁 Máš všetky nálepky! 🏆";
  quiz.refreshBtn();
}

/* ---------------- Navigácia medzi obrazovkami ---------------- */
let currentScreen = "home";
function go(name) {
  if ((name === "alive" || name === "game" || name === "feed" || name === "hop") && !creature.img) name = "draw";
  $$(".screen").forEach((s) => s.classList.remove("active"));
  $("#screen-" + name).classList.add("active");
  currentScreen = name;
  if (name === "home") showFact();
  if (name === "draw") $("#btn-back-alive").hidden = !creature.img;
  if (name === "galaxy") renderGalaxy();
  if (name === "alive") alive.start(); else { alive.stop(); stickers.hide(); }
  if (name === "game") game.enter(); else game.stop();
  if (name === "feed") feed.enter(); else feed.stop();
  if (name === "hop") hop.enter(); else hop.stop();
  if (name === "trip") trip.enter(); else trip.stop();
  if (name === "sky") sky.enter(); else sky.stop();
}
document.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-go]");
  if (btn) { sfx.pop(); go(btn.dataset.go); }
});

/* =========================================================
   1) KRESLENIE
   ========================================================= */
const draw = (() => {
  const canvas = $("#draw-canvas");
  const ctx = canvas.getContext("2d");
  const COLORS = ["#222222", "#ff4d6d", "#ff9f1c", "#ffd60a", "#4ee08a", "#2ec4b6",
                  "#4fc3ff", "#3a5bff", "#a77bff", "#ff6fb5", "#8d5524", "#ffffff"];
  let color = "#4ee08a";
  let brush = "normal";
  let size = 18;
  let hue = 0;
  let drawing = false;
  let last = null;
  const undoStack = [];

  // paleta
  const pal = $("#palette");
  COLORS.forEach((c) => {
    const b = document.createElement("button");
    b.className = "swatch" + (c === color ? " active" : "");
    b.style.background = c;
    b.onclick = () => {
      color = c;
      $$(".swatch").forEach((s) => s.classList.remove("active"));
      b.classList.add("active");
      if (brush === "eraser" || brush === "rainbow") setBrush("normal");
      sfx.pop();
    };
    pal.appendChild(b);
  });

  function setBrush(name) {
    brush = name;
    $$("#brushes .tool").forEach((t) => t.classList.toggle("active", t.dataset.brush === name));
  }
  $$("#brushes .tool").forEach((t) => (t.onclick = () => { setBrush(t.dataset.brush); sfx.pop(); }));
  $$("#sizes .tool").forEach((t) => (t.onclick = () => {
    size = +t.dataset.size;
    $$("#sizes .tool").forEach((s) => s.classList.toggle("active", s === t));
    sfx.pop();
  }));

  function saveUndo() {
    undoStack.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
    if (undoStack.length > 25) undoStack.shift();
  }
  $("#btn-undo").onclick = () => {
    const img = undoStack.pop();
    if (img) ctx.putImageData(img, 0, 0);
    sfx.pop();
  };
  $("#btn-clear").onclick = () => {
    saveUndo();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    sfx.deflate();
  };

  function pos(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * canvas.width,
      y: ((e.clientY - r.top) / r.height) * canvas.height,
    };
  }

  function drawStar(x, y, r, fill) {
    ctx.save();
    ctx.fillStyle = fill;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (Math.PI / 5) * i - Math.PI / 2;
      const rr = i % 2 ? r * 0.45 : r;
      ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function stroke(a, b) {
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = size;
    ctx.globalCompositeOperation = brush === "eraser" ? "destination-out" : "source-over";

    if (brush === "sparkle") {
      const dist = Math.hypot(b.x - a.x, b.y - a.y);
      const steps = Math.max(1, dist / 6);
      for (let i = 0; i < steps; i++) {
        const t = i / steps;
        const x = a.x + (b.x - a.x) * t + rand(-size, size);
        const y = a.y + (b.y - a.y) * t + rand(-size, size);
        if (Math.random() < 0.35) drawStar(x, y, rand(size * 0.3, size * 0.7), pick([color, "#ffe27a", "#ffffff", "#ff9ee0"]));
        else { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, rand(1, size / 5), 0, 7); ctx.fill(); }
      }
    } else {
      if (brush === "rainbow") { hue = (hue + 4) % 360; ctx.strokeStyle = `hsl(${hue},95%,60%)`; }
      else ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = "source-over";
  }

  canvas.addEventListener("pointerdown", (e) => {
    sfx.unlock();
    canvas.setPointerCapture(e.pointerId);
    saveUndo();
    drawing = true;
    last = pos(e);
    stroke(last, { x: last.x + 0.1, y: last.y + 0.1 });
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!drawing) return;
    const p = pos(e);
    stroke(last, p);
    last = p;
  });
  const end = () => { drawing = false; last = null; };
  canvas.addEventListener("pointerup", end);
  canvas.addEventListener("pointercancel", end);

  /** Vystrihne nakreslenú časť (bez prázdneho okraja). Vráti canvas alebo null. */
  function cropDrawing() {
    const { width: w, height: h } = canvas;
    const data = ctx.getImageData(0, 0, w, h).data;
    let minX = w, minY = h, maxX = -1, maxY = -1;
    for (let y = 0; y < h; y += 2) {
      for (let x = 0; x < w; x += 2) {
        if (data[(y * w + x) * 4 + 3] > 20) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < 0 || (maxX - minX < 20 && maxY - minY < 20)) return null;
    const pad = 12;
    minX = Math.max(0, minX - pad); minY = Math.max(0, minY - pad);
    maxX = Math.min(w, maxX + pad); maxY = Math.min(h, maxY + pad);
    const out = document.createElement("canvas");
    out.width = maxX - minX;
    out.height = maxY - minY;
    out.getContext("2d").drawImage(canvas, minX, minY, out.width, out.height, 0, 0, out.width, out.height);
    return out;
  }

  function clear() { saveUndo(); ctx.clearRect(0, 0, canvas.width, canvas.height); }

  /* Každá vec má vlastný papier, aby sa mimozemšťan nikdy nepomiešal s planétou. */
  const MODES = {
    alien: "Nakresli mimozemšťana 👽",
    planet: "Nakresli planétu 🪐",
    rocket: "Nakresli raketu 🚀",
  };
  const sheets = {};
  let mode = "alien";
  let editing = false;   // true = prekresľujeme mimozemšťana, ktorý už žije

  function setMode(m) {
    if (m !== mode) {
      sheets[mode] = ctx.getImageData(0, 0, canvas.width, canvas.height);
      mode = m;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (sheets[m]) ctx.putImageData(sheets[m], 0, 0);
      undoStack.length = 0;
    }
    $("#draw-title").textContent = MODES[mode];
    $("#btn-bring-alive").hidden = mode !== "alien";
    $("#btn-to-space").hidden = mode === "alien";
    $("#btn-to-space").textContent = mode === "rocket" ? "🚀 Do vesmíru!" : "🪐 Do vesmíru!";
    $$("#modes .tool").forEach((t) => t.classList.toggle("active", t.dataset.mode === mode));
  }
  $$("#modes .tool").forEach((t) => (t.onclick = () => { sfx.pop(); setMode(t.dataset.mode); }));

  /** Na papier mimozemšťana dá práve žijúceho mimozemšťana, aby sa dal prekresliť. */
  function editCreature(img) {
    setMode("alien");
    saveUndo();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const k = Math.min(1, (canvas.width * 0.9) / img.width, (canvas.height * 0.9) / img.height);
    const w = img.width * k, h = img.height * k;
    ctx.drawImage(img, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
    editing = true;
  }

  return {
    cropDrawing, clear, setMode, editCreature,
    get mode() { return mode; },
    get editing() { return editing; },
    newAlien() { editing = false; },
  };
})();

/* ---------------- Aktuálny mimozemšťan ---------------- */
const creature = { img: null, dataUrl: null, name: "", id: null, stickers: [] };

function setCreature(dataUrl, name = "", id = null, stickers = []) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      creature.img = img;
      creature.dataUrl = dataUrl;
      creature.name = name;
      creature.id = id;
      creature.stickers = stickers.map((st) => ({ ...st }));
      $("#creature-name").value = name;
      resolve();
    };
    img.src = dataUrl;
  });
}


/* =========================================================
   NÁLEPKY — odomykajú sa za hviezdy nazbierané v hre
   (hviezdy sa neminú, nálepka zostane navždy odomknutá)
   ========================================================= */
const STICKERS = [
  { e: "🎀", cost: 0,   at: "head" },
  { e: "🕶️", cost: 5,   at: "eyes" },
  { e: "🎩", cost: 15,  at: "head" },
  { e: "🌸", cost: 25,  at: "side" },
  { e: "👑", cost: 40,  at: "head" },
  { e: "🦋", cost: 55,  at: "side" },
  { e: "🧢", cost: 75,  at: "head" },
  { e: "💖", cost: 100, at: "body" },
  { e: "🥽", cost: 125, at: "eyes" },
  { e: "🪐", cost: 150, at: "side" },
  { e: "🦄", cost: 200, at: "side" },
  { e: "🌈", cost: 250, at: "head" },
  { e: "🍕", cost: 300, at: "side" },
  { e: "🎉", cost: 400, at: "head" },
];
// kam sa nálepka prilepí (zlomok šírky/výšky od stredu kresby) a aká je veľká
const STICKER_SPOTS = {
  head: { x: 0, y: -0.55, w: 0.55 },
  eyes: { x: 0, y: -0.22, w: 0.62 },
  body: { x: 0, y: 0.18, w: 0.35 },
  side: { x: 0.42, y: -0.05, w: 0.35 },
};
const STICKER_ZOOM = [1, 1.4, 0.7];   // ťuknutie na nálepku mení veľkosť dookola

function totalStars() { return store.get("totalStars", 0); }
function isUnlocked(st) { return totalStars() >= st.cost; }

/** Pripíše hviezdy a vráti nálepky, ktoré sa práve odomkli. */
function bankStars(n) {
  const before = totalStars();
  if (n <= 0) return [];
  store.set("totalStars", before + n);
  return STICKERS.filter((st) => st.cost > before && st.cost <= before + n);
}

/** Nakreslí nálepky; ctx musí mať počiatok v strede kresby veľkosti w × h. */
function drawStickers(c, list, w, h) {
  if (!list || !list.length) return;
  c.save();
  c.textAlign = "center";
  c.textBaseline = "middle";
  list.forEach((st) => {
    c.font = `${Math.round(stickerPx(st, w))}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",serif`;
    c.fillText(st.e, st.x * w, st.y * h);
  });
  c.restore();
}
function stickerPx(st, w) { return Math.max(10, st.w * w * STICKER_ZOOM[st.k || 0]); }

const stickers = (() => {
  const tray = $("#sticker-tray");
  const list = $("#sticker-list");

  function render() {
    list.innerHTML = "";
    STICKERS.forEach((st) => {
      const b = document.createElement("button");
      const open = isUnlocked(st);
      b.className = "sticker" + (open ? "" : " locked");
      b.innerHTML = open ? st.e : `<span class="em">${st.e}</span><span class="lock">🔒 ${st.cost}⭐</span>`;
      b.onclick = () => {
        if (!open) {
          sfx.boing();
          toast(`Ešte ti chýba ${st.cost - totalStars()} ⭐ — leť zbierať! 🚀`);
          return;
        }
        add(st);
      };
      list.appendChild(b);
    });
  }

  function add(st) {
    const spot = STICKER_SPOTS[st.at];
    // rovnaký typ na tom istom mieste? posuň ho kúsok vedľa
    const same = creature.stickers.filter((x) => x.at === st.at).length;
    const side = st.at === "side" && same % 2 ? -1 : 1;
    creature.stickers.push({
      e: st.e, at: st.at, k: 0, w: spot.w,
      x: spot.x * side + (st.at === "side" ? 0 : same * 0.08),
      y: spot.y + (st.at === "side" ? Math.floor(same / 2) * 0.2 : same * 0.05),
    });
    sfx.star();
    alive.say(pick(["Paráda!", "Som krásny!", "Juj, to sa mi páči!", "Wow!"]));
    if (!store.get("stickerHint", false)) {
      store.set("stickerHint", true);
      toast("Nálepku môžeš ťahať prstom, ťuknutím zmeníš veľkosť 👆");
    }
    persist();
  }

  /** Ak je mimozemšťan už v galaxii, nálepky sa mu uložia hneď. */
  function persist() {
    if (!creature.id) return;
    const all = getGalaxy();
    const item = all.find((x) => x.id === creature.id);
    if (item) { item.stickers = creature.stickers; store.set("galaxy", all); }
  }

  $("#btn-stickers").onclick = () => {
    sfx.pop();
    const show = !tray.classList.contains("show");
    tray.classList.toggle("show", show);
    if (show) render();
  };
  $("#btn-stickers-clear").onclick = () => {
    if (!creature.stickers.length) return;
    creature.stickers = [];
    sfx.deflate();
    alive.say("Hops, som zase holý!");
    persist();
  };

  return { render, persist, hide: () => tray.classList.remove("show") };
})();

$("#btn-bring-alive").onclick = async () => {
  sfx.unlock();
  const cropped = draw.cropDrawing();
  if (!cropped) { toast("Najprv niečo nakresli! 🖍️"); sfx.boing(); return; }
  if (draw.editing && creature.img) {
    await setCreature(cropped.toDataURL("image/png"), creature.name, creature.id, creature.stickers);
  } else {
    await setCreature(cropped.toDataURL("image/png"));
  }
  draw.newAlien();
  sfx.spin();
  go("alive");
  alive.react("appear");
};

/* ---------------- Vlastné planéty a rakety (lietajú v pozadí hry) ---------------- */
function getSpace() { return store.get("space", []); }

/** Zmenší kresbu, aby sa do pamäte prehliadača zmestilo veľa planét. */
function shrink(c, max = 320) {
  const k = Math.min(1, max / Math.max(c.width, c.height));
  if (k === 1) return c;
  const o = document.createElement("canvas");
  o.width = Math.round(c.width * k); o.height = Math.round(c.height * k);
  o.getContext("2d").drawImage(c, 0, 0, o.width, o.height);
  return o;
}

$("#btn-back-alive").onclick = () => { sfx.pop(); go("alive"); };
$("#space-done-play").onclick = () => { sfx.pop(); $("#space-done").classList.remove("show"); go("game"); };
$("#space-done-alive").onclick = () => { sfx.pop(); $("#space-done").classList.remove("show"); go("alive"); };
$("#space-done-draw").onclick = () => { sfx.pop(); $("#space-done").classList.remove("show"); };
$("#btn-to-space").onclick = () => {
  sfx.unlock();
  const kind = draw.mode;
  if (kind === "alien") return;
  const drawing = draw.cropDrawing();
  if (!drawing) { toast("Najprv niečo nakresli! 🖍️"); sfx.boing(); return; }
  const list = getSpace();
  list.push({ id: Date.now().toString(36), kind, img: shrink(drawing).toDataURL("image/png") });
  if (!store.set("space", list)) { toast("Vesmír je plný 😮 Vymaž niečo v galaxii."); sfx.boing(); return; }
  draw.clear();
  sfx.spin();
  // ponúkni hneď ísť lietať s mimozemšťanom, ktorého už má (netreba ho kresliť znova)
  const rocket = kind === "rocket";
  $("#space-done-title").textContent = rocket ? "Raketa štartuje! 🚀" : "Planéta letí do vesmíru! 🪐";
  const has = !!creature.img;
  const who = creature.name.trim() || "tvoj mimozemšťan";
  $("#space-done-text").textContent = has
    ? `Uvidíš ju v hre. Poletí ${who} okolo nej?`
    : "Uvidíš ju v hre. Teraz nakresli mimozemšťana, ktorý okolo nej poletí! 👽";
  $("#space-done-play").hidden = !has;
  $("#space-done-alive").hidden = !has;
  $("#space-done").classList.add("show");
};

// domov -> "Čo nakreslíš?"
$("#btn-draw-menu").onclick = () => { sfx.pop(); $("#draw-menu").classList.add("show"); };
$("#draw-menu-cancel").onclick = () => { sfx.pop(); $("#draw-menu").classList.remove("show"); };
$$("#draw-menu [data-draw]").forEach((b) => (b.onclick = () => {
  sfx.pop();
  $("#draw-menu").classList.remove("show");
  draw.setMode(b.dataset.draw);
  if (b.dataset.draw === "alien") draw.newAlien();
  go("draw");
}));
$("#btn-edit-alien").onclick = () => { sfx.pop(); draw.editCreature(creature.img); go("draw"); };

$("#creature-name").addEventListener("input", (e) => { creature.name = e.target.value; });

/* =========================================================
   2) OŽIVENIE — mimozemšťan sa hýbe, žmurká a robí hlúposti
   ========================================================= */
const alive = (() => {
  const canvas = $("#alive-canvas");
  const ctx = canvas.getContext("2d");
  let raf = null;
  let t = 0;
  let pointer = { x: 0, y: 0 };
  let eyes = [];          // pozícia zreníc (s oneskorením)
  let blink = 0;
  let nextBlink = 2;
  let action = null;      // aktuálna reakcia
  let particles = [];
  let bubbles = [];
  let lastTap = 0;
  let hintHidden = false;
  let drag = null;        // práve ťahaná nálepka

  function resize() {
    const r = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = r.width * dpr;
    canvas.height = r.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function layout() {
    const r = canvas.getBoundingClientRect();
    const img = creature.img;
    const scale = Math.min((r.width * 0.7) / img.width, (r.height * 0.75) / img.height, 2.5);
    const w = img.width * scale, h = img.height * scale;
    return { cx: r.width / 2, cy: r.height / 2 + 10, w, h };
  }

  function eyeSpots(L) {
    const er = clamp(Math.min(L.w, L.h) * 0.13, 14, 48);
    return [
      { x: -L.w * 0.17, y: -L.h * 0.22, r: er },
      { x: L.w * 0.17, y: -L.h * 0.22, r: er },
    ];
  }

  const REACTIONS = ["sneeze", "burp", "inflate", "giggle", "spin"];
  let lastReaction = null;

  function react(kind) {
    if (!kind) {
      do { kind = pick(REACTIONS); } while (kind === lastReaction);
    }
    lastReaction = kind;
    action = { kind, t: 0 };
    const L = layout();
    const mouth = { x: L.cx, y: L.cy + L.h * 0.1 };
    switch (kind) {
      case "appear":
        say(pick(["Ahoj!", "Kde to som?", "Bľabľa!", "Ja žijem!"]));
        sfx.giggle();
        break;
      case "sneeze":
        say("Hap... hap...", 0);
        setTimeout(() => {
          say("HAPČÍ!");
          for (let i = 0; i < 40; i++) particles.push({
            x: mouth.x, y: mouth.y, vx: rand(-6, 6), vy: rand(-3, 4),
            r: rand(3, 9), c: pick(["#b6ff6b", "#8cf5a8", "#e8ffd0"]), life: 1, g: 0.15,
          });
        }, 380);
        sfx.sneeze();
        break;
      case "burp":
        say("GRRG! 🌈");
        for (let i = 0; i < 70; i++) {
          const a = rand(-Math.PI * 0.85, -Math.PI * 0.15);
          const s = rand(3, 9);
          particles.push({
            x: mouth.x, y: mouth.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
            r: rand(4, 10), c: `hsl(${(i * 12) % 360},95%,60%)`, life: 1, g: 0.08,
          });
        }
        sfx.burp();
        break;
      case "inflate":
        say("Fffffff...");
        sfx.inflate();
        setTimeout(() => { if (action && action.kind === "inflate") { say("PFFFRRT!"); sfx.deflate(); } }, 900);
        break;
      case "giggle":
        say(pick(["Hihihi!", "To štekliiií!", "Chichichi!"]));
        sfx.giggle();
        break;
      case "spin":
        say("Juchúúú!");
        sfx.spin();
        break;
    }
  }

  function say(text, delay = 0) {
    const L = layout();
    const eyeTop = L.cy - L.h * 0.22 - eyeSpots(L)[0].r;
    const y = Math.max(40, Math.min(L.cy - L.h / 2, eyeTop) - 40);
    const x = clamp(L.cx + L.w * 0.25, 120, canvas.getBoundingClientRect().width - 120);
    setTimeout(() => bubbles.push({ text, x, y, life: 1 }), delay);
  }

  function drawEye(x, y, r, look) {
    // biela časť
    ctx.fillStyle = "#fff";
    ctx.strokeStyle = "#222";
    ctx.lineWidth = Math.max(2, r * 0.12);
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // zrenica (googly)
    const pr = r * 0.5;
    const max = r - pr - 2;
    const px = x + clamp(look.x, -1, 1) * max;
    const py = y + clamp(look.y, -1, 1) * max;
    ctx.fillStyle = "#111";
    ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(px - pr * 0.35, py - pr * 0.35, pr * 0.3, 0, Math.PI * 2); ctx.fill();
    // žmurknutie
    if (blink > 0) {
      const lid = Math.sin(blink * Math.PI) * r * 2;
      ctx.save();
      ctx.beginPath(); ctx.arc(x, y, r + 1, 0, Math.PI * 2); ctx.clip();
      ctx.fillStyle = "#c9a0ff";
      ctx.fillRect(x - r - 2, y - r - 2, r * 2 + 4, lid);
      ctx.restore();
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
    }
  }

  function frame() {
    const dt = 1 / 60;
    t += dt;
    const r = canvas.getBoundingClientRect();
    ctx.clearRect(0, 0, r.width, r.height);
    const L = layout();

    // základné "dýchanie"
    let sx = 1 + Math.sin(t * 3) * 0.04;
    let sy = 1 - Math.sin(t * 3) * 0.04;
    let rot = Math.sin(t * 1.7) * 0.05;
    let ox = 0, oy = Math.sin(t * 2) * 6;

    if (action) {
      action.t += dt;
      const a = action.t;
      switch (action.kind) {
        case "appear": {
          const k = Math.min(1, a / 0.6);
          const s = k < 1 ? 1 - Math.cos(k * Math.PI * 3) * (1 - k) * 0.5 : 1;
          sx *= s * k; sy *= s * k;
          if (a > 0.8) action = null;
          break;
        }
        case "sneeze":
          if (a < 0.38) { sy *= 1 + a * 0.4; sx *= 1 - a * 0.2; rot -= a * 0.3; }
          else if (a < 0.7) { const k = (a - 0.38) / 0.32; ox = rand(-8, 8) * (1 - k); sy *= 0.85 + k * 0.15; sx *= 1.15 - k * 0.15; rot += 0.15 * (1 - k); }
          else action = null;
          break;
        case "burp":
          if (a < 0.6) { sx *= 1 + Math.sin(a * 30) * 0.06; sy *= 1 - Math.sin(a * 30) * 0.06; }
          else action = null;
          break;
        case "inflate":
          if (a < 0.9) { const k = a / 0.9; sx *= 1 + k * 0.6; sy *= 1 + k * 0.6; ox = Math.sin(a * 40) * k * 3; }
          else if (a < 1.5) { const k = (a - 0.9) / 0.6; const s = 1.6 - k * 0.6; sx *= s; sy *= s; ox = rand(-15, 15) * (1 - k); oy -= Math.sin(k * Math.PI) * 60; rot += Math.sin(a * 50) * 0.3 * (1 - k); }
          else action = null;
          break;
        case "giggle":
          if (a < 0.8) { rot += Math.sin(a * 45) * 0.12; oy -= Math.abs(Math.sin(a * 20)) * 12; }
          else action = null;
          break;
        case "spin":
          if (a < 0.9) { rot += (a / 0.9) * Math.PI * 2; oy -= Math.sin((a / 0.9) * Math.PI) * 80; }
          else action = null;
          break;
      }
    }

    // žmurkanie
    nextBlink -= dt;
    if (nextBlink <= 0 && blink <= 0) { blink = 0.001; nextBlink = rand(2, 5); }
    if (blink > 0) { blink += dt * 6; if (blink >= 1) blink = 0; }

    // tieň
    ctx.fillStyle = "rgba(0,0,0,.25)";
    ctx.beginPath();
    ctx.ellipse(L.cx, L.cy + L.h / 2 + 18, L.w * 0.35 * (1 - oy / -200), 12, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(L.cx + ox, L.cy + oy + L.h / 2);   // kotva dole -> "squash" vyzerá prirodzene
    ctx.rotate(rot);
    ctx.scale(sx, sy);
    ctx.translate(0, -L.h / 2);
    ctx.drawImage(creature.img, -L.w / 2, -L.h / 2, L.w, L.h);

    // oči sledujú prst / myš
    const spots = eyeSpots(L);
    spots.forEach((s, i) => {
      const worldX = L.cx + s.x, worldY = L.cy + s.y;
      const target = { x: (pointer.x - worldX) / 150, y: (pointer.y - worldY) / 150 };
      if (!eyes[i]) eyes[i] = { x: 0, y: 0, vx: 0, vy: 0 };
      const e = eyes[i];
      // pružinka -> zrenice sa trochu "hompáľajú"
      e.vx += (target.x - e.x) * 0.15; e.vy += (target.y - e.y) * 0.15;
      e.vx *= 0.75; e.vy *= 0.75;
      e.x += e.vx; e.y += e.vy;
      drawEye(s.x, s.y, s.r, e);
    });
    drawStickers(ctx, creature.stickers, L.w, L.h);
    ctx.restore();

    // čiastočky
    particles = particles.filter((p) => p.life > 0);
    particles.forEach((p) => {
      p.x += p.vx; p.y += p.vy; p.vy += p.g; p.life -= 0.015;
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.c;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;

    // bubliny s textom
    bubbles = bubbles.filter((b) => b.life > 0);
    bubbles.forEach((b) => {
      b.life -= 0.012; b.y -= 0.6;
      ctx.globalAlpha = Math.min(1, b.life * 2);
      ctx.font = "bold 30px 'Comic Sans MS', 'Comic Neue', system-ui";
      ctx.textAlign = "center";
      const w = ctx.measureText(b.text).width + 30;
      ctx.fillStyle = "#fff";
      roundRect(ctx, b.x - w / 2, b.y - 26, w, 46, 23);
      ctx.fill();
      ctx.fillStyle = "#3a1d6e";
      ctx.fillText(b.text, b.x, b.y + 8);
    });
    ctx.globalAlpha = 1;

    raf = requestAnimationFrame(frame);
  }

  /** Nájde nálepku pod prstom (bez ohľadu na drobné hojdanie animácie). */
  function stickerAt(p) {
    const L = layout();
    for (let i = creature.stickers.length - 1; i >= 0; i--) {
      const st = creature.stickers[i];
      const half = Math.max(28, stickerPx(st, L.w) * 0.55);
      const sx = L.cx + st.x * L.w, sy = L.cy + st.y * L.h;
      if (Math.abs(p.x - sx) < half && Math.abs(p.y - sy) < half) return st;
    }
    return null;
  }

  canvas.addEventListener("pointermove", (e) => {
    const r = canvas.getBoundingClientRect();
    pointer = { x: e.clientX - r.left, y: e.clientY - r.top };
    if (!drag) return;
    const L = layout();
    const dx = pointer.x - drag.start.x, dy = pointer.y - drag.start.y;
    if (Math.hypot(dx, dy) > 8) drag.moved = true;
    drag.st.x = drag.orig.x + dx / L.w;
    drag.st.y = drag.orig.y + dy / L.h;
  });
  const endDrag = () => {
    if (!drag) return;
    const st = drag.st;
    if (!drag.moved) {
      st.k = ((st.k || 0) + 1) % STICKER_ZOOM.length;   // ťuknutie = iná veľkosť
      sfx.pop();
    } else if (Math.abs(st.x) > 0.85 || Math.abs(st.y) > 0.9) {
      // vytiahnutá ďaleko od mimozemšťana -> odlepí sa
      const L = layout();
      for (let i = 0; i < 20; i++) particles.push({
        x: L.cx + st.x * L.w, y: L.cy + st.y * L.h, vx: rand(-4, 4), vy: rand(-4, 2),
        r: rand(3, 7), c: pick(["#ffe27a", "#ff9ee0", "#fff"]), life: 1, g: 0.1,
      });
      creature.stickers = creature.stickers.filter((x) => x !== st);
      sfx.deflate();
    } else sfx.pop();
    drag = null;
    stickers.persist();
  };
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);

  canvas.addEventListener("pointerdown", (e) => {
    sfx.unlock();
    const r = canvas.getBoundingClientRect();
    pointer = { x: e.clientX - r.left, y: e.clientY - r.top };
    const hit = stickerAt(pointer);
    if (hit) {
      canvas.setPointerCapture(e.pointerId);
      drag = { st: hit, start: { ...pointer }, orig: { x: hit.x, y: hit.y }, moved: false };
      return;
    }
    const now = performance.now();
    if (now - lastTap < 300) return;
    lastTap = now;
    if (!hintHidden) { hintHidden = true; $("#alive-hint").style.display = "none"; }
    react();
  });

  window.addEventListener("resize", () => { if (raf) resize(); });

  return {
    start() {
      if (raf || !creature.img) return;
      resize();
      const r = canvas.getBoundingClientRect();
      pointer = { x: r.width / 2, y: r.height / 2 };
      raf = requestAnimationFrame(frame);
    },
    stop() { if (raf) cancelAnimationFrame(raf); raf = null; },
    react,
    say,
  };
})();

function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

/* ---------------- Mimozemský hlas (drž tlačidlo a hovor) ---------------- */
(() => {
  const btn = $("#btn-voice");
  let rec = null, chunks = [], stream = null, starting = false;

  async function startRec() {
    if (rec || starting) return;
    if (!navigator.mediaDevices || !window.MediaRecorder) {
      toast("Tento prehliadač nevie nahrávať 😢");
      return;
    }
    starting = true;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      starting = false;
      toast("Potrebujem povolenie na mikrofón 🎤");
      return;
    }
    starting = false;
    chunks = [];
    rec = new MediaRecorder(stream);
    rec.ondataavailable = (e) => chunks.push(e.data);
    rec.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      const blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
      rec = null;
      if (blob.size < 1500) return;
      const audio = new Audio(URL.createObjectURL(blob));
      audio.preservesPitch = false;
      audio.mozPreservesPitch = false;
      audio.webkitPreservesPitch = false;
      audio.playbackRate = pick([1.7, 1.9, 0.65]);   // vysoký mimozemšťan alebo hlboký obor
      audio.play();
      alive.react("giggle");
    };
    rec.start();
    btn.classList.add("recording");
    btn.textContent = "🔴 Nahrávam...";
  }

  function stopRec() {
    btn.classList.remove("recording");
    btn.textContent = "🎤 Drž a hovor";
    if (rec && rec.state === "recording") rec.stop();
  }

  btn.addEventListener("pointerdown", (e) => { e.preventDefault(); sfx.unlock(); startRec(); });
  btn.addEventListener("pointerup", stopRec);
  btn.addEventListener("pointerleave", stopRec);
  btn.addEventListener("pointercancel", stopRec);
})();

/* =========================================================
   3) GALAXIA — uložené výtvory
   ========================================================= */
function getGalaxy() { return store.get("galaxy", []); }

$("#btn-save").onclick = () => {
  if (!creature.dataUrl) return;
  const list = getGalaxy();
  const name = creature.name.trim() || pick(["Bubu", "Zlatko", "Fifík", "Kozmík", "Pipi", "Glob"]);
  creature.name = name;
  $("#creature-name").value = name;
  if (creature.id) {
    const item = list.find((x) => x.id === creature.id);
    if (item) { item.name = name; item.img = creature.dataUrl; item.stickers = creature.stickers; }
  } else {
    creature.id = Date.now().toString(36);
    list.push({ id: creature.id, name, img: creature.dataUrl, stickers: creature.stickers });
  }
  if (store.set("galaxy", list)) {
    toast(`${name} sa nasťahoval do galaxie! 🪐`);
    sfx.star();
    alive.say("Hurá, mám domov!");
  } else {
    toast("Galaxia je plná 😮 Vymaž niekoho starého.");
  }
};

function renderGalaxy() {
  const grid = $("#galaxy-grid");
  const list = getGalaxy();
  grid.innerHTML = "";
  const space = getSpace();
  $("#galaxy-empty").style.display = list.length || space.length ? "none" : "block";
  list.slice().reverse().forEach((item) => {
    const card = document.createElement("div");
    card.className = "planet-card";
    const img = document.createElement("img");
    img.src = item.img;
    img.alt = item.name;
    if (item.stickers && item.stickers.length) withStickers(item, (url) => (img.src = url));
    const name = document.createElement("div");
    name.className = "name";
    name.textContent = item.name;
    const del = document.createElement("button");
    del.className = "del";
    del.textContent = "✖";
    del.title = "Vymazať";
    del.onclick = (e) => {
      e.stopPropagation();
      if (!confirm(`Naozaj poslať ${item.name} preč z galaxie?`)) return;
      store.set("galaxy", getGalaxy().filter((x) => x.id !== item.id));
      renderGalaxy();
    };
    card.append(img, name, del);
    card.onclick = async () => {
      await setCreature(item.img, item.name, item.id, item.stickers || []);
      sfx.spin();
      go("alive");
      alive.react("appear");
    };
    grid.appendChild(card);
  });

  if (!space.length) return;
  const h = document.createElement("h3");
  h.className = "galaxy-sub";
  h.textContent = "🪐 Moje planéty a rakety";
  grid.appendChild(h);
  space.slice().reverse().forEach((item) => {
    const card = document.createElement("div");
    card.className = "planet-card thing-card";
    const img = document.createElement("img");
    img.src = item.img;
    const label = document.createElement("div");
    label.className = "name";
    label.textContent = item.kind === "rocket" ? "🚀 raketa" : "🪐 planéta";
    const del = document.createElement("button");
    del.className = "del";
    del.textContent = "✖";
    del.title = "Vymazať";
    del.onclick = () => {
      if (!confirm("Naozaj vymazať z vesmíru?")) return;
      store.set("space", getSpace().filter((x) => x.id !== item.id));
      renderGalaxy();
    };
    card.onclick = (e) => {
      if (e.target === del) return;
      sfx.boing();
      img.animate([{ transform: "rotate(0)" }, { transform: "rotate(360deg)" }], 600);
    };
    card.append(img, label, del);
    grid.appendChild(card);
  });
}

/** Obrázok pre galaxiu: kresba aj s nálepkami (tie môžu trčať von, preto okraj). */
function withStickers(item, done) {
  const img = new Image();
  img.onload = () => {
    const w = img.width, h = img.height;
    const c = document.createElement("canvas");
    c.width = Math.round(w * 1.8); c.height = Math.round(h * 1.8);
    const x = c.getContext("2d");
    x.translate(c.width / 2, c.height / 2);
    x.drawImage(img, -w / 2, -h / 2);
    drawStickers(x, item.stickers, w, h);
    done(cropCanvas(c) || c.toDataURL());
  };
  img.src = item.img;
}

/** Oreže priehľadný okraj z canvasu a vráti dataURL. */
function cropCanvas(c) {
  const x = c.getContext("2d");
  const { data } = x.getImageData(0, 0, c.width, c.height);
  let minX = c.width, minY = c.height, maxX = -1, maxY = -1;
  for (let y = 0; y < c.height; y += 2)
    for (let xx = 0; xx < c.width; xx += 2)
      if (data[(y * c.width + xx) * 4 + 3] > 20) {
        if (xx < minX) minX = xx; if (xx > maxX) maxX = xx;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
  if (maxX < 0) return null;
  const o = document.createElement("canvas");
  o.width = maxX - minX + 4; o.height = maxY - minY + 4;
  o.getContext("2d").drawImage(c, minX - 2, minY - 2, o.width, o.height, 0, 0, o.width, o.height);
  return o.toDataURL();
}

/* =========================================================
   4) HRA — let vesmírom s vlastným mimozemšťanom
   ========================================================= */
const game = (() => {
  const canvas = $("#game-canvas");
  const ctx = canvas.getContext("2d");
  let W = 0, H = 0;
  let raf = null;
  let running = false;
  let player, items, bgStars, planets, popups, score, lives, speed, spawnT, cowT, inv, targetY, keys;
  let myPlanets = [], myRockets = [], rockets = [], rocketT = 0;
  // TURBO: chytená raketa ponesie mimozemšťana pár sekúnd
  const TURBO_TIME = 5;
  let turbo = 0, ride = null, flyOff = null;
  const thingImgs = new Map();   // načítané obrázky jej planét a rakiet

  function myThings(kind) {
    return getSpace().filter((t) => t.kind === kind).map((t) => {
      if (!thingImgs.has(t.id)) { const i = new Image(); i.src = t.img; thingImgs.set(t.id, i); }
      return thingImgs.get(t.id);
    });
  }

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function reset() {
    resize();
    const size = clamp(Math.min(W, H) * 0.16, 60, 120);
    const img = creature.img;
    const s = size / Math.max(img.width, img.height);
    player = { x: W * 0.18, y: H / 2, w: img.width * s, h: img.height * s, vy: 0, wob: 0 };
    targetY = H / 2;
    items = []; popups = [];
    score = 0; lives = 3; speed = 4; spawnT = 0; cowT = rand(8, 14); inv = 0;
    keys = {};
    bgStars = Array.from({ length: 120 }, () => ({ x: rand(0, W), y: rand(0, H), z: rand(0.2, 1) }));
    myPlanets = myThings("planet");
    myRockets = myThings("rocket");
    rockets = []; rocketT = rand(6, 9);
    turbo = 0; ride = null; flyOff = null;
    // jej vlastná planéta je vidieť hneď od začiatku
    planets = Array.from({ length: 3 }, (_, i) => newPlanet(W * (0.3 + i * 0.4), i === 1));
    updateHud();
  }

  function newPlanet(x = W + 200, mine = false) {
    const p = { x, y: rand(H * 0.1, H * 0.9), r: rand(30, 90), hue: rand(0, 360), ring: Math.random() < 0.4 };
    if (myPlanets.length && (mine || Math.random() < 0.6)) {
      p.img = pick(myPlanets);
      p.r = clamp(Math.min(W, H) * rand(0.12, 0.2), 50, 130);
      p.rot = 0; p.vr = rand(-0.004, 0.004);
    }
    return p;
  }

  /** Nakreslí obrázok tak, aby sa zmestil do štvorca 2r × 2r. */
  function drawFit(img, x, y, r, rot = 0) {
    if (!img.complete || !img.naturalWidth) return;
    const k = (2 * r) / Math.max(img.naturalWidth, img.naturalHeight);
    const w = img.naturalWidth * k, h = img.naturalHeight * k;
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();
  }

  /** Raketa: jej kresba, alebo 🚀 otočená tak, aby mierila doprava. */
  function drawRide(img, x, y, r) {
    if (img) { drawFit(img, x, y, r); return; }
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4);
    ctx.font = `${Math.round(r * 1.6)}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",serif`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("🚀", 0, 0);
    ctx.restore();
  }

  function updateHud() {
    $("#score").textContent = score;
    $("#hearts").textContent = "❤️".repeat(lives) + "🖤".repeat(3 - lives);
  }

  function spawn() {
    const r = Math.random();
    if (r < 0.55) items.push({ type: "star", x: W + 40, y: rand(50, H - 40), r: 20, rot: 0 });
    else items.push({ type: "rock", x: W + 60, y: rand(50, H - 40), r: rand(24, 44), rot: 0, vr: rand(-0.05, 0.05), vy: rand(-0.6, 0.6) });
  }

  function drawStarShape(x, y, r, rot, fill) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(rot);
    ctx.fillStyle = fill;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (Math.PI / 5) * i - Math.PI / 2;
      const rr = i % 2 ? r * 0.45 : r;
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function drawRock(it) {
    ctx.save();
    ctx.translate(it.x, it.y); ctx.rotate(it.rot);
    ctx.fillStyle = "#8a7f9e";
    ctx.beginPath();
    for (let i = 0; i < 9; i++) {
      const a = (Math.PI * 2 * i) / 9;
      const rr = it.r * (0.85 + ((i * 37) % 10) / 50);
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#6b6180";
    ctx.beginPath(); ctx.arc(-it.r * 0.3, -it.r * 0.2, it.r * 0.22, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(it.r * 0.35, it.r * 0.25, it.r * 0.15, 0, 7); ctx.fill();
    ctx.restore();
  }

  function popup(text, x, y, color = "#ffe27a") { popups.push({ text, x, y, life: 1, color }); }

  function loop() {
    if (!running) return;
    // --- ovládanie
    if (keys.ArrowUp || keys.w) targetY -= 9;
    if (keys.ArrowDown || keys.s) targetY += 9;
    targetY = clamp(targetY, player.h / 2, H - player.h / 2);
    player.vy += (targetY - player.y) * 0.08;
    player.vy *= 0.78;
    player.y += player.vy;
    player.wob += 0.15;

    speed += 0.0015;
    spawnT -= 1 / 60;
    if (spawnT <= 0) { spawn(); spawnT = rand(0.45, 0.9) * (4 / speed) * 1.4; }
    cowT -= 1 / 60;
    if (cowT <= 0) {
      items.push({ type: "cow", x: W + 60, y: rand(80, H - 80), r: 34, rot: 0, t: 0 });
      cowT = rand(12, 20);
    }
    if (inv > 0) inv -= 1 / 60;
    const spd = turbo > 0 ? speed * 1.8 : speed;

    // --- pozadie
    ctx.clearRect(0, 0, W, H);
    bgStars.forEach((s) => {
      s.x -= spd * s.z * 0.4;
      if (s.x < 0) { s.x = W; s.y = rand(0, H); }
      ctx.fillStyle = `rgba(255,255,255,${s.z})`;
      ctx.fillRect(s.x, s.y, s.z * 2.5, s.z * 2.5);
    });
    planets.forEach((p, i) => {
      p.x -= spd * 0.15;
      if (p.x < -p.r * 2) planets[i] = newPlanet();
      if (p.img) {   // jej nakreslená planéta
        p.rot += p.vr;
        ctx.globalAlpha = 0.9;
        drawFit(p.img, p.x, p.y, p.r, p.rot);
        ctx.globalAlpha = 1;
        return;
      }
      const g = ctx.createRadialGradient(p.x - p.r * 0.4, p.y - p.r * 0.4, p.r * 0.1, p.x, p.y, p.r);
      g.addColorStop(0, `hsl(${p.hue},80%,75%)`);
      g.addColorStop(1, `hsl(${p.hue},60%,35%)`);
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
      if (p.ring) {
        ctx.strokeStyle = `hsla(${(p.hue + 60) % 360},80%,80%,.8)`;
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r * 1.6, p.r * 0.35, -0.3, 0, 7); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    });

    // --- raketa na chytenie (jej nakreslená, inak 🚀) -> TURBO
    const px0 = player.x, py0 = player.y;
    if (turbo <= 0 && !rockets.length) {
      rocketT -= 1 / 60;
      if (rocketT <= 0) {
        const r = clamp(Math.min(W, H) * 0.09, 38, 70);
        rockets.push({ img: myRockets.length ? pick(myRockets) : null, x: W + r * 2, y: rand(H * 0.2, H * 0.8), r, t: 0 });
        rocketT = rand(14, 20);
        popup("Chyť raketu! 🚀", W * 0.6, 90, "#4fc3ff");
      }
    }
    rockets = rockets.filter((rk) => {
      rk.t += 1 / 60;
      rk.x -= spd * 0.55;
      const y = rk.y + Math.sin(rk.t * 2.5) * 30;
      // žiara, aby bolo jasné, že je to niečo extra
      ctx.fillStyle = `rgba(79,195,255,${0.25 + Math.sin(rk.t * 8) * 0.12})`;
      ctx.beginPath(); ctx.arc(rk.x, y, rk.r * 1.25, 0, 7); ctx.fill();
      drawRide(rk.img, rk.x, y, rk.r);
      if (Math.hypot(rk.x - px0, y - py0) < rk.r + Math.min(player.w, player.h) * 0.45) {
        turbo = TURBO_TIME; ride = rk;
        sfx.spin(); sfx.star();
        popup("TURBO! 🚀", px0 + 60, py0 - 60, "#4fc3ff");
        return false;
      }
      return rk.x > -rk.r * 3;
    });
    if (turbo > 0) {
      turbo -= 1 / 60;
      // rýchlostné čiary
      ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 2;
      for (let i = 0; i < 7; i++) {
        const y = rand(0, H), x = rand(0, W);
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - rand(40, 120), y); ctx.stroke();
      }
      if (turbo <= 0) {
        flyOff = { img: ride.img, x: player.x, y: player.y + player.h * 0.35, r: ride.r };
        ride = null;
        popup("Turbo končí! 👋", player.x + 40, player.y - 60, "#4fc3ff");
        sfx.deflate();
      }
    }
    if (flyOff) {   // raketa po turbe odletí preč
      flyOff.x += 14; flyOff.y -= 3;
      drawRide(flyOff.img, flyOff.x, flyOff.y, flyOff.r);
      if (flyOff.x > W + 200) flyOff = null;
    }

    // --- predmety
    const px = player.x, py = player.y, pr = Math.min(player.w, player.h) * 0.4;
    items = items.filter((it) => {
      it.x -= spd * (it.type === "cow" ? 0.7 : 1);
      if (turbo > 0 && it.type === "star" && Math.hypot(it.x - player.x, it.y - player.y) < 260) {
        it.x += (player.x - it.x) * 0.12; it.y += (player.y - it.y) * 0.12;   // magnet
      }
      if (it.vy) it.y += it.vy;
      if (it.vr) it.rot += it.vr;
      if (it.type === "star") it.rot += 0.05;
      if (it.type === "cow") { it.t += 0.05; it.y += Math.sin(it.t) * 1.5; it.rot = Math.sin(it.t * 2) * 0.3; }

      if (it.type === "star") drawStarShape(it.x, it.y, it.r, it.rot, "#ffe27a");
      else if (it.type === "rock") drawRock(it);
      else {
        ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(it.rot);
        ctx.font = "56px serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("🐄", 0, 0);
        ctx.restore();
        if (Math.floor(it.t * 10) % 40 === 0) popup("Múúú!", it.x, it.y - 40, "#fff");
      }

      const hit = Math.hypot(it.x - px, it.y - py) < it.r + pr;
      if (hit) {
        if (it.type === "star") {
          const pts = turbo > 0 ? 2 : 1;
          score += pts; sfx.star(); popup(`+${pts}`, it.x, it.y);
          updateHud(); return false;
        }
        if (it.type === "cow") {
          const pts = turbo > 0 ? 10 : 5;
          score += pts; sfx.moo(); popup(`+${pts} MÚÚÚ! 🐄`, it.x, it.y, "#ff9ee0");
          updateHud(); return false;
        }
        if (it.type === "rock" && turbo > 0) {   // v rakete asteroid rozbije
          score++; sfx.boing(); popup("+1 BUM! 💥", it.x, it.y, "#ffa94d");
          updateHud(); return false;
        }
        if (it.type === "rock" && inv <= 0) {
          lives--; inv = 1.5; sfx.boing();
          player.vy += (py < it.y ? -25 : 25);
          popup(pick(["BOING!", "Au!", "Joj!", "Bonk!"]), px, py - 50, "#ff7b9c");
          updateHud();
          if (lives <= 0) { endGame(); }
          return false;
        }
      }
      return it.x > -100;
    });

    // --- hráč (vlastná kresba!)
    const blinkOff = inv > 0 && Math.floor(inv * 10) % 2 === 0;
    if (!blinkOff) {
      if (ride) {
        // veľký plameň a raketa pod mimozemšťanom
        const ry = py + player.h * 0.35, rr = Math.max(player.w, player.h) * 0.7;
        ctx.fillStyle = `hsl(${20 + Math.sin(player.wob * 4) * 25},100%,60%)`;
        ctx.beginPath();
        ctx.moveTo(px - rr * 0.8, ry - 14);
        ctx.lineTo(px - rr * 0.8 - rand(50, 90), ry);
        ctx.lineTo(px - rr * 0.8, ry + 14);
        ctx.fill();
        drawRide(ride.img, px, ry, rr);
      } else {
        // plamienok z rakety
        ctx.fillStyle = `hsl(${30 + Math.sin(player.wob * 3) * 20},100%,60%)`;
        ctx.beginPath();
        ctx.moveTo(px - player.w / 2, py - 10);
        ctx.lineTo(px - player.w / 2 - rand(20, 40), py);
        ctx.lineTo(px - player.w / 2, py + 10);
        ctx.fill();
      }
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(clamp(player.vy * 0.03, -0.5, 0.5));
      const s = 1 + Math.sin(player.wob) * 0.05;
      ctx.scale(s, 2 - s);
      ctx.drawImage(creature.img, -player.w / 2, -player.h / 2, player.w, player.h);
      // malé googly oči, ktoré sa pozerajú dopredu (pri náraze sa vyvalia)
      const er = clamp(Math.min(player.w, player.h) * 0.13, 6, 16);
      [-1, 1].forEach((side) => {
        const ex = side * player.w * 0.17, ey = -player.h * 0.22;
        ctx.fillStyle = "#fff"; ctx.strokeStyle = "#222"; ctx.lineWidth = 2;
        const big = inv > 0 ? 1.4 : 1;
        ctx.beginPath(); ctx.arc(ex, ey, er * big, 0, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#111";
        ctx.beginPath();
        ctx.arc(ex + er * 0.4 + (inv > 0 ? rand(-2, 2) : 0), ey + clamp(player.vy * 0.2, -er * 0.4, er * 0.4), er * 0.5, 0, 7);
        ctx.fill();
      });
      drawStickers(ctx, creature.stickers, player.w, player.h);
      ctx.restore();
    }

    // --- ukazovateľ turba
    if (turbo > 0) {
      const bw = Math.min(260, W * 0.4), bx = (W - bw) / 2, by = 64;
      ctx.fillStyle = "rgba(0,0,0,.35)";
      roundRect(ctx, bx - 4, by - 4, bw + 8, 22, 11); ctx.fill();
      ctx.fillStyle = "#4fc3ff";
      roundRect(ctx, bx, by, Math.max(14, (bw * turbo) / TURBO_TIME), 14, 7); ctx.fill();
      ctx.font = "bold 18px system-ui"; ctx.textAlign = "center"; ctx.fillStyle = "#fff";
      ctx.fillText("🚀 TURBO", W / 2, by + 40);
    }

    // --- texty
    popups = popups.filter((p) => p.life > 0);
    popups.forEach((p) => {
      p.life -= 0.02; p.y -= 1;
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.font = "bold 28px 'Comic Sans MS', 'Comic Neue', system-ui";
      ctx.textAlign = "center";
      ctx.lineWidth = 5; ctx.strokeStyle = "#251660";
      ctx.strokeText(p.text, p.x, p.y);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y);
    });
    ctx.globalAlpha = 1;

    raf = requestAnimationFrame(loop);
  }

  function endGame() {
    running = false;
    sfx.gameOver();
    const fresh = bankStars(score);
    $("#go-unlock").textContent = fresh.length
      ? `🎁 Nová nálepka: ${fresh.map((st) => st.e).join(" ")}`
      : "";
    const best = store.get("best", 0);
    if (score > best) store.set("best", score);
    $("#go-title").textContent = score > best && score > 0 ? "Nový rekord! 🏆" : pick(["Bum! 💥", "Joj, asteroid! 🪨", "Skoro! 🚀"]);
    $("#go-score").textContent = score;
    $("#game-over").classList.add("show");
  }

  function start() {
    $("#game-start").classList.remove("show");
    $("#game-over").classList.remove("show");
    reset();
    running = true;
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(loop);
  }

  // ovládanie prstom / myšou
  const setTarget = (e) => {
    const r = canvas.getBoundingClientRect();
    targetY = e.clientY - r.top;
  };
  canvas.addEventListener("pointerdown", (e) => { canvas.setPointerCapture(e.pointerId); setTarget(e); });
  canvas.addEventListener("pointermove", (e) => { if (e.buttons || e.pointerType === "mouse") setTarget(e); });
  window.addEventListener("keydown", (e) => { if (keys) keys[e.key] = true; });
  window.addEventListener("keyup", (e) => { if (keys) keys[e.key] = false; });
  window.addEventListener("resize", () => { if (running) resize(); });

  $("#btn-start").onclick = () => { sfx.unlock(); start(); };
  $("#btn-again").onclick = () => { sfx.unlock(); start(); };

  return {
    enter() {
      running = false;
      $("#game-over").classList.remove("show");
      $("#game-start").classList.add("show");
      reset();
      // nakresli statické pozadie, kým sa nezačne
      ctx.clearRect(0, 0, W, H);
    },
    stop() {
      // odchod z hry uprostred letu: nazbierané hviezdy sa nestratia
      if (running && score > 0) {
        const fresh = bankStars(score);
        if (fresh.length) toast(`🎁 Nová nálepka: ${fresh.map((st) => st.e).join(" ")}`);
      }
      running = false;
      cancelAnimationFrame(raf);
    },
  };
})();

$("#btn-play").onclick = () => { sfx.pop(); go("game"); };

/* =========================================================
   5) NAKŔM MIMOZEMŠŤANA — chytaj jedlo rovno do pusy
   ========================================================= */
const FOODS = [
  { e: "🍕", pts: 1 }, { e: "🍩", pts: 1 }, { e: "🍓", pts: 1 }, { e: "🍌", pts: 1 },
  { e: "🍪", pts: 1 }, { e: "🍎", pts: 1 }, { e: "🍉", pts: 1 },
  { e: "🥦", pts: 2, fx: "burp" },   // brokolica -> dúhové grgnutie
  { e: "🌶️", pts: 2, fx: "hot" },    // čili -> páli, para z hlavy
  { e: "🧁", pts: 2, fx: "love" },   // muffin -> srdiečka
  { e: "⭐", pts: 3, fx: "star" },
];
const YUCK = [
  { e: "🧦", name: "ponožka" }, { e: "👟", name: "topánka" }, { e: "🔩", name: "skrutka" },
];
const YUM = ["Mňam!", "Mňamky!", "Ešte!", "Hmmm!", "Dobrôtka!"];

const feed = (() => {
  const canvas = $("#feed-canvas");
  const ctx = canvas.getContext("2d");
  let W = 0, H = 0, raf = null, running = false;
  let me, foods, parts, popups, stars, score, lives, eaten, spawnT, fall, targetX, inv, chomp, hot, look;
  const keys = {};

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function reset() {
    resize();
    const img = creature.img;
    const size = clamp(Math.min(W, H) * 0.26, 90, 210);
    const s = size / Math.max(img.width, img.height);
    me = { x: W / 2, vx: 0, w: img.width * s, h: img.height * s, t: 0, shake: 0 };
    targetX = W / 2;
    foods = []; parts = []; popups = [];
    stars = Array.from({ length: 70 }, () => ({ x: rand(0, W), y: rand(0, H), r: rand(0.5, 2), p: rand(0, 6) }));
    score = 0; lives = 3; eaten = 0; spawnT = 0.6; fall = 2.2; inv = 0; chomp = 0; hot = 0;
    look = { x: 0, y: -1 };
    updateHud();
  }

  function updateHud() {
    $("#feed-score").textContent = score;
    $("#feed-hearts").textContent = "❤️".repeat(lives) + "🖤".repeat(3 - lives);
  }

  const belly = () => 1 + Math.min(eaten, 25) * 0.016;   // čím viac zje, tým je guľatejší
  const centerY = () => H - 18 - me.h / 2;

  function spawn() {
    const bad = Math.random() < Math.min(0.3, 0.12 + eaten * 0.004);
    const f = bad ? { ...pick(YUCK), bad: true } : { ...pick(FOODS) };
    Object.assign(f, { x: rand(40, W - 40), y: -40, vy: fall * rand(0.85, 1.2), rot: 0, vr: rand(-0.05, 0.05) });
    foods.push(f);
  }

  function popup(text, x, y, color = "#ffe27a") { popups.push({ text, x, y, life: 1, color }); }

  function burst(n, make) { for (let i = 0; i < n; i++) parts.push({ life: 1, g: 0.12, ...make(i) }); }

  function eat(f) {
    const mx = me.x, my = centerY();
    if (f.bad) {
      if (inv > 0) return;
      lives--; inv = 1.2; me.shake = 1;
      sfx.boing();
      popup(`Fuj, ${f.name}! 🤢`, mx, my - me.h * 0.6, "#8cf5a8");
      burst(16, () => ({ x: mx, y: my - me.h * 0.3, vx: rand(-4, 4), vy: rand(-5, -1), r: rand(3, 7), c: "#8cf5a8" }));
      updateHud();
      if (lives <= 0) endGame();
      return;
    }
    score += f.pts; eaten++; chomp = 1;
    updateHud();
    sfx.chomp();
    popup(`+${f.pts} ${pick(YUM)}`, mx, my - me.h * 0.6);
    switch (f.fx) {
      case "burp":
        setTimeout(() => { if (running) { sfx.burp(); popup("GRRG! 🌈", me.x, centerY() - me.h * 0.9, "#ff9ee0"); } }, 300);
        burst(50, (i) => {
          const a = rand(-Math.PI * 0.85, -Math.PI * 0.15), sp = rand(3, 9);
          return { x: mx, y: my - me.h * 0.1, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: rand(4, 9), c: `hsl(${(i * 14) % 360},95%,60%)`, g: 0.08 };
        });
        break;
      case "hot":
        hot = 2; me.shake = 0.6;
        sfx.sneeze();
        popup("Páááli! 🔥", mx, my - me.h * 0.9, "#ff7b5c");
        break;
      case "love":
        sfx.giggle();
        burst(10, () => ({ x: mx + rand(-30, 30), y: my - me.h * 0.4, vx: rand(-1.5, 1.5), vy: rand(-3, -1.5), r: 22, e: "💖", g: -0.01 }));
        break;
      case "star":
        sfx.star();
        burst(24, () => ({ x: mx, y: my - me.h * 0.3, vx: rand(-5, 5), vy: rand(-6, -1), r: rand(3, 6), c: "#ffe27a" }));
        break;
    }
  }

  function update() {
    const dt = 1 / 60;
    if (keys.ArrowLeft || keys.a) targetX -= 12;
    if (keys.ArrowRight || keys.d) targetX += 12;
    const half = (me.w * belly()) / 2;
    targetX = clamp(targetX, half, W - half);
    me.vx += (targetX - me.x) * 0.1;
    me.vx *= 0.7;
    me.x = clamp(me.x + me.vx, half, W - half);

    fall += 0.0012;
    spawnT -= dt;
    if (spawnT <= 0) { spawn(); spawnT = Math.max(0.35, rand(0.6, 1.1) * (2.2 / fall)); }
    if (inv > 0) inv -= dt;
    if (chomp > 0) chomp = Math.max(0, chomp - dt * 5);
    if (hot > 0) {
      hot -= dt;
      if (Math.random() < 0.4) parts.push({ x: me.x + rand(-me.w * 0.3, me.w * 0.3), y: centerY() - me.h * 0.5, vx: rand(-0.5, 0.5), vy: rand(-2.5, -1), r: rand(6, 12), c: "rgba(255,255,255,.6)", life: 1, g: -0.01 });
    }
    if (me.shake > 0) me.shake = Math.max(0, me.shake - dt * 2);

    // chytanie: jedlo musí trafiť hlavu (horná polovica mimozemšťana)
    const cy = centerY(), headTop = cy - me.h * 0.55, mouthY = cy + me.h * 0.1;
    foods = foods.filter((f) => {
      f.y += f.vy; f.rot += f.vr;
      if (Math.abs(f.x - me.x) < half * 0.9 && f.y > headTop && f.y < mouthY) { eat(f); return false; }
      return f.y < H + 50;
    });
  }

  function drawEye(x, y, r, lx, ly) {
    ctx.fillStyle = "#fff"; ctx.strokeStyle = "#222"; ctx.lineWidth = Math.max(2, r * 0.12);
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.stroke();
    const pr = r * 0.5, max = r - pr - 2;
    ctx.fillStyle = "#111";
    ctx.beginPath(); ctx.arc(x + lx * max, y + ly * max, pr, 0, 7); ctx.fill();
  }

  function render() {
    ctx.clearRect(0, 0, W, H);
    me.t += 1 / 60;

    // blikajúce hviezdičky v pozadí
    stars.forEach((st) => {
      ctx.globalAlpha = 0.4 + Math.sin(me.t * 2 + st.p) * 0.3;
      ctx.fillStyle = "#fff";
      ctx.fillRect(st.x, st.y, st.r * 2, st.r * 2);
    });
    ctx.globalAlpha = 1;

    // padajúce jedlo
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = '52px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",serif';
    let near = null, nearD = Infinity;
    const cy = centerY();
    foods.forEach((f) => {
      ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.rot);
      ctx.fillText(f.e, 0, 0);
      ctx.restore();
      const d = Math.hypot(f.x - me.x, f.y - cy);
      if (d < nearD) { nearD = d; near = f; }
    });

    // oči sledujú najbližšie jedlo, pusa sa otvára, keď sa blíži niečo dobré
    const want = near ? { x: (near.x - me.x) / 120, y: (near.y - cy) / 120 } : { x: 0, y: -0.5 };
    look.x += (clamp(want.x, -1, 1) - look.x) * 0.2;
    look.y += (clamp(want.y, -1, 1) - look.y) * 0.2;
    const open = near && !near.bad && near.y < cy && Math.abs(near.x - me.x) < me.w ? clamp(1 - (cy - near.y) / 260, 0, 1) : 0;

    // mimozemšťan (pri náraze bliká)
    if (!(inv > 0 && Math.floor(inv * 10) % 2 === 0)) {
      const b = belly();
      const sq = chomp > 0 ? 1 - Math.sin(chomp * Math.PI) * 0.14 : 1 + Math.sin(me.t * 3) * 0.03;
      ctx.save();
      ctx.translate(me.x + Math.sin(me.t * 60) * me.shake * 10, H - 18);
      ctx.rotate(clamp(me.vx * 0.012, -0.25, 0.25));
      ctx.scale(b * (2 - sq), sq);
      ctx.translate(0, -me.h / 2);
      ctx.drawImage(creature.img, -me.w / 2, -me.h / 2, me.w, me.h);

      // pusa
      const mw = me.w * 0.24, mh = me.w * 0.2 * (chomp > 0 ? 0 : open);   // pri chrumkaní je pusa zavretá
      if (mh > 3) {
        ctx.fillStyle = "#3a0b2e"; ctx.strokeStyle = "#222"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(0, me.h * 0.04, mw / 2, mh / 2, 0, 0, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#ff7bab";
        ctx.beginPath(); ctx.ellipse(0, me.h * 0.04 + mh * 0.25, mw * 0.3, mh * 0.2, 0, 0, 7); ctx.fill();
      }
      // červené líčka po čili
      if (hot > 0) {
        ctx.fillStyle = `rgba(255,60,60,${Math.min(0.7, hot * 0.5)})`;
        [-1, 1].forEach((sd) => { ctx.beginPath(); ctx.ellipse(sd * me.w * 0.25, -me.h * 0.05, me.w * 0.08, me.w * 0.05, 0, 0, 7); ctx.fill(); });
      }
      // oči
      const er = clamp(Math.min(me.w, me.h) * 0.13, 8, 24);
      [-1, 1].forEach((sd) => drawEye(sd * me.w * 0.17, -me.h * 0.22, er, look.x, look.y));
      drawStickers(ctx, creature.stickers, me.w, me.h);
      ctx.restore();
    }

    // čiastočky
    parts = parts.filter((pt) => pt.life > 0);
    parts.forEach((pt) => {
      pt.x += pt.vx; pt.y += pt.vy; pt.vy += pt.g; pt.life -= 0.015;
      ctx.globalAlpha = Math.max(0, pt.life);
      if (pt.e) { ctx.font = `${pt.r}px serif`; ctx.fillText(pt.e, pt.x, pt.y); }
      else { ctx.fillStyle = pt.c; ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, 7); ctx.fill(); }
    });
    ctx.globalAlpha = 1;

    // texty
    popups = popups.filter((pp) => pp.life > 0);
    popups.forEach((pp) => {
      pp.life -= 0.02; pp.y -= 1;
      ctx.globalAlpha = Math.max(0, pp.life);
      ctx.font = "bold 28px 'Comic Sans MS', 'Comic Neue', system-ui";
      ctx.lineWidth = 5; ctx.strokeStyle = "#251660";
      ctx.strokeText(pp.text, pp.x, pp.y);
      ctx.fillStyle = pp.color;
      ctx.fillText(pp.text, pp.x, pp.y);
    });
    ctx.globalAlpha = 1;
  }

  function loop() {
    if (running) update();
    render();
    raf = requestAnimationFrame(loop);
  }

  function endGame() {
    running = false;
    sfx.gameOver();
    const fresh = bankStars(score);
    $("#feed-go-unlock").textContent = fresh.length ? `🎁 Nová nálepka: ${fresh.map((st) => st.e).join(" ")}` : "";
    const best = store.get("feedBest", 0);
    if (score > best) store.set("feedBest", score);
    $("#feed-go-title").textContent = score > best && score > 0 ? "Nový rekord! 🏆" : pick(["Bruško plné! 😵", "Fuj, už nevládzem! 🤢", "Uff, to bolo dobré! 😋"]);
    $("#feed-go-score").textContent = score;
    $("#feed-over").classList.add("show");
  }

  function start() {
    $("#feed-start").classList.remove("show");
    $("#feed-over").classList.remove("show");
    reset();
    running = true;
  }

  const setTarget = (e) => { targetX = e.clientX - canvas.getBoundingClientRect().left; };
  canvas.addEventListener("pointerdown", (e) => { canvas.setPointerCapture(e.pointerId); setTarget(e); });
  canvas.addEventListener("pointermove", (e) => { if (e.buttons || e.pointerType === "mouse") setTarget(e); });
  window.addEventListener("keydown", (e) => { keys[e.key] = true; });
  window.addEventListener("keyup", (e) => { keys[e.key] = false; });
  window.addEventListener("resize", () => { if (raf) resize(); });

  $("#feed-btn-start").onclick = () => { sfx.unlock(); start(); };
  $("#feed-btn-again").onclick = () => { sfx.unlock(); start(); };

  return {
    enter() {
      running = false;
      $("#feed-over").classList.remove("show");
      $("#feed-start").classList.add("show");
      reset();
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(loop);   // mimozemšťan dýcha aj za úvodnou tabuľkou
    },
    stop() {
      if (running && score > 0) {
        const fresh = bankStars(score);
        if (fresh.length) toast(`🎁 Nová nálepka: ${fresh.map((st) => st.e).join(" ")}`);
      }
      running = false;
      cancelAnimationFrame(raf);
      raf = null;
    },
  };
})();

$("#btn-feed").onclick = () => { sfx.pop(); go("feed"); };

/* =========================================================
   6) SKÁKANIE PO PLANÉTACH — ťuk = skok, planéta ťa pritiahne
   ========================================================= */
const hop = (() => {
  const canvas = $("#hop-canvas");
  const ctx = canvas.getContext("2d");
  const SPEED = 430;        // rýchlosť skoku (px/s)
  const PULL = 95;          // dosah gravitácie planéty nad jej povrchom
  let W = 0, H = 0, raf = null, running = false, lastT = 0;
  let planets, stars, parts, popups, bg, me, camY, score, lives, lastSafe, inv, mine;
  let tempo = 1;            // rastie s každou novou planétou: všetko sa točí a skáče rýchlejšie
  const imgCache = new Map();

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /** Jej nakreslené planéty (z kreslenia "Do vesmíru"). */
  function myPlanets() {
    return getSpace().filter((t) => t.kind === "planet").map((t) => {
      if (!imgCache.has(t.id)) { const i = new Image(); i.src = t.img; imgCache.set(t.id, i); }
      return imgCache.get(t.id);
    });
  }

  function addPlanet() {
    const prev = planets[planets.length - 1];
    const lvl = planets.length;
    const p = {
      r: prev ? clamp(rand(44, 70) - lvl * 0.5, 34, 70) : 62,
      spin: (prev ? rand(0.7, 1.1) : 0.7) * (Math.random() < 0.5 ? -1 : 1),
      rot: 0, hue: rand(0, 360), visited: !prev,
      img: mine.length && Math.random() < 0.55 ? pick(mine) : null,
    };
    p.x = prev ? clamp(prev.x + rand(-0.38, 0.38) * W, 70, W - 70) : W / 2;
    p.y = prev ? prev.y - rand(190, 250) - Math.min(lvl * 2, 50) : 0;
    planets.push(p);
    if (prev && Math.random() < 0.85) stars.push({ x: (prev.x + p.x) / 2 + rand(-30, 30), y: (prev.y + p.y) / 2, t: rand(0, 6) });
  }

  function reset() {
    resize();
    mine = myPlanets();
    planets = []; stars = []; parts = []; popups = [];
    for (let i = 0; i < 8; i++) addPlanet();
    const img = creature.img;
    const k = clamp(Math.min(W, H) * 0.1, 50, 80) / Math.max(img.width, img.height);
    me = { on: 0, from: 0, a: -Math.PI / 2, x: 0, y: 0, vx: 0, vy: 0, fly: 0, w: img.width * k, h: img.height * k, squash: 0 };
    camY = planets[0].y - H * 0.68;
    bg = Array.from({ length: 90 }, () => ({ x: rand(0, W), y: rand(0, H), z: rand(0.15, 0.6), r: rand(0.6, 2) }));
    score = 0; lives = 3; lastSafe = 0; inv = 0; tempo = 1;
    place();
    updateHud();
  }

  function updateHud() {
    $("#hop-score").textContent = score;
    $("#hop-hearts").textContent = "❤️".repeat(lives) + "🖤".repeat(3 - lives);
  }

  function popup(text, x, y, color = "#ffe27a") { popups.push({ text, x, y, life: 1, color }); }

  /** Postaví mimozemšťana na povrch planéty, na ktorej stojí. */
  function place() {
    const p = planets[me.on];
    const d = p.r + me.h * 0.42;
    me.x = p.x + Math.cos(me.a) * d;
    me.y = p.y + Math.sin(me.a) * d;
  }

  function jump() {
    if (!running || me.on < 0) return;
    const v = SPEED * Math.sqrt(tempo);
    me.vx = Math.cos(me.a) * v;
    me.vy = Math.sin(me.a) * v;
    me.from = me.on; me.on = -1; me.fly = 0;
    sfx.jump();
  }

  function land(i) {
    const p = planets[i];
    me.on = i; me.a = Math.atan2(me.y - p.y, me.x - p.x); me.squash = 1;
    place();
    sfx.land();
    for (let k = 0; k < 10; k++) parts.push({ x: me.x, y: me.y, vx: rand(-80, 80), vy: rand(-80, 80), r: rand(2, 4), c: "#fff", life: 1 });
    if (!p.visited) {
      p.visited = true;
      score++;
      lastSafe = i;
      const n = planets.filter((q) => q.visited).length - 1;
      tempo = Math.min(2.3, 1 + n * 0.06);   // po ~20 planétach je to viac ako 2× rýchlejšie
      if (n % 5 === 0) { popup("+1 Rýchlejšie! ⚡", me.x, me.y - 40, "#4fc3ff"); sfx.spin(); }
      else popup(pick(["+1 Hop!", "+1 Bum!", "+1 Juchú!"]), me.x, me.y - 40);
      updateHud();
    } else if (i > lastSafe) lastSafe = i;
  }

  function miss() {
    if (inv > 0) return;
    lives--; inv = 1.2;
    sfx.boing();
    updateHud();
    if (lives <= 0) { endGame(); return; }
    me.on = lastSafe; me.a = -Math.PI / 2; me.squash = 1;
    place();
    popup(pick(["Joj! 🌀", "Hups!", "Ešte raz!"]), me.x, me.y - 50, "#ff7b9c");
  }

  function update(dt) {
    planets.forEach((p) => (p.rot += p.spin * tempo * dt));
    if (inv > 0) inv -= dt;
    if (me.squash > 0) me.squash = Math.max(0, me.squash - dt * 4);

    if (me.on >= 0) {
      me.a += planets[me.on].spin * tempo * dt;   // planéta ho nesie dookola
      place();
    } else {
      me.fly += dt;
      // gravitácia: planéta v dosahu ho jemne pritiahne (odpúšťa nepresné skoky)
      planets.forEach((p, i) => {
        if (me.on >= 0 || (i === me.from && me.fly < 0.3)) return;
        const dx = p.x - me.x, dy = p.y - me.y, d = Math.hypot(dx, dy);
        if (d < p.r + PULL) {
          const f = (1 - (d - p.r) / PULL) * 1400 * dt;
          me.vx += (dx / d) * f; me.vy += (dy / d) * f;
        }
        if (d < p.r + me.h * 0.42 && !(i === me.from && me.fly < 0.3)) land(i);
      });
      if (me.on < 0) {
        me.x += me.vx * dt; me.y += me.vy * dt;
        if (Math.random() < 0.6) parts.push({ x: me.x, y: me.y, vx: rand(-20, 20), vy: rand(-20, 20), r: rand(2, 5), c: `hsl(${rand(180, 320)},90%,70%)`, life: 0.8 });
        const sy = me.y - camY;
        if (me.fly > 2 || me.x < -80 || me.x > W + 80 || sy > H + 80 || sy < -200) miss();
      }
    }

    // hviezdy
    stars = stars.filter((st) => {
      if (Math.hypot(st.x - me.x, st.y - me.y) < 38) {
        score++; sfx.star(); popup("+1 ⭐", st.x, st.y - 20);
        for (let k = 0; k < 12; k++) parts.push({ x: st.x, y: st.y, vx: rand(-120, 120), vy: rand(-120, 120), r: rand(2, 4), c: "#ffe27a", life: 1 });
        updateHud();
        return false;
      }
      return true;
    });

    // vždy pripravené planéty vyššie hore
    while (planets[planets.length - 1].y > camY - H) addPlanet();

    // kamera ide za mimozemšťanom hore
    const target = planets[me.on >= 0 ? me.on : lastSafe].y - H * 0.68;
    camY += (target - camY) * Math.min(1, dt * 2.5);
  }

  function drawPlanet(p, sy) {
    if (p.img && p.img.complete && p.img.naturalWidth) {
      const k = (2.3 * p.r) / Math.max(p.img.naturalWidth, p.img.naturalHeight);
      ctx.save(); ctx.translate(p.x, sy); ctx.rotate(p.rot);
      ctx.drawImage(p.img, (-p.img.naturalWidth * k) / 2, (-p.img.naturalHeight * k) / 2, p.img.naturalWidth * k, p.img.naturalHeight * k);
      ctx.restore();
      return;
    }
    const g = ctx.createRadialGradient(p.x - p.r * 0.4, sy - p.r * 0.4, p.r * 0.1, p.x, sy, p.r);
    g.addColorStop(0, `hsl(${p.hue},80%,72%)`);
    g.addColorStop(1, `hsl(${p.hue},60%,38%)`);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(p.x, sy, p.r, 0, 7); ctx.fill();
    // krátery sa točia s planétou, aby bolo vidieť, kam sa krúti
    ctx.fillStyle = `hsla(${p.hue},50%,25%,.45)`;
    [[0.5, 0.25], [0.3, 2.2], [0.6, 4], [0.2, 5.2]].forEach(([dist, ang], i) => {
      const a = p.rot + ang;
      ctx.beginPath(); ctx.arc(p.x + Math.cos(a) * p.r * dist, sy + Math.sin(a) * p.r * dist, p.r * (0.18 - i * 0.025), 0, 7); ctx.fill();
    });
  }

  function render(dt) {
    ctx.clearRect(0, 0, W, H);
    bg.forEach((b) => {
      const y = (((b.y - camY * b.z) % H) + H) % H;
      ctx.globalAlpha = b.z + 0.3;
      ctx.fillStyle = "#fff";
      ctx.fillRect(b.x, y, b.r * 2, b.r * 2);
    });
    ctx.globalAlpha = 1;

    planets.forEach((p) => {
      const sy = p.y - camY;
      if (sy < -p.r * 2 - 20 || sy > H + p.r * 2 + 20) return;
      // jemná žiara = dosah gravitácie
      ctx.fillStyle = "rgba(160,200,255,.07)";
      ctx.beginPath(); ctx.arc(p.x, sy, p.r + PULL * 0.6, 0, 7); ctx.fill();
      drawPlanet(p, sy);
    });

    stars.forEach((st) => {
      st.t += dt * 3;
      const sy = st.y - camY;
      if (sy < -30 || sy > H + 30) return;
      ctx.save(); ctx.translate(st.x, sy); ctx.rotate(Math.sin(st.t) * 0.3);
      ctx.fillStyle = "#ffe27a";
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (Math.PI / 5) * i - Math.PI / 2, rr = i % 2 ? 7 : 16;
        ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath(); ctx.fill();
      ctx.restore();
    });

    const mx = me.x, my = me.y - camY;
    // bodky = kam skočí
    if (me.on >= 0 && running) {
      ctx.fillStyle = "rgba(255,255,255,.75)";
      for (let i = 1; i <= 6; i++) {
        const d = me.h * 0.4 + i * 22;
        ctx.beginPath(); ctx.arc(mx + Math.cos(me.a) * d, my + Math.sin(me.a) * d, 4 - i * 0.4, 0, 7); ctx.fill();
      }
    }

    // čiastočky
    parts = parts.filter((pt) => pt.life > 0);
    parts.forEach((pt) => {
      pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt * 1.6;
      ctx.globalAlpha = Math.max(0, pt.life);
      ctx.fillStyle = pt.c;
      ctx.beginPath(); ctx.arc(pt.x, pt.y - camY, pt.r, 0, 7); ctx.fill();
    });
    ctx.globalAlpha = 1;

    // mimozemšťan: nohy vždy k planéte, v lete hlavou dopredu
    if (!(inv > 0 && Math.floor(inv * 10) % 2 === 0)) {
      const rot = (me.on >= 0 ? me.a : Math.atan2(me.vy, me.vx)) + Math.PI / 2;
      const sq = 1 - Math.sin(me.squash * Math.PI) * 0.25;
      ctx.save();
      ctx.translate(mx, my); ctx.rotate(rot); ctx.scale(2 - sq, sq);
      ctx.drawImage(creature.img, -me.w / 2, -me.h / 2, me.w, me.h);
      const er = clamp(Math.min(me.w, me.h) * 0.13, 5, 12);
      [-1, 1].forEach((sd) => {
        const ex = sd * me.w * 0.17, ey = -me.h * 0.22;
        ctx.fillStyle = "#fff"; ctx.strokeStyle = "#222"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(ex, ey, er, 0, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#111";
        ctx.beginPath(); ctx.arc(ex, ey - er * 0.35, er * 0.5, 0, 7); ctx.fill();
      });
      drawStickers(ctx, creature.stickers, me.w, me.h);
      ctx.restore();
    }

    // texty
    popups = popups.filter((pp) => pp.life > 0);
    popups.forEach((pp) => {
      pp.life -= dt * 1.2; pp.y -= 60 * dt;
      ctx.globalAlpha = Math.max(0, pp.life);
      ctx.font = "bold 28px 'Comic Sans MS', 'Comic Neue', system-ui";
      ctx.textAlign = "center";
      ctx.lineWidth = 5; ctx.strokeStyle = "#251660";
      ctx.strokeText(pp.text, pp.x, pp.y - camY);
      ctx.fillStyle = pp.color;
      ctx.fillText(pp.text, pp.x, pp.y - camY);
    });
    ctx.globalAlpha = 1;
  }

  function loop(t) {
    const dt = Math.min(1 / 30, (t - (lastT || t)) / 1000) || 1 / 60;
    lastT = t;
    if (running) update(dt);
    render(dt);
    raf = requestAnimationFrame(loop);
  }

  function endGame() {
    running = false;
    sfx.gameOver();
    const fresh = bankStars(score);
    $("#hop-go-unlock").textContent = fresh.length ? `🎁 Nová nálepka: ${fresh.map((st) => st.e).join(" ")}` : "";
    const best = store.get("hopBest", 0);
    if (score > best) store.set("hopBest", score);
    $("#hop-go-title").textContent = score > best && score > 0 ? "Nový rekord! 🏆" : pick(["Joj! 🌀", "Skoro! 🪐", "Hups, vesmír je veľký! 🌌"]);
    $("#hop-go-score").textContent = score;
    $("#hop-over").classList.add("show");
  }

  function start() {
    $("#hop-start").classList.remove("show");
    $("#hop-over").classList.remove("show");
    reset();
    running = true;
  }

  canvas.addEventListener("pointerdown", (e) => { e.preventDefault(); sfx.unlock(); jump(); });
  window.addEventListener("keydown", (e) => {
    if (currentScreen === "hop" && (e.key === " " || e.key === "ArrowUp")) { e.preventDefault(); jump(); }
  });
  window.addEventListener("resize", () => { if (raf) resize(); });
  $("#hop-btn-start").onclick = () => { sfx.unlock(); start(); };
  $("#hop-btn-again").onclick = () => { sfx.unlock(); start(); };

  return {
    enter() {
      running = false;
      $("#hop-over").classList.remove("show");
      $("#hop-start").classList.add("show");
      reset();
      lastT = 0;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(loop);
    },
    stop() {
      if (running && score > 0) {
        const fresh = bankStars(score);
        if (fresh.length) toast(`🎁 Nová nálepka: ${fresh.map((st) => st.e).join(" ")}`);
      }
      running = false;
      cancelAnimationFrame(raf);
      raf = null;
    },
  };
})();

$("#btn-hop").onclick = () => { sfx.pop(); go("hop"); };




/* =========================================================
   7) VÝLET PO SLNEČNEJ SÚSTAVE — skáč podľa gravitácie, zbieraj pečiatky
   ========================================================= */
// g = gravitácia v porovnaní so Zemou, au = vzdialenosť od Slnka (Zem = 1)
const DEST = [
  { id: "sun", name: "Slnko", sun: true, g: 27.9, ball: 52, colors: ["#fff6b0", "#ff9f1c"],
    temp: "na povrchu asi 5 500 °C", fun: "Slnko je hviezda. Zmestilo by sa doň asi milión Zemí." },
  { id: "mercury", name: "Merkúr", g: 0.38, au: 0.39, ball: 16, colors: ["#d6cfc5", "#7d756b"],
    temp: "cez deň 430 °C, v noci −180 °C", feel: "both", day: "176 našich dní (od východu Slnka po ďalší východ)",
    year: "88 dní", yearDays: 88, moons: "žiadny", light: "asi 3 minúty",
    sky: ["#000000", "#16121f"], ground: "rock", gc: ["#a39b90", "#6e665c"],
    fun: "Je to najmenšia planéta a je najbližšie k Slnku." },
  { id: "venus", name: "Venuša", g: 0.91, au: 0.72, ball: 25, colors: ["#fbe3a8", "#c98a3c"],
    temp: "465 °C, najhorúcejšia planéta!", feel: "hot", day: "117 našich dní",
    year: "225 dní", yearDays: 225, moons: "žiadny", light: "asi 6 minút",
    sky: ["#c9772e", "#f3cf86"], haze: true, ground: "rock", gc: ["#b9894f", "#7c5628"],
    fun: "Hustý vzduch tu drží teplo ako perina. Slnko vychádza na západe!" },
  { id: "earth", name: "Zem", g: 1, au: 1, ball: 26, colors: ["#7fd0ff", "#1f6fd1"],
    temp: "v priemere 15 °C", feel: "ok", day: "24 hodín",
    year: "365 dní", yearDays: 365.25, moons: "1, náš Mesiac", light: "asi 8 minút",
    sky: ["#3d8ef0", "#bfe6ff"], ground: "grass", gc: ["#5fcf6a", "#2f8f3d"],
    fun: "Jediná planéta, o ktorej vieme, že je na nej život. Aj ty! 🌍" },
  { id: "moon", name: "Mesiac", g: 0.165, au: 1, ball: 12, colors: ["#f0f0f0", "#8a8a8a"],
    temp: "cez deň 120 °C, v noci −170 °C", feel: "both", day: "29 a pol našich dní",
    year: "rok", yearLine: "Okolo Zeme obehne za <b>27 dní</b>, okolo Slnka spolu so Zemou za <b>rok</b>", yearDays: 365.25, moons: "žiadny, sám je mesiacom Zeme", light: "asi 8 minút",
    sky: ["#000000", "#0b0b14"], earthInSky: true, ground: "rock", gc: ["#c8c8c8", "#8c8c8c"],
    fun: "Po Mesiaci sa prechádzalo 12 astronautov a ich stopy tu sú dodnes." },
  { id: "mars", name: "Mars", g: 0.38, au: 1.52, ball: 20, colors: ["#ff9a6b", "#a8381c"],
    temp: "v priemere −60 °C", feel: "cold", day: "24 hodín a 37 minút",
    year: "687 dní, skoro 2 naše roky", yearDays: 687, moons: "2, Phobos a Deimos", light: "asi 13 minút",
    sky: ["#b9774a", "#eac096"], twoMoons: true, ground: "sand", gc: ["#c8613a", "#8e3a1e"],
    fun: "Je tu najvyššia hora slnečnej sústavy, Olympus Mons." },
  { id: "jupiter", name: "Jupiter", g: 2.53, au: 5.2, ball: 46, colors: ["#f3dcb5", "#b5794a"],
    temp: "asi −110 °C", feel: "cold", day: "asi 10 hodín",
    year: "skoro 12 našich rokov", yearDays: 4333, moons: "vyše 90", light: "asi 43 minút",
    sky: ["#1d1530", "#c9a27a"], ground: "gas", gc: ["#ead2a8", "#c68b58", "#f3e4c4", "#a86a3d"],
    fun: "Pevná zem tu nie je, Jupiter je obrovská guľa plynu. Má búrku väčšiu ako celá Zem." },
  { id: "saturn", name: "Saturn", g: 1.07, au: 9.5, ball: 38, ring: true, colors: ["#f8e7b8", "#c9a35a"],
    temp: "asi −140 °C", feel: "cold", day: "asi 10 a pol hodiny",
    year: "29 našich rokov", yearDays: 10759, moons: "vyše 100", light: "asi 1 hodinu a 20 minút",
    sky: ["#151530", "#d8c08a"], rings: true, ground: "gas", gc: ["#f0dca0", "#d9bd7a", "#efe2bd", "#caa860"],
    fun: "Je taký ľahký, že by vo veľkej vani plával. Prstence sú z ľadu a kameňov." },
  { id: "uranus", name: "Urán", g: 0.89, au: 19.2, ball: 31, colors: ["#d4f6f8", "#5fb9c6"],
    temp: "asi −195 °C", feel: "cold", day: "asi 17 hodín",
    year: "84 našich rokov", yearDays: 30687, moons: "skoro 30", light: "asi 2 hodiny a 40 minút",
    sky: ["#0a2230", "#7fd6e0"], ground: "gas", gc: ["#a8e8ee", "#86d2dc", "#bff0f3", "#74c3ce"],
    fun: "Kotúľa sa okolo Slnka na boku, ako guľa." },
  { id: "neptune", name: "Neptún", g: 1.14, au: 30, ball: 30, colors: ["#8fb5ff", "#2546b8"],
    temp: "asi −200 °C", feel: "cold", day: "asi 16 hodín",
    year: "165 našich rokov", yearDays: 60190, moons: "16", light: "asi 4 hodiny",
    sky: ["#050e33", "#3a6be0"], ground: "gas", gc: ["#4a7ae8", "#2a55c0", "#6b95f3", "#3563d6"],
    fun: "Fúkajú tu najsilnejšie vetry v slnečnej sústave, rýchlejšie ako letí lietadlo." },
];
const PLACES = DEST.filter((d) => !d.sun);   // 9 miest na pečiatky

/** 1 rok, 2 roky, 5 rokov */
function rokov(n) { return n === 1 ? "rok" : n >= 2 && n <= 4 ? "roky" : "rokov"; }

function ballStyle(d, size = d.ball) {
  return `width:${size}px;height:${size}px;background:radial-gradient(circle at 35% 35%, ${d.colors[0]}, ${d.colors[1]})`;
}

const trip = (() => {
  const canvas = $("#trip-canvas");
  const ctx = canvas.getContext("2d");
  let W = 0, H = 0, raf = null, lastT = 0, t = 0;
  let cur = null, travel = 0, travelTo = null, bubble = null, fallback = null, stars = [];
  let jumpY = 0, jumpV = 0, jumping = false, squash = 0;

  const me = () => store.get("me", { age: 8, kg: 25 });
  const passport = () => store.get("passport", []);

  // --- horný pás planét (veľkosti guličiek zhruba podľa skutočnosti)
  const strip = $("#trip-strip");
  DEST.forEach((d) => {
    const b = document.createElement("button");
    b.className = "dest";
    b.dataset.id = d.id;
    b.innerHTML = `<span class="ball${d.ring ? " ring" : ""}" style="${ballStyle(d)}"></span><span>${d.name}</span><span class="stamp-dot"></span>`;
    b.onclick = () => choose(d);
    strip.appendChild(b);
  });

  // --- vek a váha (aby čísla boli o nej)
  const ageIn = $("#me-age"), kgIn = $("#me-kg");
  const saveMe = () => {
    const age = clamp(Math.round(+ageIn.value || 8), 1, 99), kg = clamp(Math.round(+kgIn.value || 25), 5, 150);
    store.set("me", { age, kg });
    if (cur) fillInfo();
  };
  ageIn.addEventListener("change", saveMe);
  kgIn.addEventListener("change", saveMe);

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    stars = Array.from({ length: 90 }, () => ({ x: rand(0, 1), y: rand(0, 0.75), r: rand(0.5, 1.8) }));
  }

  /** Jej mimozemšťan, a keď ešte žiadny nie je, požičaný 👽. */
  function alienImg() {
    if (creature.img) return creature.img;
    if (!fallback) {
      fallback = document.createElement("canvas");
      fallback.width = fallback.height = 200;
      const x = fallback.getContext("2d");
      x.font = '170px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",serif';
      x.textAlign = "center"; x.textBaseline = "middle";
      x.fillText("👽", 100, 112);
    }
    return fallback;
  }

  function say(text, life = 2.5) { bubble = { text, life }; }

  function jumpText(d) {
    const h = 0.4 / d.g;   // dieťa na Zemi vyskočí asi 40 cm
    return h < 1 ? `${Math.round(h * 100)} cm` : `${h.toFixed(1).replace(".", ",")} m`;
  }

  function fillInfo(jumped = false) {
    const d = cur, m = me();
    $("#trip-name").innerHTML = `<span class="ball" style="${ballStyle(d, 28)};display:inline-block;vertical-align:middle;border-radius:50%"></span> ${d.name}`;
    const li = [];
    if (d.sun) {
      li.push(`🔥 Sem nepoletíme, zhoreli by sme! Teplota: <b>${d.temp}</b>`);
      li.push(`⚖️ Keby sa tu dalo stáť, vážila by si <b>${Math.round(m.kg * d.g)} kg</b>, skoro ako krava!`);
      li.push(`💡 ${d.fun}`);
    } else {
      li.push(`<li class="jump">🦘 Výskok: <b>${jumped ? jumpText(d) : "ťukni a skoč!"}</b>${d.id !== "earth" ? " (na Zemi asi 40 cm)" : ""}</li>`);
      li.push(`⚖️ Vážila by si <b>${Math.round(m.kg * d.g)} kg</b> (na Zemi ${m.kg} kg)`);
      const age = (m.age * 365.25) / d.yearDays;
      if (d.id === "earth" || d.id === "moon") li.push(`🎂 Máš tu <b>${m.age} ${rokov(m.age)}</b>, rovnako ako doma`);
      else if (age < 1) li.push(`🎂 Ešte by si nemala ani <b>1 rok</b>, bola by si bábätko! 👶`);
      else li.push(`🎂 Tu by si mala <b>${Math.floor(age)} ${rokov(Math.floor(age))}</b>!`);
      li.push(`📅 ${d.yearLine || `Rok tu trvá <b>${d.year}</b>`}`);
      li.push(`☀️ Deň tu trvá <b>${d.day}</b>`);
      li.push(`🌡️ Teplota: <b>${d.temp}</b>`);
      li.push(`🌙 Mesiace: <b>${d.moons}</b>`);
      li.push(`💡 Svetlo zo Slnka sem letí <b>${d.light}</b>`);
      li.push(`🪐 ${d.fun}`);
    }
    $("#trip-facts").innerHTML = li.map((x) => (x.startsWith("<li") ? x : `<li>${x}</li>`)).join("");
  }

  function refreshStrip() {
    const got = passport();
    $$("#trip-strip .dest").forEach((b) => {
      b.classList.toggle("active", !!cur && b.dataset.id === cur.id);
      b.querySelector(".stamp-dot").textContent = got.includes(b.dataset.id) ? "🛂" : "";
    });
    $("#btn-passport").textContent = `🛂 Pas ${got.length}/${PLACES.length}`;
  }

  function choose(d) {
    sfx.pop();
    if (d.sun) {
      if (cur && !cur.sun) d.prev = cur.id;   // obloha ostane z planéty, kde stojíme
      cur = d; fillInfo(); refreshStrip();
      say("Tam nie! Zhorel by som! 🔥");
      sfx.boing();
      return;
    }
    if (travel > 0 || (cur && cur.id === d.id)) return;
    travelTo = d; travel = 1.3; jumping = false; jumpY = 0;
    sfx.spin();
  }

  function arrive(d) {
    cur = d;
    fillInfo();
    const got = passport();
    if (!got.includes(d.id)) {
      got.push(d.id);
      store.set("passport", got);
      let gain = 3;
      if (got.length === PLACES.length) gain += 10;
      const fresh = bankStars(gain);
      sfx.star();
      toast(got.length === PLACES.length
        ? `🏅 Navštívila si všetky miesta! +${gain} ⭐`
        : `🛂 Nová pečiatka: ${d.name}! +3 ⭐` + (fresh.length ? ` 🎁 ${fresh.map((x) => x.e).join(" ")}` : ""));
    }
    refreshStrip();
    const hello = { earth: "Doma! 🏡", moon: "Juchú, som ľahučký! 🌕" }[d.id]
      || (d.ground === "gas" ? "Hups, tu nie je pevná zem! ☁️" : d.feel === "hot" ? "Uff, tu je horúco! 🥵" : d.feel === "cold" ? "Brrr, zima! 🥶" : "Raz horúco, raz zima!");
    say(hello);
  }

  function jump() {
    if (!cur || cur.sun || travel > 0 || jumping) return;
    jumping = true;
    jumpV = Math.sqrt(2 * gPx(1) * H * 0.07);   // rovnaký odraz všade, rozdiel robí gravitácia
    sfx.jump();
  }
  // gravitácia v pixeloch: na Zemi trvá skok asi pol sekundy
  const gPx = (g) => 1.85 * H * g;

  function update(dt) {
    t += dt;
    if (bubble) { bubble.life -= dt; if (bubble.life <= 0) bubble = null; }
    if (squash > 0) squash = Math.max(0, squash - dt * 4);
    if (travel > 0) {
      travel -= dt;
      if (travel <= 0) arrive(travelTo);
      return;
    }
    if (jumping) {
      jumpV -= gPx(cur.g) * dt;
      jumpY += jumpV * dt;
      if (jumpY <= 0) {
        jumpY = 0; jumping = false; squash = 1;
        sfx.land();
        fillInfo(true);
        say(cur.g < 0.5 ? "Letím ako pierko! 🪶" : cur.g > 2 ? "Uff, som ťažký ako slon! 🐘" : "Hop!", 1.6);
      }
    }
  }

  function drawSky(d) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, d.sky[0]); g.addColorStop(1, d.sky[1]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const dark = ["#000000", "#050e33", "#0a2230", "#151530", "#1d1530"].includes(d.sky[0]);
    if (dark) {
      ctx.fillStyle = "#fff";
      stars.forEach((s) => { ctx.globalAlpha = 0.5 + Math.sin(t * 2 + s.x * 40) * 0.3; ctx.fillRect(s.x * W, s.y * H, s.r * 2, s.r * 2); });
      ctx.globalAlpha = 1;
    }
    // Slnko: čím ďalej, tým menšie
    const sr = clamp((H * 0.075) / d.au, 2.5, H * 0.2), sx = W * 0.8, sy = H * 0.2;
    const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, sr * 3 + 8);
    glow.addColorStop(0, "rgba(255,240,180,.9)"); glow.addColorStop(1, "rgba(255,240,180,0)");
    ctx.globalAlpha = d.haze ? 0.5 : 1;
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(sx, sy, sr * 3 + 8, 0, 7); ctx.fill();
    ctx.fillStyle = "#fff6c8"; ctx.beginPath(); ctx.arc(sx, sy, sr, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
    if (d.au > 3) {
      ctx.font = "bold 14px system-ui"; ctx.textAlign = "center"; ctx.fillStyle = "rgba(255,255,255,.75)";
      ctx.fillText("☝️ to malé je Slnko", sx, sy + Math.max(sr, 6) + 22);
    }
    if (d.earthInSky) {   // z Mesiaca vidno Zem
      const ex = W * 0.25, ey = H * 0.22, er = H * 0.07;
      const eg = ctx.createRadialGradient(ex - er * 0.3, ey - er * 0.3, 2, ex, ey, er);
      eg.addColorStop(0, "#9fdcff"); eg.addColorStop(1, "#1f5fb8");
      ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(ex, ey, er, 0, 7); ctx.fill();
      ctx.fillStyle = "#4fbf5a"; ctx.beginPath(); ctx.ellipse(ex + er * 0.2, ey - er * 0.1, er * 0.35, er * 0.25, 0.5, 0, 7); ctx.fill();
      ctx.font = "bold 14px system-ui"; ctx.textAlign = "center"; ctx.fillStyle = "rgba(255,255,255,.8)";
      ctx.fillText("Zem 🌍", ex, ey + er + 18);
    }
    if (d.twoMoons) {
      ctx.fillStyle = "#d9c8b8";
      ctx.beginPath(); ctx.arc(W * 0.3, H * 0.15, 6, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(W * 0.48, H * 0.3, 3, 0, 7); ctx.fill();
    }
    if (d.rings) {   // prstence Saturna cez celú oblohu
      [["rgba(245,228,170,.85)", 16], ["rgba(214,186,120,.8)", 10], ["rgba(250,240,200,.7)", 6]].forEach(([col, lw], i) => {
        ctx.strokeStyle = col; ctx.lineWidth = lw;
        ctx.beginPath(); ctx.ellipse(W * 0.5, H * 1.05, W * 0.75 + i * 22, H * 0.7 + i * 22, -0.1, Math.PI * 1.02, Math.PI * 1.98); ctx.stroke();
      });
    }
  }

  function drawGround(d, gy) {
    if (d.ground === "gas") {
      // pásy oblakov, ktoré sa pomaly hýbu
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = d.gc[i % d.gc.length];
        ctx.beginPath();
        const y0 = gy + i * ((H - gy) / 5) - 6;
        ctx.moveTo(0, H);
        for (let x = 0; x <= W; x += 20) ctx.lineTo(x, y0 + Math.sin(x / 60 + t * 0.8 + i) * 5);
        ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
      }
      return;
    }
    const g = ctx.createLinearGradient(0, gy, 0, H);
    g.addColorStop(0, d.gc[0]); g.addColorStop(1, d.gc[1]);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(0, gy + 10);
    ctx.quadraticCurveTo(W / 2, gy - 18, W, gy + 10);
    ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
    if (d.ground === "rock" || d.ground === "sand") {   // krátery a kamene
      ctx.fillStyle = "rgba(0,0,0,.18)";
      [[0.12, 0.3, 40], [0.7, 0.5, 60], [0.88, 0.2, 26], [0.3, 0.75, 34], [0.55, 0.85, 22]].forEach(([x, y, r]) => {
        ctx.beginPath(); ctx.ellipse(W * x, gy + (H - gy) * y, r, r * 0.35, 0, 0, 7); ctx.fill();
      });
    }
    if (d.ground === "grass") {
      ctx.font = "26px serif"; ctx.textAlign = "center";
      ["🌷", "🌼", "🌳", "🌷"].forEach((e, i) => ctx.fillText(e, W * (0.1 + i * 0.27), gy + (H - gy) * (0.45 + (i % 2) * 0.25)));
    }
  }

  function drawAlien(d, gy) {
    const img = alienImg();
    const ah = clamp(H * 0.24, 70, 190);
    const aw = (img.width / img.height) * ah;
    const ax = W * 0.42;
    const shiver = (d.feel === "cold" || (d.feel === "both" && Math.sin(t * 1.5) < 0)) ? Math.sin(t * 50) * 2 : 0;
    const hot = d.feel === "hot" || (d.feel === "both" && Math.sin(t * 1.5) >= 0);
    // tieň
    ctx.fillStyle = "rgba(0,0,0,.25)";
    const k = 1 - Math.min(0.7, jumpY / (H * 0.6));
    ctx.beginPath(); ctx.ellipse(ax, gy + 4, aw * 0.4 * k, 9 * k, 0, 0, 7); ctx.fill();
    const sq = 1 - Math.sin(squash * Math.PI) * 0.2 + Math.sin(t * 3) * 0.02;
    ctx.save();
    ctx.translate(ax + shiver, gy - jumpY);
    ctx.scale(2 - sq, sq);
    ctx.drawImage(img, -aw / 2, -ah, aw, ah);
    if (creature.img) {
      const er = clamp(Math.min(aw, ah) * 0.13, 7, 20);
      [-1, 1].forEach((sd) => {
        const ex = sd * aw * 0.17, ey = -ah / 2 - ah * 0.22;
        ctx.fillStyle = "#fff"; ctx.strokeStyle = "#222"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(ex, ey, er, 0, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#111";
        ctx.beginPath(); ctx.arc(ex + Math.sin(t) * er * 0.3, ey - (jumping ? er * 0.35 : 0), er * 0.5, 0, 7); ctx.fill();
      });
      ctx.save(); ctx.translate(0, -ah / 2);
      drawStickers(ctx, creature.stickers, aw, ah);
      ctx.restore();
    }
    // horúco = kvapky potu, zima = cencúľ
    if (hot) {
      ctx.fillStyle = "#7fd0ff";
      for (let i = 0; i < 3; i++) {
        const p = (t * 1.2 + i / 3) % 1;
        ctx.beginPath(); ctx.ellipse(-aw * 0.35 + i * aw * 0.35, -ah * 0.9 + p * ah * 0.5, 4, 6, 0, 0, 7);
        ctx.globalAlpha = 1 - p; ctx.fill(); ctx.globalAlpha = 1;
      }
    } else if (shiver) {
      ctx.fillStyle = "#e6f7ff";
      ctx.beginPath(); ctx.moveTo(aw * 0.05, -ah * 0.45); ctx.lineTo(aw * 0.12, -ah * 0.45); ctx.lineTo(aw * 0.085, -ah * 0.3); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    // bublina
    if (bubble) {
      ctx.globalAlpha = Math.min(1, bubble.life * 2);
      ctx.font = "bold 24px 'Comic Sans MS', 'Comic Neue', system-ui";
      ctx.textAlign = "center";
      const bw = ctx.measureText(bubble.text).width + 28;
      const bx = clamp(ax + aw * 0.6, bw / 2 + 6, W - bw / 2 - 6), by = Math.max(30, gy - jumpY - ah - 30);
      ctx.fillStyle = "#fff";
      roundRect(ctx, bx - bw / 2, by - 22, bw, 40, 20); ctx.fill();
      ctx.fillStyle = "#3a1d6e";
      ctx.fillText(bubble.text, bx, by + 6);
      ctx.globalAlpha = 1;
    }
  }

  function render() {
    ctx.clearRect(0, 0, W, H);
    if (travel > 0) {   // let medzi planétami: hviezdy uháňajú okolo
      ctx.fillStyle = "#07041a"; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = "rgba(255,255,255,.8)";
      const k = 1 - travel / 1.3;
      for (let i = 0; i < 60; i++) {
        const a = i * 2.39996, r0 = ((i * 37 + t * 900) % (W * 0.7));
        ctx.lineWidth = 1 + (i % 3);
        ctx.beginPath();
        ctx.moveTo(W / 2 + Math.cos(a) * r0, H / 2 + Math.sin(a) * r0);
        ctx.lineTo(W / 2 + Math.cos(a) * (r0 + 20 + k * 60), H / 2 + Math.sin(a) * (r0 + 20 + k * 60));
        ctx.stroke();
      }
      ctx.font = "bold 26px 'Comic Sans MS', 'Comic Neue', system-ui";
      ctx.textAlign = "center"; ctx.fillStyle = "#fff";
      ctx.fillText(`Letíme: ${travelTo.name} 🚀`, W / 2, H * 0.85);
      const img = alienImg(), s = clamp(H * 0.16, 50, 120) / Math.max(img.width, img.height);
      ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(Math.sin(t * 6) * 0.2);
      ctx.drawImage(img, (-img.width * s) / 2, (-img.height * s) / 2, img.width * s, img.height * s);
      ctx.restore();
      return;
    }
    const d = cur.sun ? DEST.find((x) => x.id === (cur.prev || "earth")) : cur;
    const gy = H * 0.8;
    drawSky(d);
    drawGround(d, gy);
    drawAlien(d, gy);
  }

  function loop(ts) {
    const dt = Math.min(1 / 30, (ts - (lastT || ts)) / 1000) || 1 / 60;
    lastT = ts;
    update(dt);
    render();
    raf = requestAnimationFrame(loop);
  }

  canvas.addEventListener("pointerdown", (e) => { e.preventDefault(); sfx.unlock(); jump(); });
  window.addEventListener("keydown", (e) => {
    if (currentScreen === "trip" && (e.key === " " || e.key === "ArrowUp")) { e.preventDefault(); jump(); }
  });
  window.addEventListener("resize", () => { if (raf) resize(); });

  // pas s pečiatkami
  $("#btn-passport").onclick = () => {
    sfx.pop();
    const got = passport();
    $("#passport-text").textContent = got.length === PLACES.length
      ? "Navštívila si úplne všetko! Si skutočná vesmírna cestovateľka. 🏅"
      : `Máš ${got.length} z ${PLACES.length} pečiatok. Za každú novú dostaneš 3 ⭐.`;
    $("#stamps").innerHTML = PLACES.map((d) => got.includes(d.id)
      ? `<div class="stamp got"><span class="ball" style="${ballStyle(d, 30)}"></span>${d.name}</div>`
      : `<div class="stamp">❔<br>?</div>`).join("");
    $("#passport").classList.add("show");
  };
  $("#passport-close").onclick = () => { sfx.pop(); $("#passport").classList.remove("show"); };

  return {
    enter() {
      const m = me();
      ageIn.value = m.age; kgIn.value = m.kg;
      resize();
      if (!cur || cur.sun) { cur = null; arrive(DEST.find((x) => x.id === "earth")); }
      else { fillInfo(); refreshStrip(); }
      lastT = 0;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(loop);
    },
    stop() { cancelAnimationFrame(raf); raf = null; $("#passport").classList.remove("show"); },
  };
})();

/* =========================================================
   8) KVÍZ DŇA — jedna otázka denne, správne na prvý pokus = 3 ⭐
   ========================================================= */
// a[0] je vždy správna odpoveď (na obrazovke sa poradie zamieša)
const QUIZ = [
  { q: "Ktorá planéta je najväčšia?", a: ["Jupiter", "Zem", "Mars"], e: "Do Jupitera by sa zmestili všetky ostatné planéty dokopy." },
  { q: "Ktorá planéta je najbližšie k Slnku?", a: ["Merkúr", "Venuša", "Neptún"], e: "Merkúr je najbližšie k Slnku a je aj najmenší." },
  { q: "Prečo je Mars červený?", a: ["Má hrdzavý piesok", "Je veľmi horúci", "Je pokrytý jahodami"], e: "Piesok a kamene na Marse obsahujú hrdzu." },
  { q: "Ako dlho letí svetlo zo Slnka na Zem?", a: ["Asi 8 minút", "Asi 1 sekundu", "Asi 1 deň"], e: "Svetlo je strašne rýchle, ale Slnko je veľmi ďaleko." },
  { q: "Kto bol prvý človek vo vesmíre?", a: ["Jurij Gagarin", "Neil Armstrong", "Ivan Bella"], e: "Gagarin letel do vesmíru v roku 1961." },
  { q: "Kto bol prvý Slovák vo vesmíre?", a: ["Ivan Bella", "Jurij Gagarin", "Neil Armstrong"], e: "Ivan Bella letel v roku 1999 na stanicu Mir." },
  { q: "Ktorá planéta má najznámejšie prstence?", a: ["Saturn", "Mars", "Merkúr"], e: "Saturnove prstence sú z ľadu a kameňov." },
  { q: "Koľko by si vážila na Mesiaci?", a: ["Menej ako na Zemi", "Viac ako na Zemi", "Rovnako"], e: "Na Mesiaci je slabšia gravitácia, vážila by si asi šesťkrát menej." },
  { q: "Prečo je na Mesiaci obloha čierna aj cez deň?", a: ["Nie je tam vzduch", "Je tam stále noc", "Je tam dym"], e: "Modrú oblohu robí vzduch a ten na Mesiaci nie je." },
  { q: "Čo je padajúca hviezda?", a: ["Kamienok, ktorý zhorí vo vzduchu", "Hviezda, ktorá spadla", "Lietadlo"], e: "Hviezdy nepadajú. Je to malý kamienok z vesmíru." },
  { q: "Ako sa volá naša galaxia?", a: ["Mliečna dráha", "Andromeda", "Slnečná cesta"], e: "Je v nej viac ako sto miliárd hviezd." },
  { q: "Ktorá planéta je najhorúcejšia?", a: ["Venuša", "Merkúr", "Mars"], e: "Venuša má hustý vzduch, ktorý drží teplo ako perina." },
  { q: "Koľko mesiacov má Zem?", a: ["Jeden", "Dva", "Žiadny"], e: "Máme jeden Mesiac. Mars má dva, Jupiter vyše 90." },
  { q: "Ktorá planéta sa kotúľa okolo Slnka na boku?", a: ["Urán", "Saturn", "Zem"], e: "Urán je naklonený na bok, ako guľa." },
  { q: "Čo je Slnko?", a: ["Hviezda", "Planéta", "Mesiac"], e: "Slnko je hviezda. Iné hviezdy sú tiež slnká, len veľmi ďaleko." },
  { q: "Kde je najvyššia hora v slnečnej sústave?", a: ["Na Marse", "Na Zemi", "Na Mesiaci"], e: "Olympus Mons na Marse je asi dva a pol krát vyšší ako Mount Everest." },
  { q: "Prečo hviezdy blikajú?", a: ["Ich svetlo prechádza nepokojným vzduchom", "Zapínajú sa a vypínajú", "Mávajú nám"], e: "Vzduch nad nami sa hýbe, a tak sa svetlo hviezd chveje." },
  { q: "Čo spôsobuje príliv a odliv v mori?", a: ["Mesiac", "Vietor", "Ryby"], e: "Mesiac svojou gravitáciou ťahá vodu v moriach." },
  { q: "Ako spia astronauti na vesmírnej stanici?", a: ["V spacáku pripevnenom na stene", "V normálnej posteli", "Vôbec nespia"], e: "Spacák je pripevnený, aby počas spánku neodleteli." },
  { q: "Prečo astronauti vo vesmíre nesypú soľ?", a: ["Zrniečka by lietali všade", "Soľ je tam zakázaná", "Nemajú ju radi"], e: "Majú ju rozpustenú v tekutine." },
  { q: "Aký tvar má plameň sviečky vo vesmíre?", a: ["Guľatý", "Špicatý", "Štvorcový"], e: "Bez gravitácie teplý vzduch nestúpa hore, a tak je plameň guľatý a modrý." },
  { q: "Ktorá planéta má mesiace Phobos a Deimos?", a: ["Mars", "Jupiter", "Venuša"], e: "Ich mená znamenajú Strach a Hrôza." },
  { q: "Ktorý mesiac má stovky sopiek?", a: ["Io", "Titan", "Náš Mesiac"], e: "Io obieha okolo Jupitera." },
  { q: "Čo je čierna diera?", a: ["Miesto, odkiaľ neunikne ani svetlo", "Diera v Zemi", "Tmavá planéta"], e: "Má takú silnú gravitáciu, že z nej nič neutečie." },
  { q: "Koľko dní trvá rok na Zemi?", a: ["365", "30", "100"], e: "Za 365 dní obletí Zem raz okolo Slnka." },
  { q: "Čo je kométa?", a: ["Ľadová guľa s chvostom", "Malá hviezda", "Raketa"], e: "Keď sa priblíži k Slnku, narastie jej žiariaci chvost." },
  { q: "Ktoré zviera letelo ako prvé okolo Zeme?", a: ["Fenka Lajka", "Mačka", "Opica"], e: "Lajka letela v roku 1957." },
  { q: "Prečo sa Zemi hovorí Modrá planéta?", a: ["Má veľa vody", "Je veľmi studená", "Je natretá na modro"], e: "Väčšinu Zeme pokrývajú moria a oceány." },
  { q: "Kedy nastane zatmenie Slnka?", a: ["Keď je Mesiac medzi Slnkom a Zemou", "Keď prší", "Každú noc"], e: "Mesiac vtedy zakryje Slnko." },
  { q: "Na ktorej planéte fúkajú najsilnejšie vetry?", a: ["Neptún", "Mars", "Merkúr"], e: "Vetry na Neptúne sú rýchlejšie ako lietadlo." },
  { q: "Má Jupiter pevný povrch, na ktorý sa dá postaviť?", a: ["Nie, je z plynu", "Áno, kamenný", "Áno, piesočný"], e: "Jupiter je obrovská guľa plynu." },
  { q: "Kde by si vyskočila najvyššie?", a: ["Na Mesiaci", "Na Zemi", "Na Jupiteri"], e: "Mesiac má najslabšiu gravitáciu z týchto troch. Vyskúšaj to vo Výlete do vesmíru!" },
  { q: "Ako sa volá trpasličia planéta s ľadovým srdcom?", a: ["Pluto", "Mars", "Urán"], e: "Srdce na Plute vyfotila sonda New Horizons." },
  { q: "Čo je Polárka?", a: ["Hviezda, ktorá stojí skoro na jednom mieste", "Planéta", "Kométa"], e: "Podľa nej sa kedysi orientovali námorníci." },
  { q: "Ako sa volá robotické autíčko, ktoré jazdí po Marse?", a: ["Perseverance", "Voyager", "Hubble"], e: "Mal so sebou aj malý vrtuľník Ingenuity." },
  { q: "Čo je Voyager 1?", a: ["Sonda, ktorá je najďalej od Zeme", "Raketa na Mesiac", "Ďalekohľad"], e: "Letí vesmírom už od roku 1977." },
  { q: "Aká zima je ďaleko vo vesmíre?", a: ["Skoro −270 °C", "0 °C", "−10 °C"], e: "Ďaleko od hviezd je takmer najväčšia možná zima." },
  { q: "Prečo vo vesmíre nepočuť zvuk?", a: ["Nie je tam vzduch", "Všetci spia", "Je tam príliš hlučno"], e: "Zvuk potrebuje vzduch, aby sa mohol šíriť." },
  { q: "Ktorá planéta je najmenšia?", a: ["Merkúr", "Jupiter", "Zem"], e: "Merkúr je len o trochu väčší ako náš Mesiac." },
  { q: "Kde vychádza Slnko na Venuši?", a: ["Na západe", "Na východe", "Nikdy nevychádza"], e: "Venuša sa točí opačne ako väčšina planét." },
  { q: "Čo je asteroid?", a: ["Kameň, ktorý obieha okolo Slnka", "Malá hviezda", "Mesiac Zeme"], e: "Najviac asteroidov je medzi Marsom a Jupiterom." },
  { q: "Koľko planét je v slnečnej sústave?", a: ["8", "5", "12"], e: "Merkúr, Venuša, Zem, Mars, Jupiter, Saturn, Urán a Neptún." },
  { q: "Ktorý ďalekohľad odštartoval na Vianoce 2021?", a: ["Ďalekohľad Jamesa Webba", "Hubblov ďalekohľad", "Galileov ďalekohľad"], e: "Vidí svetlo, ktoré vyletelo, keď bol vesmír ešte mladý." },
  { q: "Čo je Večernica?", a: ["Planéta Venuša", "Mesiac", "Polárka"], e: "Venuša večer na oblohe svieti najjasnejšie." },
  { q: "Prečo je Urán modrý?", a: ["Má vo vzduchu plyn metán", "Je celý z vody", "Odráža more zo Zeme"], e: "Metán pohlcuje červené svetlo, a tak planéta vyzerá modrá." },
  { q: "Na ktorej planéte by si mala narodeniny najčastejšie?", a: ["Na Merkúre", "Na Zemi", "Na Neptúne"], e: "Rok na Merkúre trvá len 88 dní!" },
];

const quiz = (() => {
  const dayNo = () => { const n = new Date(); return Math.floor((n - n.getTimezoneOffset() * 60000) / 86400000); };
  let q = null, tries = 0;

  function refreshBtn() {
    const done = store.get("quizDay", -1) === dayNo();
    const b = $("#btn-quiz");
    b.textContent = done ? "✅ Kvíz dňa splnený" : "❓ Kvíz dňa (+3 ⭐)";
    b.classList.toggle("done", done);
  }

  function finish(correctBtn) {
    $$("#quiz-answers .quiz-ans").forEach((x) => (x.disabled = true));
    correctBtn.classList.add("right");
    $("#quiz-explain").textContent = "💡 " + q.e;
    $("#quiz-close").hidden = false;
  }

  function open() {
    sfx.pop();
    q = QUIZ[dayNo() % QUIZ.length];
    tries = 0;
    const done = store.get("quizDay", -1) === dayNo();
    $("#quiz-q").textContent = q.q;
    $("#quiz-explain").textContent = "";
    $("#quiz-close").hidden = true;
    const box = $("#quiz-answers");
    box.innerHTML = "";
    const order = q.a.map((text, i) => ({ text, ok: i === 0 })).sort(() => Math.random() - 0.5);
    let correctBtn = null;
    order.forEach((o) => {
      const b = document.createElement("button");
      b.className = "quiz-ans";
      b.textContent = o.text;
      b.onclick = () => {
        if (!o.ok) {
          tries++;
          b.classList.add("wrong"); b.disabled = true;
          sfx.boing();
          $("#quiz-explain").textContent = "Skús ešte raz! 🤔";
          return;
        }
        const gain = tries === 0 ? 3 : 1;
        store.set("quizDay", dayNo());
        const fresh = bankStars(gain);
        sfx.star();
        toast(`Správne! +${gain} ⭐` + (fresh.length ? ` 🎁 ${fresh.map((x) => x.e).join(" ")}` : ""));
        finish(b);
        refreshBtn();
        showFact();
      };
      box.appendChild(b);
      if (o.ok) correctBtn = b;
    });
    if (done) finish(correctBtn);   // dnes už splnené: len ukáž správnu odpoveď
    $("#quiz").classList.add("show");
  }

  $("#btn-quiz").onclick = open;
  $("#quiz-close").onclick = () => { sfx.pop(); $("#quiz").classList.remove("show"); };
  return { refreshBtn };
})();


/* =========================================================
   9) SÚHVEZDIA — spoj bodky na skutočnej oblohe, vymysli vlastné
   ========================================================= */
// s = hviezdy [x, y, veľkosť, meno, farba?] v štvorci 0..1, seq = poradie ťukania (môže sa vracať)
const CONSTS = [
  { id: "voz", name: "Veľký voz",
    s: [[0.30, 0.30, 1.2, "Dubhe"], [0.32, 0.54, 1.1, "Merak"], [0.52, 0.60, 1, "Phecda"], [0.52, 0.40, 0.8, "Megrez"],
        [0.66, 0.36, 1.2, "Alioth"], [0.79, 0.31, 1.1, "Mizar"], [0.93, 0.40, 1.1, "Alkaid"]],
    seq: [6, 5, 4, 3, 0, 1, 2, 3],
    when: "Na severe ho uvidíš za jasnej noci celý rok.",
    how: "Predĺž čiaru medzi hviezdami Merak a Dubhe (zadná stena vozíka) asi päťkrát a trafíš Polárku.",
    fun: "Veľký voz je chvost a chrbát súhvezdia Veľká medvedica. Pri hviezde Mizar je malá hviezdička Alcor. Kedysi sa podľa nej skúšal zrak." },
  { id: "maly", name: "Malý voz",
    s: [[0.18, 0.24, 1.3, "Polárka", "#fffbe0"], [0.32, 0.30, 0.6, "Yildun"], [0.45, 0.38, 0.7, "Epsilon"], [0.55, 0.52, 0.7, "Zeta"],
        [0.72, 0.55, 0.8, "Eta"], [0.78, 0.72, 1, "Pherkad"], [0.60, 0.72, 1.2, "Kochab", "#ffd2a0"]],
    seq: [0, 1, 2, 3, 4, 5, 6, 3],
    when: "Celý rok na severe. Polárka stojí stále skoro na tom istom mieste.",
    how: "Najprv nájdi Veľký voz a podľa neho Polárku. Je na konci rúčky Malého vozu.",
    fun: "Polárka ukazuje, kde je sever. Podľa nej sa kedysi orientovali námorníci aj cestovatelia." },
  { id: "kasiopeja", name: "Kasiopeja",
    s: [[0.10, 0.40, 1, "Caph"], [0.30, 0.62, 1.1, "Schedar", "#ffd2a0"], [0.48, 0.42, 1.1, "Gamma"], [0.67, 0.62, 0.9, "Ruchbah"], [0.88, 0.40, 0.9, "Segin"]],
    seq: [0, 1, 2, 3, 4],
    when: "Celý rok na severe, najkrajšie na jeseň a v zime.",
    how: "Hľadaj veľké písmeno W alebo M. Je na opačnej strane Polárky ako Veľký voz.",
    fun: "Podľa starej gréckej povesti je to kráľovná Kasiopeja, ktorá sedí na tróne." },
  { id: "orion", name: "Orión",
    s: [[0.30, 0.24, 1.4, "Betelgeuse", "#ffb27a"], [0.68, 0.27, 1.1, "Bellatrix"], [0.50, 0.10, 0.7, "Meissa"],
        [0.42, 0.53, 1, "Alnitak"], [0.50, 0.51, 1, "Alnilam"], [0.58, 0.49, 1, "Mintaka"],
        [0.35, 0.84, 1, "Saiph"], [0.71, 0.81, 1.4, "Rigel", "#b4ccff"]],
    seq: [2, 0, 3, 6, 3, 4, 5, 7, 5, 1, 2],
    when: "V zime večer nízko na juhu. Je to jedno z najkrajších súhvezdí.",
    how: "Hľadaj tri jasné hviezdy tesne vedľa seba v rovnej rade. To je Oriónov opasok.",
    fun: "Orión je lovec. Betelgeuse na jeho pleci je červená a Rigel pri nohe modrá. Ten rozdiel farieb uvidíš aj bez ďalekohľadu!" },
  { id: "labut", name: "Labuť",
    s: [[0.50, 0.10, 1.3, "Deneb"], [0.50, 0.42, 1.1, "Sadr"], [0.50, 0.88, 0.9, "Albireo", "#ffe09a"], [0.20, 0.52, 1, "Gienah"], [0.80, 0.34, 0.9, "Delta"]],
    seq: [0, 1, 2, 1, 3, 1, 4],
    when: "V lete a na jeseň večer vysoko nad hlavou.",
    how: "Hľadaj veľký kríž. Deneb na jeho vrchu je veľmi jasná hviezda.",
    fun: "Labuť letí pozdĺž Mliečnej dráhy. Albireo v ďalekohľade nie je jedna hviezda, ale dve: žltá a modrá." },
];

const sky = (() => {
  const canvas = $("#sky-canvas");
  const ctx = canvas.getContext("2d");
  let W = 0, H = 0, raf = null, t = 0, lastT = 0;
  let bg = [], mode = null, progress = 0, wrongT = 0, celebrate = 0;
  let own = null;   // { stars:[{u,v,r}], lines:[[i,j]], sel }
  const done = () => store.get("constDone", []);
  const mine = () => store.get("myConst", []);

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    bg = Array.from({ length: 160 }, () => ({ x: rand(0, W), y: rand(0, H), r: rand(0.3, 1.1), p: rand(0, 6) }));
  }

  // --- pozícia hviezd súhvezdia na plátne
  function box() {
    const top = 52;   // miesto na nadpis
    const s = Math.min(W * 0.9, (H - top) * 0.88);
    return { x: (W - s) / 2, y: top + (H - top - s) / 2, s };
  }
  function starPos(c, i) {
    const b = box(), st = c.s[i];
    return { x: b.x + st[0] * b.s, y: b.y + st[1] * b.s, r: 3 + st[2] * 3.5, name: st[3], color: st[4] || "#ffffff" };
  }
  const ownPos = (st) => ({ x: st.u * W, y: st.v * H, r: st.r });

  // --- čipy hore
  function renderChips() {
    const box = $("#const-chips");
    box.innerHTML = "";
    const d = done();
    const add = (label, cls, active, onclick) => {
      const b = document.createElement("button");
      b.className = "chip" + (cls ? " " + cls : "") + (active ? " active" : "");
      b.textContent = label;
      b.onclick = () => { sfx.pop(); onclick(); };
      box.appendChild(b);
    };
    CONSTS.forEach((c) => add((d.includes(c.id) ? "✅ " : "⭐ ") + c.name, "", mode && mode.c === c, () => openConst(c)));
    add("➕ Vymysli vlastné", "own", mode && mode.type === "new", openNew);
    mine().forEach((m, i) => add("💖 " + m.name, "own", mode && mode.type === "saved" && mode.i === i, () => openSaved(i)));
    $("#const-count").textContent = `✅ ${d.filter((id) => CONSTS.some((c) => c.id === id)).length}/${CONSTS.length}`;
  }

  function info(html) { $("#const-info").innerHTML = html; }

  function openConst(c) {
    mode = { type: "con", c };
    progress = 0; celebrate = 0;
    $("#sky-tools").classList.remove("show");
    info(`<h3>${c.name}</h3>
      <p>👆 Ťukaj na hviezdu, ktorá <b>bliká</b>, a spoj celé súhvezdie.</p>
      <p>🕗 <b>Kedy ho hľadať:</b> ${c.when}</p>`);
    renderChips();
  }

  function completeConst(c) {
    celebrate = 2;
    sfx.spin(); sfx.star();
    const d = done();
    let msg = "Hurá, súhvezdie je spojené! ✨";
    if (!d.includes(c.id)) {
      d.push(c.id);
      store.set("constDone", d);
      let gain = 2;
      if (CONSTS.every((x) => d.includes(x.id))) gain += 5;
      const fresh = bankStars(gain);
      msg = `Súhvezdie ${c.name} je spojené! +${gain} ⭐` + (fresh.length ? ` 🎁 ${fresh.map((x) => x.e).join(" ")}` : "");
    }
    toast(msg);
    info(`<h3>✨ ${c.name}</h3>
      <p>🕗 <b>Kedy ho hľadať:</b> ${c.when}</p>
      <p>🔭 <b>Ako ho nájdeš:</b> ${c.how}</p>
      <p>💡 ${c.fun}</p>
      <p class="star-names">⭐ Hviezdy: ${c.s.map((x) => x[3]).join(", ")}</p>
      <p>🌙 Skús ho dnes večer nájsť na naozajstnej oblohe!</p>
      <button class="big-btn blue small" id="const-again">🔁 Spojiť znova</button>`);
    $("#const-again").onclick = () => { sfx.pop(); openConst(c); };
    renderChips();
  }

  function openNew() {
    mode = { type: "new" };
    own = {
      stars: Array.from({ length: 34 }, () => ({ u: rand(0.06, 0.94), v: rand(0.16, 0.92), r: rand(2.5, 6) })),
      lines: [], sel: null,
    };
    $("#sky-tools").classList.add("show");
    info(`<h3>➕ Moje súhvezdie</h3>
      <p>Ťukni na hviezdu a potom na ďalšiu, spojí ich čiara. Ďalším ťuknutím pokračuješ od poslednej hviezdy.</p>
      <p>Chceš začať inde? Ťukni dvakrát na tú istú hviezdu.</p>
      <p>Môže to byť zvieratko, rozprávková postava, auto, čokoľvek! Keď budeš hotová, daj ✅ Pomenovať.</p>
      <p>💡 Aj skutočné súhvezdia si vymysleli ľudia pred tisíckami rokov. Videli v hviezdach zvieratá a hrdinov z rozprávok.</p>`);
    renderChips();
  }

  function openSaved(i) {
    const m = mine()[i];
    if (!m) return;
    mode = { type: "saved", i, m };
    $("#sky-tools").classList.remove("show");
    info(`<h3>💖 ${m.name}</h3>
      <p>Toto súhvezdie si vymyslela ty! Má ${m.stars.length} ${m.stars.length < 5 ? "hviezdy" : "hviezd"} a ${m.lines.length} ${m.lines.length === 1 ? "čiaru" : m.lines.length < 5 ? "čiary" : "čiar"}.</p>
      <button class="big-btn pink small" id="const-del">🗑️ Zmazať</button>`);
    $("#const-del").onclick = () => {
      if (!confirm(`Naozaj zmazať súhvezdie ${m.name}?`)) return;
      const list = mine(); list.splice(i, 1); store.set("myConst", list);
      openConst(CONSTS[0]);
    };
    renderChips();
  }

  // --- ťuknutie
  function nearest(list, p) {
    let best = -1, bd = 34;
    list.forEach((s, i) => { const d = Math.hypot(s.x - p.x, s.y - p.y); if (d < bd) { bd = d; best = i; } });
    return best;
  }

  canvas.addEventListener("pointerdown", (e) => {
    sfx.unlock();
    if (canvas.clientWidth !== W || canvas.clientHeight !== H) resize();
    const r = canvas.getBoundingClientRect();
    const p = { x: e.clientX - r.left, y: e.clientY - r.top };
    if (!mode) return;
    if (mode.type === "con") {
      const c = mode.c;
      if (progress >= c.seq.length) return;
      const i = nearest(c.s.map((_, k) => starPos(c, k)), p);
      if (i < 0) return;
      if (i === c.seq[progress]) {
        progress++;
        tone(500 + progress * 60);
        if (progress === c.seq.length) completeConst(c);
      } else { wrongT = 0.5; sfx.boing(); }
    } else if (mode.type === "new") {
      const pts = own.stars.map(ownPos);
      const i = nearest(pts, p);
      if (i < 0) return;
      if (own.sel === null) { own.sel = i; tone(600); return; }
      if (own.sel === i) { own.sel = null; sfx.pop(); return; }   // dvojťuk = pustiť
      const exists = own.lines.some(([a, b]) => (a === own.sel && b === i) || (a === i && b === own.sel));
      if (!exists) own.lines.push([own.sel, i]);
      own.sel = i;
      tone(500 + Math.min(own.lines.length, 15) * 40);
    }
  });

  // jemný tón pri spájaní (vyššie a vyššie)
  function tone(f) { sfx.note(f); }

  $("#sky-undo").onclick = () => {
    if (!own || !own.lines.length) return;
    const last = own.lines.pop();
    own.sel = own.lines.length ? last[0] : null;
    sfx.pop();
  };
  $("#sky-clear").onclick = () => { if (own) { own.lines = []; own.sel = null; sfx.deflate(); } };
  $("#sky-done").onclick = () => {
    if (!own || own.lines.length < 2) { toast("Spoj aspoň 3 hviezdy čiarami ✨"); sfx.boing(); return; }
    sfx.pop();
    $("#const-name-input").value = "";
    $("#const-name").classList.add("show");
    setTimeout(() => $("#const-name-input").focus(), 50);
  };
  $("#const-name-cancel").onclick = () => { sfx.pop(); $("#const-name").classList.remove("show"); };
  $("#const-name-save").onclick = () => {
    const name = $("#const-name-input").value.trim() || pick(["Hviezdna mačka", "Veľký drak", "Malý jednorožec", "Vesmírna loď"]);
    // ulož len hviezdy, ktoré sú spojené
    const used = [...new Set(own.lines.flat())];
    const stars = used.map((i) => own.stars[i]);
    const lines = own.lines.map(([a, b]) => [used.indexOf(a), used.indexOf(b)]);
    const list = mine();
    const first = !list.length;
    list.push({ name, stars, lines, bg: own.stars.filter((_, i) => !used.includes(i)) });
    if (!store.set("myConst", list)) { toast("Obloha je plná 😮 Zmaž nejaké súhvezdie."); return; }
    $("#const-name").classList.remove("show");
    sfx.spin(); sfx.star();
    if (first) {
      const fresh = bankStars(3);
      toast(`Súhvezdie ${name} svieti na oblohe! +3 ⭐` + (fresh.length ? ` 🎁 ${fresh.map((x) => x.e).join(" ")}` : ""));
    } else toast(`Súhvezdie ${name} svieti na oblohe! ✨`);
    openSaved(list.length - 1);
  };

  // --- kreslenie
  function drawStar(x, y, r, color, glow = 1) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 4);
    g.addColorStop(0, color); g.addColorStop(0.25, color); g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.globalAlpha = glow;
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 4, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(x, y, r * 0.6, 0, 7); ctx.fill();
  }

  function line(a, b, glow) {
    ctx.strokeStyle = glow ? `rgba(255,226,122,${0.7 + Math.sin(t * 6) * 0.3})` : "rgba(160,200,255,.85)";
    ctx.lineWidth = glow ? 4 : 3;
    ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }

  function render(dt) {
    t += dt;
    if (wrongT > 0) wrongT -= dt;
    if (celebrate > 0) celebrate -= dt;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#05031a"); g.addColorStop(1, "#1a1046");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // Mliečna dráha
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(-0.5);
    const mw = ctx.createLinearGradient(0, -H * 0.25, 0, H * 0.25);
    mw.addColorStop(0, "rgba(150,140,255,0)"); mw.addColorStop(0.5, "rgba(170,160,255,.10)"); mw.addColorStop(1, "rgba(150,140,255,0)");
    ctx.fillStyle = mw; ctx.fillRect(-W, -H * 0.25, W * 2, H * 0.5);
    ctx.restore();
    bg.forEach((s) => { ctx.globalAlpha = 0.35 + Math.sin(t * 1.5 + s.p) * 0.25; ctx.fillStyle = "#fff"; ctx.fillRect(s.x, s.y, s.r * 2, s.r * 2); });
    ctx.globalAlpha = 1;
    if (!mode) return;

    if (mode.type === "con") {
      const c = mode.c, pos = c.s.map((_, i) => starPos(c, i));
      const finished = progress >= c.seq.length;
      for (let k = 1; k < progress; k++) line(pos[c.seq[k - 1]], pos[c.seq[k]], finished && celebrate > 0);
      pos.forEach((p) => drawStar(p.x, p.y, p.r, p.color));
      if (!finished) {
        const n = pos[c.seq[progress]];
        const pulse = 16 + Math.sin(t * 6) * 5;
        ctx.strokeStyle = wrongT > 0 ? "#ff7b9c" : "#ffe27a"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(n.x, n.y, pulse, 0, 7); ctx.stroke();
        if (progress === 0) {
          ctx.font = "bold 18px system-ui"; ctx.textAlign = "center"; ctx.fillStyle = "#ffe27a";
          ctx.fillText("začni tu 👇", n.x, n.y - 30);
        }
      } else {
        ctx.font = "bold 14px system-ui"; ctx.textAlign = "center"; ctx.fillStyle = "rgba(255,255,255,.8)";
        pos.forEach((p) => ctx.fillText(p.name, p.x, p.y + p.r + 18));
        ctx.font = "bold 30px 'Comic Sans MS', 'Comic Neue', system-ui"; ctx.fillStyle = "#ffe27a";
        ctx.fillText(c.name, W / 2, 40);
      }
    } else if (mode.type === "new") {
      const pts = own.stars.map(ownPos);
      own.lines.forEach(([a, b]) => line(pts[a], pts[b]));
      pts.forEach((p) => drawStar(p.x, p.y, p.r * 0.7, "#e8f0ff"));
      if (own.sel !== null) {
        const s = pts[own.sel];
        ctx.strokeStyle = "#ff9ee0"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(s.x, s.y, 14 + Math.sin(t * 6) * 4, 0, 7); ctx.stroke();
      }
    } else if (mode.type === "saved") {
      const m = mode.m;
      (m.bg || []).forEach((s) => { const p = ownPos(s); drawStar(p.x, p.y, p.r * 0.5, "#e8f0ff", 0.5); });
      const pts = m.stars.map(ownPos);
      m.lines.forEach(([a, b]) => line(pts[a], pts[b], true));
      pts.forEach((p) => drawStar(p.x, p.y, p.r * 0.8, "#ffe9b0"));
      ctx.font = "bold 30px 'Comic Sans MS', 'Comic Neue', system-ui"; ctx.textAlign = "center"; ctx.fillStyle = "#ff9ee0";
      ctx.fillText(m.name, W / 2, 40);
    }
  }

  function loop(ts) {
    const dt = Math.min(1 / 30, (ts - (lastT || ts)) / 1000) || 1 / 60;
    lastT = ts;
    // plátno mení veľkosť podľa dĺžky textu vedľa neho, nech hviezdy sedia s ťuknutím
    if (canvas.clientWidth !== W || canvas.clientHeight !== H) resize();
    render(dt);
    raf = requestAnimationFrame(loop);
  }
  window.addEventListener("resize", () => { if (raf) resize(); });

  return {
    enter() {
      resize();
      if (!mode) openConst(CONSTS.find((c) => !done().includes(c.id)) || CONSTS[0]);
      else renderChips();
      lastT = 0;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(loop);
    },
    stop() { cancelAnimationFrame(raf); raf = null; $("#const-name").classList.remove("show"); },
  };
})();

/* ---------------- Štart ---------------- */
showFact();
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
