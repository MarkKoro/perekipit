// Проверка баланса: бот играет тысячи партий. node sim.js [партий] [уровень]
const P = require('./engine.js'); const N = +process.argv[2] || 400, LV = +process.argv[3] || 0, ONLY = process.argv[4];
function play(hero, seed, lv, greed) {
  const G = P.newRun(hero, seed, lv); let sec = 0; const T = { act: 1 };
  const val = c => { const I = P.ING[c.id]; const h = I.h[c.u]; const base = { coal: 5, honey: 3, amanita: 4.6, ginger: 4, ice: 4, shell: 4, garlic: 4, nettle: 3.6, coin: 1, feather: 3.6, crystal: 5, wing: 4, bone: 5.5, spark: 5.5, moss: 4.5, pearl: 4.6, salt: 4, yeast: 4, blood: 6, sugar: 4, petal: 6, dragon: 8, moon: 4, mandrake: 6, spring: 7, star: 7 }[c.id] || 2; const g = G.bag.filter(x => P.ING[x.id].c === I.c).length; return base + c.u * 1.2 + g * 0.15 - (h > 2 && G.bag.reduce((s, x) => s + P.ING[x.id].h[x.u], 0) / G.bag.length > 1.35 ? 2 : 0); };
  const upg = n => { for (let i = 0; i < n; i++) { const a = G.bag.filter(x => !x.u && x.id !== 'ash').sort((a, b) => P.ING[b.id].r - P.ING[a.id].r); if (a[0]) a[0].u = 1; } };
  const drop = () => { const i = ['ash', 'pepper', 'dew', 'toad'].map(k => G.bag.findIndex(x => x.id === k && !x.u)).find(i => i >= 0); if (i !== undefined && G.bag.length > 9) G.bag.splice(i, 1); };
  for (;;) {
    let o = P.options(G), c = o[0];
    if (o[0] !== 'boss') { const w = t => ({ fight: 3, elite: G.hp > G.max * 0.7 ? 4 : 0, rest: G.hp < G.max * 0.6 ? 5 : 1.5, shop: G.coins > 80 ? 4 : 1, event: 2.5, chest: 5 })[t]; c = o.slice().sort((a, b) => w(G.map[G.row + 1][b].t) - w(G.map[G.row + 1][a].t))[0]; }
    const t = P.enter(G, c); sec += 5;
    if (t === 'rest') { if (G.hp < G.max * 0.65) G.hp = Math.min(G.max, G.hp + P.restHeal(G)); else upg(P.has(G, 'anvil') ? 2 : 1); sec += 10; continue; }
    if (t === 'chest') { const r = P.relicChoices(G, 1)[0]; if (r) P.addRelic(G, r); sec += 7; continue; }
    if (t === 'event') { const e = P.event(G); const ok = e.o.filter(q => !q.c || q.c(G)); ok[Math.floor(G.R() * ok.length)].f(G); sec += 15; continue; }
    if (t === 'shop') { const s = P.shop(G); if (G.coins >= G.removeCost) { G.coins -= G.removeCost; G.removeCost += 20; drop(); } s.relics.forEach(r => { if (G.coins >= r.cost) { G.coins -= r.cost; P.addRelic(G, r.id); } }); s.cards.sort((a, b) => val(b) - val(a)).forEach(k => { if (G.coins >= k.cost && val(k) > 5) { G.coins -= k.cost; G.bag.push({ id: k.id, u: 0 }); } }); sec += 25; continue; }
    P.startFight(G, t); sec += 4; let guard = 0;
    while (!G.b.end) {
      const b = G.b; const m = P.move(G), inc = m.a ? P.hit(G, m) * (m.x || 1) : 0; let g = greed + (inc > b.brew.block + 6 ? 0.06 : -0.02);
      while (b.state === 'brew' && b.bag.length) { const w = b.brew; if (w.dmg >= b.hp + b.block) break; if (P.perfect(G) && b.pot.length) break; if (b.pot.length && P.risk(G) > g + (w.lim - w.heat >= 1 && b.spoon ? 0.02 : 0)) break; P.draw(G); sec += 1.7; if (b.state === 'boiled') break; }
      P.serve(G); sec += 5.5; if (++guard > 60) { G.b.end = 'lose'; G.over = -1; T.stall = 1; }
    }
    if (G.over) break;
    const r = G.b.reward; if (r.relics[0]) P.addRelic(G, r.relics[0]); const best = r.cards.sort((a, b) => val(b) - val(a))[0]; if (val(best) > 3.7 || G.bag.length < 14) G.bag.push(best); sec += 11;
    if (t === 'boss') P.nextAct(G);
  }
  return { win: G.over === 1, act: G.act, row: G.row, sec, st: G.stat, stall: T.stall, killer: G.over < 0 ? G.b.id : '' };
}
for (const h of Object.keys(P.HERO).filter(h => !ONLY || h === ONLY)) for (const g of [0.12, 0.22, 0.34]) {
  const a = []; for (let i = 0; i < N; i++) a.push(play(h, 1000 + i * 77, LV, g));
  const w = a.filter(x => x.win), avg = (q, f) => q.length ? (q.reduce((s, x) => s + f(x), 0) / q.length) : 0, kill = {}; a.forEach(x => { if (x.killer) kill[x.killer] = (kill[x.killer] || 0) + 1; });
  console.log(h.padEnd(6), 'риск', g, '| побед', (100 * w.length / N).toFixed(1) + '%', '| акт2+', (100 * a.filter(x => x.act > 1).length / N).toFixed(0) + '%', 'акт3', (100 * a.filter(x => x.act > 2).length / N).toFixed(0) + '%', '| мин/победа', (avg(w, x => x.sec) / 60).toFixed(0), 'мин/партия', (avg(a, x => x.sec) / 60).toFixed(0), '| боёв', avg(w, x => x.st.fights).toFixed(1), 'ход/бой', avg(a, x => x.st.turns / x.st.fights).toFixed(1), 'бросков/ход', avg(a, x => x.st.draws / x.st.turns).toFixed(1), 'перекип', avg(a, x => 100 * x.st.boils / x.st.turns).toFixed(0) + '%', 'идеал', avg(a, x => 100 * x.st.perfect / x.st.turns).toFixed(0) + '%', '| зависло', a.filter(x => x.stall).length, '|', Object.entries(kill).sort((a, b) => b[1] - a[1]).slice(0, 4).map(x => x.join(':')).join(' '));
}
