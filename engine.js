// «Перекипит!»: правила игры без интерфейса. Работает и в браузере, и в node (для проверки баланса).
(function (root) {
'use strict';
function rng(seed) { let a = seed >>> 0; const f = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; f.get = () => a; f.set = v => { a = v; }; return f; }
const clone = o => JSON.parse(JSON.stringify(o));

// ---------- Ингредиенты ----------
// c: цвет (r огонь, g травы, b вода, p магия, y прочее), h: жар [обычный, улучшенный], r: редкость (0 стартовый, 1..3, 9 мусор)
const v = (a, b) => u => (u ? b : a);
const ING = {
  pepper:  { n: 'Перец', i: '🌶️', c: 'r', h: [2, 2], r: 0, t: u => `Урон ${u ? 8 : 5}`, f: (G, k, u) => dmg(G, v(5, 8)(u), k) },
  dew:     { n: 'Роса', i: '💧', c: 'b', h: [1, 0], r: 0, t: u => `Щит ${u ? 6 : 5}`, f: (G, k, u) => blk(G, v(5, 6)(u), k) },
  mint:    { n: 'Мята', i: '🌿', c: 'g', h: [-1, -2], r: 0, t: () => 'Остужает котёл. Щит 1', f: (G, k) => blk(G, 1, k) },
  toad:    { n: 'Жаба', i: '🐸', c: 'g', h: [1, 1], r: 0, t: u => `Яд ${u ? 3 : 2}`, f: (G, k, u) => poi(G, v(2, 3)(u), k) },
  coal:    { n: 'Уголёк', i: '🔥', c: 'r', h: [3, 3], r: 1, t: u => `Урон ${u ? 14 : 10}`, f: (G, k, u) => dmg(G, v(10, 14)(u), k) },
  honey:   { n: 'Мёд', i: '🍯', c: 'y', h: [2, 1], r: 1, t: u => `Лечение ${u ? 3 : 2}`, f: (G, k, u) => heal(G, v(2, 3)(u), k) },
  amanita: { n: 'Мухомор', i: '🍄', c: 'g', h: [2, 2], r: 1, t: u => `Яд ${u ? 5 : 4}`, f: (G, k, u) => poi(G, v(4, 5)(u), k) },
  ginger:  { n: 'Имбирь', i: '🫚', c: 'r', h: [1, 1], r: 1, t: u => `Урон ${u ? 4 : 2} и ещё 2 за каждый красный в котле`, f: (G, k, u) => dmg(G, v(2, 4)(u) + 2 * cnt(G, 'r'), k) },
  ice:     { n: 'Льдинка', i: '🧊', c: 'b', h: [-2, -3], r: 1, t: () => 'Сильно остужает котёл', f: () => {} },
  shell:   { n: 'Ракушка', i: '🐚', c: 'b', h: [2, 2], r: 1, t: u => `Щит ${u ? 12 : 9}`, f: (G, k, u) => blk(G, v(9, 12)(u), k) },
  garlic:  { n: 'Чеснок', i: '🧄', c: 'y', h: [2, 2], r: 1, t: u => `Урон ${u ? 6 : 4}, щит ${u ? 6 : 4}`, f: (G, k, u) => { dmg(G, v(4, 6)(u), k); blk(G, v(4, 6)(u), k); } },
  nettle:  { n: 'Крапива', i: '🍃', c: 'g', h: [1, 1], r: 1, t: u => `Урон ${u ? 4 : 2}, яд ${u ? 2 : 1}`, f: (G, k, u) => { dmg(G, v(2, 4)(u), k); poi(G, v(1, 2)(u), k); } },
  coin:    { n: 'Медяк', i: '🪙', c: 'y', h: [1, 0], r: 1, t: u => `Монеты ${u ? 4 : 3}`, f: (G, k, u) => { G.b.brew.coins += v(3, 4)(u) * k; } },
  feather: { n: 'Перо', i: '🪶', c: 'p', h: [0, 0], r: 1, t: u => `Урон ${u ? 5 : 3}`, f: (G, k, u) => dmg(G, v(3, 5)(u), k) },
  crystal: { n: 'Кристалл', i: '🔮', c: 'p', h: [1, 0], r: 2, t: () => 'Следующий ингредиент сработает дважды', f: G => { G.b.brew.dbl = 1; } },
  wing:    { n: 'Крыло мыши', i: '🦇', c: 'p', h: [1, 1], r: 2, t: u => `Следующий ингредиент не греет котёл${u ? '. Урон 4' : ''}`, f: (G, k, u) => { G.b.brew.cold = 1; if (u) dmg(G, 4, k); } },
  bone:    { n: 'Кость', i: '🦴', c: 'y', h: [2, 2], r: 2, t: u => `Урон ${u ? 3 : 2} за каждый ингредиент в котле`, f: (G, k, u) => dmg(G, v(2, 3)(u) * (G.b.pot.length + 1), k) },
  spark:   { n: 'Искра', i: '✨', c: 'r', h: [2, 2], r: 2, t: u => `Урон ${u ? 6 : 4}. Если жар уже 7 и выше, урон втрое`, f: (G, k, u) => dmg(G, v(4, 6)(u) * (G.b.brew.heat >= 7 ? 3 : 1), k) },
  moss:    { n: 'Мох', i: '🌱', c: 'g', h: [1, 1], r: 2, t: u => `Щит ${u ? 5 : 3} и ещё 2 за каждый зелёный в котле`, f: (G, k, u) => blk(G, v(3, 5)(u) + 2 * cnt(G, 'g'), k) },
  pearl:   { n: 'Жемчуг', i: '⚪', c: 'b', h: [1, 1], r: 2, t: u => `Щит, равный жару котла${u ? ' +4' : ''}`, f: (G, k, u) => blk(G, G.b.brew.heat + v(0, 4)(u), k) },
  salt:    { n: 'Соль', i: '🧂', c: 'y', h: [0, 0], r: 2, t: u => `Убирает жар предыдущего ингредиента${u ? '. Щит 4' : ''}`, f: (G, k, u) => { const p = G.b.pot[G.b.pot.length - 1]; if (p && p.h > 0) { G.b.brew.heat = Math.max(0, G.b.brew.heat - p.h); p.h = 0; } if (u) blk(G, 4, k); } },
  yeast:   { n: 'Дрожжи', i: '🫧', c: 'y', h: [1, 1], r: 2, t: u => `Котёл вмещает на ${u ? 3 : 2} жара больше в этот ход`, f: (G, k, u) => { G.b.brew.lim += v(2, 3)(u) * k; } },
  blood:   { n: 'Кровь', i: '🩸', c: 'r', h: [1, 1], r: 2, t: u => `Урон ${u ? 15 : 11}. Ты теряешь 2 здоровья`, f: (G, k, u) => { dmg(G, v(11, 15)(u), k); G.b.brew.self += 2 * k; } },
  sugar:   { n: 'Сахар', i: '🍬', c: 'y', h: [2, 1], r: 2, t: u => `До конца хода каждый урон больше на ${u ? 3 : 2}`, f: (G, k, u) => { G.b.brew.str += v(2, 3)(u) * k; } },
  petal:   { n: 'Радужный лепесток', i: '🌸', c: 'p', h: [1, 1], r: 2, t: u => `Урон ${u ? 4 : 3} и щит ${u ? 3 : 2} за каждый цвет в котле`, f: (G, k, u) => { const q = new Set(G.b.pot.map(x => ING[x.id].c)); q.add('p'); dmg(G, v(3, 4)(u) * q.size, k); blk(G, v(2, 3)(u) * q.size, k); } },
  dragon:  { n: 'Слеза дракона', i: '🐉', c: 'r', h: [4, 4], r: 3, t: u => `Урон ${u ? 30 : 22}`, f: (G, k, u) => dmg(G, v(22, 30)(u), k) },
  moon:    { n: 'Лунный цветок', i: '🌙', c: 'p', h: [3, 2], r: 3, t: () => 'Удваивает яд в вареве и на враге', f: G => { G.b.brew.poison *= 2; G.b.brew.moon = 1; } },
  mandrake:{ n: 'Мандрагора', i: '🥕', c: 'p', h: [2, 1], r: 3, t: () => 'Повторяет предыдущий ингредиент', f: (G, k) => { const p = G.b.pot[G.b.pot.length - 1]; if (p && p.id !== 'mandrake') ING[p.id].f(G, k, p.u); } },
  spring:  { n: 'Живая вода', i: '⛲', c: 'b', h: [-3, -4], r: 3, t: u => `Остужает котёл. Лечение ${u ? 3 : 2}`, f: (G, k, u) => heal(G, v(2, 3)(u), k) },
  star:    { n: 'Звёздная пыль', i: '🌟', c: 'p', h: [2, 1], r: 3, t: () => 'Весь урон и щит в котле больше в полтора раза', f: G => { const w = G.b.brew; w.dmg = Math.ceil(w.dmg * 1.5); w.block = Math.ceil(w.block * 1.5); } },
  ash:     { n: 'Зола', i: '🌫️', c: 'x', h: [2, 2], r: 9, t: () => 'Только греет котёл. Исчезнет после боя', f: () => {} },
};
const COLORS = { r: 'огонь', g: 'травы', b: 'вода', p: 'магия', y: 'кладовая', x: 'мусор' };
function has(G, id) { return G.relics.includes(id); }
function cnt(G, c) { return G.b.pot.filter(x => ING[x.id].c === c).length; }
function dmg(G, n, k) { G.b.brew.dmg += (n + G.b.brew.str) * k; }
function blk(G, n, k) { G.b.brew.block += n * k; }
function poi(G, n, k) { G.b.brew.poison += (n + (has(G, 'snake') ? 1 : 0)) * k; }
function heal(G, n, k) { G.b.brew.heal += n * k; }

// ---------- Находки ----------
const REL = {
  thermo: { n: 'Термометр', i: '🌡️', t: 'Котёл вмещает на 1 жар больше' },
  spoon2: { n: 'Серебряная ложка', i: '🥄', t: 'Ещё одна ложка на каждый бой' },
  lid:    { n: 'Тяжёлая крышка', i: '🥘', t: 'При перекипании половина варева остаётся' },
  mortar: { n: 'Ступка', i: '🥣', t: 'Первый красный ингредиент хода даёт ещё 5 урона' },
  broom:  { n: 'Метла', i: '🧹', t: 'В первый ход боя котёл вмещает на 3 жара больше' },
  cat:    { n: 'Чёрный кот', i: '🐈‍⬛', t: 'Идеальная варка удваивает варево' },
  candle: { n: 'Свеча', i: '🕯️', t: 'Идеальная варка лечит 3' },
  purse:  { n: 'Толстый кошель', i: '👛', t: 'За бои больше монет на треть' },
  apron:  { n: 'Фартук', i: '🦺', t: 'Каждый ход начинается с 3 щита в котле' },
  ladle:  { n: 'Половник', i: '🍲', t: 'Первое варево боя наносит ещё 10 урона' },
  snake:  { n: 'Змейка', i: '🐍', t: 'Каждый яд сильнее на 1' },
  bellows:{ n: 'Меха', i: '🪗', t: 'Красные ингредиенты греют на 1 меньше (но не меньше 1)' },
  kettle: { n: 'Чайник', i: '🫖', t: 'После боя лечит 4' },
  sack:   { n: 'Влажный мешок', i: '🎒', t: 'Первый ингредиент хода не греет котёл' },
  lens:   { n: 'Лупа', i: '🔍', t: 'Видно, какой ингредиент следующий' },
  fern:   { n: 'Папоротник', i: '🪴', t: 'Зелёные ингредиенты дают ещё 2 щита' },
  beads:  { n: 'Морские бусы', i: '📿', t: 'Синие ингредиенты дают ещё 2 щита' },
  ring:   { n: 'Кольцо', i: '💍', t: 'Магические ингредиенты дают ещё 4 урона' },
  skull:  { n: 'Череп', i: '💀', t: 'Враги начинают бой с 4 яда' },
  shoe:   { n: 'Подкова', i: '🧲', t: 'Раз за бой котёл не перекипает, а замирает у края' },
  book:   { n: 'Поваренная книга', i: '📖', t: 'После боя на выбор на один ингредиент больше' },
  heart:  { n: 'Пряничное сердце', i: '💗', t: 'Здоровья больше на 14' },
  anvil:  { n: 'Наковальня', i: '⚒️', t: 'У костра улучшаются сразу два ингредиента' },
  sieve:  { n: 'Сито', i: '🕸️', t: 'Зола греет на 1 меньше' },
};

// ---------- Повара ----------
const HERO = {
  marfa: { n: 'Марфа', role: 'деревенская ведьма', i: '🧙‍♀️', hp: 70, lim: 10, relic: 'spoon2', bag: ['pepper', 'pepper', 'pepper', 'pepper', 'dew', 'dew', 'dew', 'mint', 'mint', 'garlic'], t: 'Ровный набор и две ложки. С неё проще начать.' },
  tit:   { n: 'Тит', role: 'болотный алхимик', i: '🧑‍🔬', hp: 64, lim: 10, relic: 'snake', bag: ['toad', 'toad', 'toad', 'pepper', 'pepper', 'dew', 'dew', 'dew', 'mint', 'mint', 'nettle'], t: 'Травит врага и тянет время за щитом.', lock: 'Дойди до второго акта' },
  ignat: { n: 'Игнат', role: 'повар-кузнец', i: '🧑‍🍳', hp: 72, lim: 11, relic: 'mortar', bag: ['pepper', 'pepper', 'pepper', 'pepper', 'coal', 'coal', 'dew', 'dew', 'dew', 'mint'], t: 'Котёл больше, но почти всё в мешке горячее.', lock: 'Победи босса второго акта' },
};

// ---------- Враги ----------
// ход: a урон, x раз, d щит, s сила, ash зола в мешок, hot жар на старте хода, lid котёл меньше, heal, steal
const M = (n, o) => Object.assign({ n }, o);
const EN = {
  // акт 1: Гнилой лес
  crow:   { n: 'Ворона-воровка', act: 1, k: 'n', hp: 26, look: ['bird', '#4b4560'], m: [M('Клюёт', { a: 6 }), M('Тащит монеты', { a: 4, steal: 5 }), M('Клюёт дважды', { a: 4, x: 2 })] },
  stump:  { n: 'Злой пень', act: 1, k: 'n', hp: 34, look: ['stump', '#7a5637'], m: [M('Кора', { d: 6 }), M('Бьёт корнем', { a: 9 }), M('Бьёт корнем', { a: 7 })] },
  imp:    { n: 'Печной бес', act: 1, k: 'n', hp: 28, look: ['imp', '#b5472f'], m: [M('Сыплет золу', { a: 3, ash: 1 }), M('Обжигает', { a: 7 }), M('Раздувает огонь', { a: 4, hot: 2 })] },
  slug:   { n: 'Слизень', act: 1, k: 'n', hp: 38, look: ['blob', '#7f9a4a'], m: [M('Ползёт', { a: 5, d: 3 }), M('Плюёт', { a: 8 })] },
  wolf:   { n: 'Голодный волк', act: 1, k: 'n', hp: 32, look: ['beast', '#6d7484'], m: [M('Воет', { s: 2 }), M('Кусает', { a: 7 }), M('Рвёт', { a: 4, x: 2 })] },
  bear:   { n: 'Медведь-шатун', act: 1, k: 'e', hp: 62, look: ['beast', '#6b4a33'], m: [M('Рычит', { s: 2, d: 6 }), M('Лапой', { a: 11 }), M('Лапой', { a: 11 }), M('Давит', { a: 6, x: 2 })] },
  kiki:   { n: 'Кикимора', act: 1, k: 'e', hp: 56, look: ['imp', '#5f8a5a'], m: [M('Тушит угли', { a: 6, lid: 2 }), M('Царапает', { a: 5, x: 2 }), M('Мусорит', { ash: 2, d: 8 })] },
  oak:    { n: 'Дуб-людоед', act: 1, k: 'b', hp: 105, look: ['stump', '#4f6b3a'], m: [M('Роняет ветки', { a: 9 }), M('Сыплет труху', { a: 5, ash: 2 }), M('Пьёт корнями', { heal: 8, d: 8 }), M('Обрушивается', { a: 17 })] },
  // акт 2: Соляные шахты
  mole:   { n: 'Крот-бригадир', act: 2, k: 'n', hp: 54, look: ['beast', '#5b4b57'], m: [M('Роет', { d: 9 }), M('Киркой', { a: 13 }), M('Киркой', { a: 11, ash: 1 })] },
  salt:   { n: 'Соляной голем', act: 2, k: 'n', hp: 66, look: ['stump', '#b9b4c4'], m: [M('Твердеет', { d: 12, s: 1 }), M('Рушит', { a: 14 }), M('Рушит', { a: 12 })] },
  bats:   { n: 'Стая мышей', act: 2, k: 'n', hp: 48, look: ['bird', '#6a4a78'], m: [M('Кусают', { a: 4, x: 3 }), M('Пьют кровь', { a: 7, heal: 6 }), M('Кусают', { a: 5, x: 3 })] },
  lamp:   { n: 'Блуждающая лампа', act: 2, k: 'n', hp: 50, look: ['blob', '#d59a3a'], m: [M('Жарит', { a: 8, hot: 3 }), M('Вспышка', { a: 13 }), M('Мерцает', { d: 8, hot: 2 })] },
  thief:  { n: 'Шахтный вор', act: 2, k: 'n', hp: 52, look: ['imp', '#4d6d8a'], m: [M('Обчищает', { a: 9, steal: 10 }), M('Ножом', { a: 7, x: 2 }), M('Прячется', { d: 11 })] },
  worm:   { n: 'Каменный червь', act: 2, k: 'e', hp: 104, look: ['blob', '#8d6f62'], m: [M('Сжимает', { a: 10, lid: 2 }), M('Глотает', { a: 19 }), M('Чешуя', { d: 14, s: 2 })] },
  forge:  { n: 'Ожившая печь', act: 2, k: 'e', hp: 98, look: ['stump', '#a14a35'], m: [M('Поддаёт жару', { a: 8, hot: 4 }), M('Плюёт углями', { a: 6, x: 3 }), M('Копоть', { a: 9, ash: 2 })] },
  queen:  { n: 'Соляная королева', act: 2, k: 'b', hp: 165, look: ['queen', '#c9a9c8'], m: [M('Приказ', { d: 14, s: 2 }), M('Осколки', { a: 6, x: 3 }), M('Сушит', { a: 13, lid: 3 }), M('Казнит', { a: 25 })] },
  // акт 3: Небесная кухня
  cloud:  { n: 'Грозовая туча', act: 3, k: 'n', hp: 84, look: ['blob', '#6a7fa8'], m: [M('Молния', { a: 20 }), M('Ливень', { a: 6, x: 3 }), M('Копит заряд', { d: 12, s: 3 })] },
  knight: { n: 'Вилка-рыцарь', act: 3, k: 'n', hp: 92, look: ['stump', '#9aa3b5'], m: [M('Колет', { a: 9, x: 2 }), M('Щит-тарелка', { d: 18 }), M('Выпад', { a: 22 })] },
  egg:    { n: 'Яйцо грифона', act: 3, k: 'n', hp: 88, look: ['blob', '#d8c79a'], m: [M('Трещит', { d: 10, s: 3 }), M('Клюв', { a: 15 }), M('Клюв', { a: 17 })] },
  cook:   { n: 'Поварёнок-призрак', act: 3, k: 'n', hp: 80, look: ['imp', '#8fa9a4'], m: [M('Пересолил', { a: 11, ash: 2 }), M('Скалкой', { a: 18 }), M('Прикрутил огонь', { a: 10, lid: 2 })] },
  roc:    { n: 'Птица Рух', act: 3, k: 'n', hp: 90, look: ['bird', '#a86f3c'], m: [M('Когти', { a: 8, x: 3 }), M('Ветер', { a: 12, hot: 3 }), M('Пикирует', { a: 24 })] },
  hydra:  { n: 'Гидра-тройка', act: 3, k: 'e', hp: 160, look: ['queen', '#4f8a74'], m: [M('Три пасти', { a: 9, x: 3 }), M('Отращивает', { heal: 16, s: 2 }), M('Три пасти', { a: 10, x: 3 })] },
  judge:  { n: 'Ресторанный критик', act: 3, k: 'e', hp: 150, look: ['imp', '#7a3f5d'], m: [M('Разнос', { a: 18, lid: 3 }), M('Записывает', { d: 16, s: 3 }), M('Одна звезда', { a: 27 })] },
  chef:   { n: 'Шеф Перекип', act: 3, k: 'b', hp: 290, look: ['queen', '#c4552f'], m: [M('Мешает', { a: 16, ash: 2 }), M('Огонь на полную', { a: 8, x: 3, hot: 4 }), M('Пробует', { heal: 18, d: 16 }), M('Крышкой', { a: 18, lid: 3 }), M('Подаёт', { a: 34, s: 2 })] },
};
const TUNE = { hp: [0, 1.6, 1.75, 2.0], a: [0, 1.1, 1, 1] };
if (typeof process !== 'undefined' && process.env && process.env.TUNE) Object.assign(TUNE, JSON.parse(process.env.TUNE));
const ACTS = { 1: 'Гнилой лес', 2: 'Соляные шахты', 3: 'Небесная кухня' };
const HEATLV = ['Обычная кухня', 'Враги здоровее на 10%', 'И бьют сильнее на 10%', 'В мешке с начала лежит зола', 'Костёр лечит хуже', 'Перекипание жжётся вдвое'];

// ---------- Партия ----------
function newRun(hero, seed, lv) {
  const H = HERO[hero], R = rng(seed);
  const G = { hero, seed, lv: lv || 0, hp: H.hp, max: H.hp, lim: H.lim, coins: 40, act: 1, row: -1, col: 0, relics: [H.relic], bag: H.bag.map(id => ({ id, u: 0 })), map: null, b: null, seen: [], over: 0, stat: { fights: 0, turns: 0, draws: 0, boils: 0, perfect: 0, best: 0 }, removeCost: 40 };
  G.R = R; if (G.lv >= 3) G.bag.push({ id: 'ash', u: 0, own: 1 });
  G.map = makeMap(G); return G;
}
const pick = (G, a) => a[Math.floor(G.R() * a.length)];
function shuffle(G, a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(G.R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const ROWS = 10;
function makeMap(G) {
  const rows = [];
  for (let r = 0; r < ROWS; r++) {
    const n = r === 0 ? 2 : r === ROWS - 1 ? 2 : (G.R() < 0.5 ? 3 : 2), row = [];
    for (let c = 0; c < n; c++) {
      let t;
      if (r === 0) t = 'fight'; else if (r === 4) t = 'chest'; else if (r === ROWS - 1) t = 'rest';
      else { const x = G.R(); t = x < 0.47 ? 'fight' : x < 0.66 ? 'event' : x < 0.79 ? (r >= 3 ? 'elite' : 'fight') : x < 0.9 ? 'shop' : (r >= 3 ? 'rest' : 'event'); }
      row.push({ t, to: [] });
    }
    if (r > 0 && r !== 4 && r < ROWS - 1 && !row.some(q => q.t === 'fight')) row[0].t = 'fight';
    rows.push(row);
  }
  for (let r = 0; r < ROWS - 1; r++) {
    const a = rows[r], b = rows[r + 1];
    a.forEach((q, c) => { const p = Math.round(c * (b.length - 1) / Math.max(1, a.length - 1)); q.to.push(p); const e = p + (G.R() < 0.5 ? 1 : -1); if (e >= 0 && e < b.length && G.R() < 0.75) q.to.push(e); });
    b.forEach((_, c) => { if (!a.some(q => q.to.includes(c))) a[Math.min(a.length - 1, c)].to.push(c); });
  }
  return rows;
}
function options(G) { if (G.row < 0) return G.map[0].map((_, c) => c); if (G.row >= ROWS - 1) return ['boss']; return [...new Set(G.map[G.row][G.col].to)].sort(); }
function enter(G, c) { if (c === 'boss') { G.row = ROWS; return 'boss'; } G.row++; G.col = c; return G.map[G.row][c].t; }

// ---------- Бой ----------
function startFight(G, kind) {
  const k = { fight: 'n', elite: 'e', boss: 'b' }[kind];
  let pool = Object.keys(EN).filter(id => EN[id].act === G.act && EN[id].k === k);
  const fresh = pool.filter(id => !G.seen.includes(id)); if (fresh.length) pool = fresh;
  const id = pick(G, pool); G.seen.push(id);
  const E = EN[id], early = k === 'n' && G.row <= 1 ? 0.8 : 1;
  const hp = Math.round(E.hp * TUNE.hp[G.act] * early * (G.lv >= 1 ? 1.1 : 1));
  G.b = { id, kind, hp, max: hp, block: 0, str: 0, poison: has(G, 'skull') ? 4 : 0, mi: Math.floor(G.R() * (k === 'n' ? E.m.length : 1)), turn: 0, bag: null, extra: [], pot: [], brew: null, spoon: 1 + (has(G, 'spoon2') ? 1 : 0), shoe: has(G, 'shoe') ? 1 : 0, hot: 0, lid: 0, end: '', log: [] };
  G.stat.fights++; startTurn(G); return G.b;
}
function move(G) { const E = EN[G.b.id]; return E.m[G.b.mi % E.m.length]; }
function hit(G, m) { return Math.round((m.a + G.b.str) * TUNE.a[G.act] * (G.lv >= 2 ? 1.1 : 1)); }
function startTurn(G) {
  const b = G.b; b.turn++; G.stat.turns++;
  b.bag = shuffle(G, clone(G.bag).concat(clone(b.extra)));
  b.pot = []; b.undo = []; b.brew = { dmg: 0, block: has(G, 'apron') ? 3 : 0, poison: 0, heal: 0, coins: 0, self: 0, str: 0, dbl: 0, cold: 0, moon: 0, heat: b.hot, lim: Math.max(5, G.lim + (has(G, 'thermo') ? 1 : 0) + (has(G, 'broom') && b.turn === 1 ? 3 : 0) - b.lid) };
  if (has(G, 'ladle') && b.turn === 1) b.brew.dmg += 10;
  b.hot = 0; b.lid = 0; b.state = 'brew';
}
function heatOf(G, it) {
  const I = ING[it.id], b = G.b; let h = I.h[it.u ? 1 : 0];
  if (it.id === 'ash' && has(G, 'sieve')) h -= 1;
  if (I.c === 'r' && has(G, 'bellows') && h > 1) h -= 1;
  if (h > 0 && (b.brew.cold || (has(G, 'sack') && b.pot.length === 0))) h = 0;
  return h;
}
function boilsWith(G, it) { return G.b.brew.heat + heatOf(G, it) - (it.id === 'salt' ? saltGain(G) : 0) > G.b.brew.lim + (it.id === 'yeast' ? (it.u ? 3 : 2) * (G.b.brew.dbl ? 2 : 1) : 0); }
function saltGain(G) { const p = G.b.pot[G.b.pot.length - 1]; return p && p.h > 0 ? p.h : 0; }
function risk(G) { const b = G.b; if (!b.bag.length) return 0; return b.bag.filter(it => boilsWith(G, it)).length / b.bag.length; }
function draw(G) {
  const b = G.b; if (b.state !== 'brew' || !b.bag.length) return null;
  const it = b.bag.pop(), I = ING[it.id], w = b.brew, undo = { w: Object.assign({}, w), pot: b.pot.map(x => Object.assign({}, x)) };
  const h = heatOf(G, it), k = w.dbl ? 2 : 1; w.dbl = 0; w.cold = 0;
  G.stat.draws++;
  I.f(G, k, it.u);
  if (I.c === 'r' && has(G, 'mortar') && cnt(G, 'r') === 0) dmg(G, 5, 1);
  if (I.c === 'g' && has(G, 'fern')) blk(G, 2, 1);
  if (I.c === 'b' && has(G, 'beads')) blk(G, 2, 1);
  if (I.c === 'p' && has(G, 'ring')) dmg(G, 4, 1);
  w.heat = Math.max(0, w.heat + h);
  b.pot.push({ id: it.id, u: it.u, h }); b.undo.push(undo);
  let boiled = false;
  if (w.heat > w.lim) { if (b.shoe) { b.shoe = 0; w.heat = w.lim; b.saved = 1; } else { boiled = true; b.state = 'boiled'; G.stat.boils++; } }
  return { it, h, k, boiled };
}
function useSpoon(G) {
  const b = G.b; if (b.state !== 'brew' || !b.spoon || !b.pot.length) return null;
  const p = b.pot[b.pot.length - 1], q = b.undo.pop(); b.spoon--; b.brew = q.w; b.pot = q.pot; b.bag.unshift({ id: p.id, u: p.u }); return p;
}
function perfect(G) { return G.b.brew.heat === G.b.brew.lim; }
function boilDmg(G) { return [0, 5, 8, 11][G.act] * (G.lv >= 5 ? 2 : 1); }
// Подать варево (или пережить перекипание). Возвращает события для анимации.
function serve(G) {
  const b = G.b, w = b.brew, ev = [], boiled = b.state === 'boiled'; let mul = 1;
  if (boiled) { mul = has(G, 'lid') ? 0.5 : 0; const d = boilDmg(G); G.hp -= d; ev.push({ k: 'boil', v: d }); }
  else if (perfect(G)) { mul = has(G, 'cat') ? 2 : 1.5; G.stat.perfect++; if (has(G, 'candle')) w.heal += 3 / mul; ev.push({ k: 'perfect' }); }
  const q = n => Math.ceil(n * mul - 1e-9);
  if (w.moon && !boiled) b.poison *= 2;
  b.poison += q(w.poison); if (q(w.poison)) ev.push({ k: 'poison', v: q(w.poison) });
  if (!boiled && w.self) G.hp -= w.self;
  let d = q(w.dmg); G.stat.best = Math.max(G.stat.best, d);
  if (d) { const s = Math.min(b.block, d); b.block -= s; b.hp -= d - s; ev.push({ k: 'hit', v: d - s, s }); }
  const hl = Math.min(G.max - G.hp, q(w.heal)); if (hl > 0) { G.hp += hl; ev.push({ k: 'heal', v: hl }); }
  G.coins += q(w.coins); let shield = q(w.block); if (shield) ev.push({ k: 'block', v: shield });
  b.state = 'enemy';
  if (G.hp <= 0) return lose(G, ev); if (b.hp <= 0) return win(G, ev);
  if (b.poison > 0) { b.hp -= b.poison; ev.push({ k: 'tick', v: b.poison }); b.poison--; if (b.hp <= 0) return win(G, ev); }
  const m = move(G); b.block = 0; ev.push({ k: 'move', n: m.n });
  if (m.a) for (let i = 0; i < (m.x || 1); i++) { const a = hit(G, m), s = Math.min(shield, a); shield -= s; G.hp -= a - s; ev.push({ k: 'ouch', v: a - s, s }); if (G.hp <= 0) return lose(G, ev); }
  if (m.d) b.block += m.d; if (m.s) b.str += m.s;
  if (m.heal) b.hp = Math.min(b.max, b.hp + m.heal);
  if (m.ash) for (let i = 0; i < m.ash; i++) if (b.extra.length < 6) b.extra.push({ id: 'ash', u: 0 });
  if (m.hot) b.hot = m.hot; if (m.lid) b.lid = m.lid;
  if (m.steal) { const s = Math.min(G.coins, m.steal); G.coins -= s; ev.push({ k: 'steal', v: s }); }
  b.mi++; startTurn(G); return ev;
}
function lose(G, ev) { G.hp = 0; G.b.end = 'lose'; G.over = -1; ev.push({ k: 'lose' }); return ev; }
function win(G, ev) {
  const b = G.b; b.hp = 0; b.end = 'win'; ev.push({ k: 'win' });
  let c = { fight: 13, elite: 28, boss: 60 }[b.kind] + Math.floor(G.R() * 7); if (has(G, 'purse')) c = Math.round(c * 1.33);
  if (has(G, 'kettle')) G.hp = Math.min(G.max, G.hp + 4);
  G.coins += c; b.reward = { coins: c, cards: cardChoices(G, b.kind), relics: b.kind === 'elite' ? relicChoices(G, 1) : b.kind === 'boss' ? relicChoices(G, 3) : [] };
  if (b.kind === 'boss' && G.act === 3) G.over = 1;
  return ev;
}
function cardChoices(G, kind) {
  const n = 3 + (has(G, 'book') ? 1 : 0), out = [];
  while (out.length < n) { const x = G.R() + (kind === 'elite' ? 0.18 : 0) + (kind === 'boss' ? 1 : 0) + G.act * 0.02; const r = x > 0.96 ? 3 : x > 0.6 ? 2 : 1; const id = pick(G, Object.keys(ING).filter(i => ING[i].r === r)); if (!out.some(o => o.id === id)) out.push({ id, u: G.R() < (G.act - 1) * 0.15 ? 1 : 0 }); }
  return out;
}
function relicChoices(G, n) { return shuffle(G, Object.keys(REL).filter(r => !has(G, r))).slice(0, n); }
function addRelic(G, id) { G.relics.push(id); if (id === 'heart') { G.max += 14; G.hp += 14; } }
function nextAct(G) { G.act++; G.row = -1; G.col = 0; G.hp = Math.min(G.max, G.hp + Math.round(G.max * 0.6)); G.map = makeMap(G); G.b = null; }
function restHeal(G) { return Math.round(G.max * (G.lv >= 4 ? 0.22 : 0.32)); }
function shop(G) {
  const pr = { 1: 28, 2: 46, 3: 75 }, cards = []; while (cards.length < 5) { const r = G.R() > 0.86 ? 3 : G.R() > 0.5 ? 2 : 1; const id = pick(G, Object.keys(ING).filter(i => ING[i].r === r)); if (!cards.some(c => c.id === id)) cards.push({ id, u: 0, cost: pr[r] + Math.floor(G.R() * 9) - 4 }); }
  return { cards, relics: relicChoices(G, 2).map(id => ({ id, cost: 95 + Math.floor(G.R() * 20) })), heal: 30 };
}
// ---------- События ----------
const EVENTS = [
  { n: 'Кот на пороге', i: '🐈', t: 'Кот сидит на твоём мешке и смотрит так, будто мешок его.', o: [
    { t: 'Угостить: 45 монет, получить находку', c: G => G.coins >= 45, need: 45, f: G => { G.coins -= 45; const r = relicChoices(G, 1)[0]; if (r) addRelic(G, r); return r ? `Кот ушёл и вернулся с подарком: ${REL[r].n}.` : 'Кот всё съел и заснул.'; } },
    { t: 'Почесать за ухом: лечение 10', f: G => { G.hp = Math.min(G.max, G.hp + 10); return 'Кот мурчит. Тебе полегчало на 10.'; } }] },
  { n: 'Чужой огород', i: '🥬', t: 'Грядки без хозяина. Хозяин, судя по следам, недалеко.', o: [
    { t: 'Набрать полный подол: два обычных ингредиента и 7 урона', f: G => { G.hp = Math.max(1, G.hp - 7); const a = [0, 0].map(() => pick(G, Object.keys(ING).filter(i => ING[i].r === 1))); a.forEach(id => G.bag.push({ id, u: 0 })); return `Пёс цапнул за ногу, зато в мешке ${a.map(i => ING[i].n).join(' и ')}.`; } },
    { t: 'Выбросить на грядку лишнее: убрать случайный перец или росу', f: G => { const k = G.bag.findIndex(x => (x.id === 'pepper' || x.id === 'dew') && !x.u); if (k < 0) return 'Лишнего не нашлось.'; const x = G.bag.splice(k, 1)[0]; return `${ING[x.id].n} остаётся на грядке. Мешок легче.`; } }] },
  { n: 'Старый колодец', i: '🪣', t: 'Со дна тянет холодом. Вода светится.', o: [
    { t: 'Зачерпнуть: Льдинка в мешок', f: G => { G.bag.push({ id: 'ice', u: 0 }); return 'Вода замёрзла прямо в ладони.'; } },
    { t: 'Бросить монету: 20 монет, здоровья больше на 6', c: G => G.coins >= 20, f: G => { G.coins -= 20; G.max += 6; G.hp += 6; return 'Колодец булькнул. Здоровья стало больше.'; } }] },
  { n: 'Спор у костра', i: '🎲', t: 'Два леших спорят, закипит ли их котелок. Предлагают поставить.', o: [
    { t: 'Поставить 25 монет: половина шансов получить 60', c: G => G.coins >= 25, f: G => { G.coins -= 25; if (G.R() < 0.5) { G.coins += 60; return 'Закипел! Ты забираешь 60 монет.'; } return 'Погас. Лешие очень довольны.'; } },
    { t: 'Показать, как надо: улучшить случайный ингредиент', f: G => { const a = G.bag.filter(x => !x.u && x.id !== 'ash'); if (!a.length) return 'Улучшать нечего.'; const x = pick(G, a); x.u = 1; return `${ING[x.id].n} теперь лучше.`; } }] },
  { n: 'Говорящий гриб', i: '🍄', t: '«Съешь меня, — говорит гриб. — Ну или возьми с собой. Скучно тут».', o: [
    { t: 'Съесть: здоровья больше на 9, но сейчас минус 6', f: G => { G.max += 9; G.hp = Math.max(1, G.hp - 6); return 'Мир на минуту стал квадратным.'; } },
    { t: 'Взять с собой: улучшенный Мухомор', f: G => { G.bag.push({ id: 'amanita', u: 1 }); return 'Гриб болтает всю дорогу.'; } }] },
  { n: 'Бродячий точильщик', i: '🧰', t: '«Ложки, ножи, ингредиенты. Точу всё», — говорит он и не уточняет как.', o: [
    { t: 'Заплатить 35 монет: улучшить два случайных', c: G => G.coins >= 35, f: G => { G.coins -= 35; const a = shuffle(G, G.bag.filter(x => !x.u && x.id !== 'ash')).slice(0, 2); a.forEach(x => { x.u = 1; }); return a.length ? `Готово: ${a.map(x => ING[x.id].n).join(' и ')}.` : 'Точить нечего, но деньги он взял.'; } },
    { t: 'Пройти мимо', f: () => 'Точильщик точит дорогу тебе вслед.' }] },
  { n: 'Зеркальное болото', i: '🪞', t: 'Отражение держит такой же мешок и тянет его тебе.', o: [
    { t: 'Обменяться: копия случайного ингредиента', f: G => { const x = pick(G, G.bag.filter(q => q.id !== 'ash')); G.bag.push({ id: x.id, u: x.u }); return `Теперь у тебя ещё один ${ING[x.id].n}.`; } },
    { t: 'Кинуть камень: 18 монет', f: G => { G.coins += 18; return 'Отражение обиделось и отдало мелочь.'; } }] },
  { n: 'Погасший очаг', i: '🏚️', t: 'Дом пуст, в печи чья-то находка. И чья-то зола.', o: [
    { t: 'Залезть в печь: находка, но Зола навсегда', f: G => { const r = relicChoices(G, 1)[0]; if (r) addRelic(G, r); G.bag.push({ id: 'ash', u: 0, own: 1 }); return r ? `Ты весь в саже, зато у тебя ${REL[r].n}.` : 'Только сажа.'; } },
    { t: 'Переночевать: лечение 16', f: G => { G.hp = Math.min(G.max, G.hp + 16); return 'Сны снились съедобные.'; } }] },
];
function event(G) { G.ev = G.ev || []; let a = EVENTS.map((_, i) => i).filter(i => !G.ev.includes(i)); if (!a.length) { G.ev = []; a = EVENTS.map((_, i) => i); } const i = pick(G, a); G.ev.push(i); return EVENTS[i]; }

const API = { ING, REL, HERO, EN, ACTS, COLORS, HEATLV, EVENTS, ROWS, rng, clone, newRun, options, enter, startFight, move, hit, risk, draw, useSpoon, perfect, boilDmg, serve, addRelic, relicChoices, cardChoices, nextAct, restHeal, shop, event, heatOf, has };
if (typeof module !== 'undefined') module.exports = API; else root.PK = API;
})(typeof window !== 'undefined' ? window : globalThis);
