# 🚀 Vesmírna dielňa (prototyp)

Nakresli mimozemšťana → oživ ho → lietaj s ním vesmírom.

Čisté HTML + CSS + JavaScript. Žiadne knižnice, build ani server, žiadne reklamy, účty ani sledovanie.
Všetko sa ukladá iba v prehliadači (localStorage).

## Spustenie vo VS Code

**Najjednoduchšie:** nainštaluj rozšírenie **Live Server** (Ritwick Dey),
otvor `index.html` a klikni dole na **Go Live**. Pri každom uložení súboru sa stránka sama obnoví.

**Bez rozšírenia** (v termináli VS Code, `Ctrl+ö` / `Ctrl+``):

```bash
python3 -m http.server 8000
```

a otvor http://localhost:8000

> `index.html` sa dá otvoriť aj dvojklikom, ale mikrofón a offline režim fungujú
> spoľahlivo len cez `localhost`.

## Skúšanie na tablete / mobile

1. Počítač a tablet musia byť na rovnakej Wi-Fi.
2. Spusti server s `python3 -m http.server 8000 --bind 0.0.0.0`.
3. Na tablete otvor `http://<IP-počítača>:8000` (IP zistíš príkazom `hostname -I`).
4. V prehliadači daj **Pridať na plochu**, potom sa appka otvára ako normálna aplikácia.

⚠️ Mikrofón (mimozemský hlas) prehliadač cez obyčajné `http://` na inom zariadení nepovolí,
potrebuje `https`. Na nasadenie stačí napr. GitHub Pages alebo Netlify (zadarmo, hneď s https).

## Čo je hotové

| Časť | Čo robí |
|---|---|
| 🎨 Kreslenie | najprv výber 👽 mimozemšťan / 🪐 planéta / 🚀 raketa, každý má vlastný papier (nedajú sa pomiešať); štetec, 🌈 dúhový štetec, ✨ trblietky, guma, 3 hrúbky, 12 farieb, späť |
| ✨ Oživenie | kresba sa vystrihne, „dýcha“, dostane googly oči, ktoré sledujú prst a žmurkajú |
| 👆 Reakcie na ťuknutie | kýchnutie, dúhové grgnutie, nafúknutie a vyfučanie, chichot, otočka |
| 🎤 Mimozemský hlas | drž tlačidlo, hovor a appka to prehrá vysokým alebo hlbokým hlasom |
| 🚀 Hra | letí jej vlastný mimozemšťan, zbiera ⭐, vyhýba sa 🪨, občas preletí 🐄 za +5 bodov; chytená raketa (jej nakreslená, inak 🚀) = 5 s TURBO: rýchlejšie, asteroidy rozbíja, hviezdy priťahuje, 2× body |
| 🍕 Nakŕm ma! | druhá hra: zhora padá jedlo, mimozemšťan ho chytá do pusy a guľatie; 🥦 = dúhové grgnutie, 🌶️ = páli, 🧁 = srdiečka, ⭐ = 3 body; 🧦👟🔩 sa nejedia (stoja srdiečko). Hviezdy sa rátajú do nálepiek |
| 🪐 Skáč! | tretia hra: planéty sa točia, ťuknutie = skok tam, kam ukazujú bodky; planéta v dosahu mimozemšťana pritiahne; čím vyššie, tým viac bodov a každou planétou sa hra zrýchľuje (až 2,3×, `tempo`); jej nakreslené planéty sú v hre tiež |
| 🔭 Výlet do vesmíru | Slnko, 8 planét a Mesiac: mimozemšťan skáče podľa tamojšej gravitácie (na Mesiaci 2,4 m, na Jupiteri 16 cm), váha a vek podľa zadaného veku a váhy, teplota (potí sa / mrzne), deň, rok, mesiace, ako ďaleko letí svetlo zo Slnka; veľkosť Slnka na oblohe podľa vzdialenosti; vesmírny pas s 9 pečiatkami (+3 ⭐ za každú, +10 za všetky) |
| ✨ Súhvezdia | spoj bodky: Veľký voz, Malý voz s Polárkou, Kasiopeja, Orión, Labuť (blikajúca hviezda ukáže ďalšiu); potom kedy a ako ho nájsť na skutočnej oblohe a mená hviezd; +2 ⭐ za každé, +5 za všetky; vlastné súhvezdie z náhodných hviezd s menom (+3 ⭐ za prvé) |
| ❓ Kvíz dňa | na domovskej obrazovke jedna otázka denne zo 46; správne na prvý pokus +3 ⭐, na ďalší +1 ⭐ |
| 🪐 Moja galaxia | uložené výtvory s menami, dajú sa znova otvoriť |
| 🪐 Vlastné planéty a rakety | tlačidlo „Do vesmíru“ pri kreslení: planéty sa potom pomaly otáčajú v pozadí hry, rakety prilietajú ako turbo v hre „Poďme lietať!“; dajú sa pozrieť a zmazať v galaxii |
| 🎁 Nálepky | 14 nálepiek (mašľa, okuliare, korunka…) sa odomykajú za hviezdy z hry; ťahať prstom, ťuknutím zmeniť veľkosť, vytiahnuť ďaleko = odlepiť; lepia sa aj v hre a v galaxii |
| 🛰️ Správa dňa | každý deň iná zaujímavosť o vesmíre (112 v `FACTS`, opakujú sa asi po 4 mesiacoch) a v `DATED_FACTS` výročia na konkrétne dni (Gagarin, Mesiac, Ivan Bella…) |

## Štruktúra kódu (`app.js`)

- `sfx`: všetky zvuky sa generujú cez Web Audio (žiadne súbory)
- `draw`: kresliace plátno a vystrihnutie kresby (`cropDrawing`)
- `alive`: animácia, oči, reakcie (`REACTIONS`), častice, bubliny
- `game`: hra (spawn predmetov, kolízie, skóre)
- `feed`: hra Nakŕm ma (`FOODS` = dobré jedlá a ich efekty, `YUCK` = čo sa nejie)
- `STICKERS` + `stickers`: zoznam nálepiek (emoji, cena v ⭐, miesto) a zásuvka s nálepkami
- `hop`: hra Skáč! (`SPEED` = sila skoku, `PULL` = dosah gravitácie planét)
- `DEST` + `trip`: výlet po slnečnej sústave (údaje o planétach sú v `DEST`)
- `CONSTS` + `sky`: súhvezdia (`s` = hviezdy v štvorci 0..1, `seq` = poradie ťukania)
- `QUIZ` + `quiz`: kvíz dňa (správna odpoveď je vždy prvá v `a`)
- `renderGalaxy`: zbierka výtvorov

## Nápady na ďalšie verzie

- Nové reakcie: stačí pridať názov do `REACTIONS` a `case` v `react()` a v `frame()`
- Nech si ona sama vymyslí, čo má mimozemšťan robiť, a vy to spolu doprogramujete 💜
