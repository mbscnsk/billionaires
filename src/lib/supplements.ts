// Справочник БАДов и проверка сочетаний. Справочная информация, не назначение врача.

export type Slot = "morning" | "breakfast" | "lunch" | "snack" | "dinner" | "bedtime";
export const SLOTS: { key: Slot; label: string; meal?: string; time: string }[] = [
  { key: "morning", label: "Утром натощак", time: "07:30" },
  { key: "breakfast", label: "С завтраком", meal: "Завтрак", time: "08:00" },
  { key: "lunch", label: "С обедом", meal: "Обед", time: "13:00" },
  { key: "snack", label: "С перекусом", meal: "Перекус", time: "16:00" },
  { key: "dinner", label: "С ужином", meal: "Ужин", time: "19:30" },
  { key: "bedtime", label: "Перед сном", time: "22:00" },
];
export const slotLabel = (s: Slot) => SLOTS.find((x) => x.key === s)?.label ?? s;

export type Kind = {
  key: string; name: string; aliases: string[];
  slots: Slot[]; // рекомендуемые приёмы
  food: "fat" | "food" | "empty" | "any";
  why: string; how: string; gastritis?: string;
  avoid: { kind?: string; tag?: string; hours: number; why: string }[];
  good: string[]; // ключи БАДов, с которыми хорошо
  needsTests?: string;
};

export const KINDS: Kind[] = [
  {
    key: "vitd", name: "Витамин D3", aliases: ["витамин d", "d3", "д3", "витамин д", "холекальциферол", "аквадетрим", "вигантол", "детримакс"],
    slots: ["breakfast", "lunch"], food: "fat",
    why: "Полярная ночь — солнца нет месяцами, нехватка витамина D у северян очень частая.",
    how: "Утром или днём во время еды, где есть жир: яйцо, рыба, орехи, масло.",
    avoid: [], good: ["omega3", "mg", "k2", "ca"],
    needsTests: "Дозу подбирает врач по анализу 25(OH)D. Профилактика у взрослых 18–50 лет по рекомендациям РАЭ — 1 500–2 000 МЕ в сутки.",
  },
  {
    key: "omega3", name: "Омега-3", aliases: ["омега", "omega", "рыбий жир", "эпк", "дгк", "epa", "dha"],
    slots: ["breakfast", "lunch"], food: "food",
    why: "Для сосудов и сердца; морской рыбы на Севере мало.",
    how: "Строго во время еды — так меньше отрыжки и лучше усвоение.",
    avoid: [], good: ["vitd"],
    gastritis: "Принимать только во время еды.",
  },
  {
    key: "mg", name: "Магний", aliases: ["магний", "magnesium", "магне", "магнелис", "цитрат магния", "глицинат"],
    slots: ["dinner", "bedtime"], food: "any",
    why: "Усталость, судороги, плохой сон, нагрузки.",
    how: "Вечером после ужина или за 1–2 часа до сна. Цитрат и глицинат мягче для желудка, чем оксид.",
    avoid: [
      { kind: "iron", hours: 2, why: "Магний и железо мешают всасыванию друг друга." },
      { kind: "ca", hours: 2, why: "Кальций и магний конкурируют за всасывание." },
      { kind: "zn", hours: 2, why: "Высокие дозы мешают всасыванию цинка." },
    ],
    good: ["b6", "vitd"],
    gastritis: "Начинать с половины дозы, принимать после еды.",
  },
  {
    key: "iron", name: "Железо", aliases: ["железо", "iron", "ферро", "сорбифер", "тардиферон", "мальтофер", "ферретаб", "хелат железа", "бисглицинат железа"],
    slots: ["lunch"], food: "empty",
    why: "Только при низком ферритине или гемоглобине по анализу.",
    how: "Лучше всасывается натощак или между едой, вместе с витамином C. При гастрите обычно назначают после еды — по схеме врача.",
    avoid: [
      { tag: "dairy", hours: 2, why: "Кальций из молочных продуктов мешает всасыванию железа." },
      { tag: "tea_coffee", hours: 2, why: "Чай и кофе снижают всасывание железа в разы." },
      { kind: "ca", hours: 2, why: "Кальций блокирует всасывание железа." },
      { kind: "mg", hours: 2, why: "Магний мешает всасыванию железа." },
      { kind: "zn", hours: 2, why: "Цинк и железо конкурируют." },
    ],
    good: ["vitc"],
    gastritis: "Раздражает желудок. Только по назначению врача, обычно после еды.",
    needsTests: "Без анализа (ферритин, общий анализ крови) не принимать.",
  },
  {
    key: "ca", name: "Кальций", aliases: ["кальций", "calcium", "кальцемин", "кальций д3", "компливит кальций"],
    slots: ["dinner"], food: "food",
    why: "Нужен, только если молочных продуктов мало.",
    how: "Во время еды, лучше вечером.",
    avoid: [
      { kind: "iron", hours: 2, why: "Кальций блокирует всасывание железа." },
      { kind: "zn", hours: 2, why: "Кальций мешает всасыванию цинка." },
      { kind: "mg", hours: 2, why: "Конкурируют за всасывание." },
    ],
    good: ["vitd"],
  },
  {
    key: "zn", name: "Цинк", aliases: ["цинк", "zinc", "цинктерал"],
    slots: ["dinner"], food: "food",
    why: "Иммунитет, кожа, волосы — по показаниям.",
    how: "С едой — натощак часто вызывает тошноту.",
    avoid: [
      { kind: "iron", hours: 2, why: "Цинк и железо конкурируют." },
      { kind: "ca", hours: 2, why: "Кальций мешает всасыванию цинка." },
      { tag: "dairy", hours: 1, why: "Молочное снижает всасывание цинка." },
    ],
    good: [],
    gastritis: "Может раздражать желудок — только после еды.",
  },
  {
    key: "vitc", name: "Витамин C", aliases: ["витамин c", "витамин с", "аскорбин", "vitamin c"],
    slots: ["breakfast", "lunch"], food: "food",
    why: "Помогает всасыванию железа; обычно хватает из еды.",
    how: "После еды.",
    avoid: [], good: ["iron", "collagen"],
    gastritis: "Кислый — при гастрите только после еды и в буферной форме, лучше получать из ягод и брокколи.",
  },
  {
    key: "b12", name: "Витамин B12", aliases: ["b12", "б12", "в12", "кобаламин", "цианокобаламин", "метилкобаламин"],
    slots: ["breakfast"], food: "any",
    why: "По анализу или при питании без мяса и рыбы.",
    how: "Утром, можно с завтраком.",
    avoid: [], good: [],
  },
  {
    key: "b6", name: "Витамин B6", aliases: ["b6", "б6", "в6", "пиридоксин"],
    slots: ["breakfast", "dinner"], food: "food", why: "Часто идёт в паре с магнием.", how: "С едой.", avoid: [], good: ["mg"],
  },
  {
    key: "k2", name: "Витамин K2", aliases: ["k2", "к2", "менахинон"],
    slots: ["breakfast", "lunch"], food: "fat", why: "Часто идёт в паре с витамином D.", how: "С едой, где есть жир.", avoid: [], good: ["vitd"],
  },
  {
    key: "probiotic", name: "Пробиотик", aliases: ["пробиотик", "бифидо", "лакто", "линекс", "аципол", "бак-сет"],
    slots: ["breakfast"], food: "food", why: "По назначению, например после антибиотиков.", how: "Во время или сразу после еды.",
    avoid: [], good: [],
  },
  {
    key: "collagen", name: "Коллаген", aliases: ["коллаген", "collagen"],
    slots: ["morning", "bedtime"], food: "any", why: "Кожа, суставы — эффект умеренный.", how: "Любое удобное время, хорошо с витамином C.",
    avoid: [], good: ["vitc"],
  },
  {
    key: "protein", name: "Протеин", aliases: ["протеин", "protein", "сывороточный"],
    slots: ["snack"], food: "any", why: "Это еда, а не лекарство: удобно добрать белок.", how: "Учитывать в дневнике питания как перекус.",
    avoid: [], good: [],
  },
];

/** Что не рекомендуем — показываем предупреждение */
export const BAD = [
  { aliases: ["жиросжиг", "fat burner", "сжигател", "l-карнитин", "карнитин", "l-carnitine"], text: "Жиросжигатели и L-карнитин «для похудения» — эффект не доказан, жиросжигатели нагружают сердце." },
  { aliases: ["мочегон", "диуретик", "слабит", "сенна", "детокс", "чай для похудения"], text: "Мочегонные, слабительные и «детокс» — уходит вода, а не жир; вымываются калий и магний." },
];

export function detectKind(name: string): Kind | null {
  const n = name.toLowerCase();
  return KINDS.find((k) => k.aliases.some((a) => n.includes(a)) || n.includes(k.name.toLowerCase())) ?? null;
}
export function detectBad(name: string): string | null {
  const n = name.toLowerCase();
  return BAD.find((b) => b.aliases.some((a) => n.includes(a)))?.text ?? null;
}
export const kindByKey = (k?: string | null) => KINDS.find((x) => x.key === k) ?? null;

export type Supp = { id: string; name: string; kind: string | null; dose: string; slots: Slot[]; active: boolean; start?: string; end_date?: string; prescribed?: string; notes?: string };
export type Warning = { level: "bad" | "warn" | "tip"; text: string };

const slotIndex = (s: Slot) => SLOTS.findIndex((x) => x.key === s);

/** Проверка: сочетания БАДов друг с другом и с едой в дневнике по приёмам */
export function checkSupps(supps: Supp[], mealTags: Record<string, string[]>, gastritis: boolean): Record<string, Warning[]> {
  const res: Record<string, Warning[]> = {};
  const add = (id: string, w: Warning) => {
    (res[id] ||= []).some((x) => x.text === w.text) || res[id].push(w);
  };
  const active = supps.filter((s) => s.active);
  for (const s of active) {
    const k = kindByKey(s.kind);
    const bad = detectBad(s.name);
    if (bad) add(s.id, { level: "bad", text: bad });
    if (!k) continue;
    if (k.needsTests) add(s.id, { level: "tip", text: k.needsTests });
    if (gastritis && k.gastritis) add(s.id, { level: "warn", text: `При гастрите: ${k.gastritis}` });
    for (const slot of s.slots) {
      const slotMeal = SLOTS.find((x) => x.key === slot)?.meal;
      const tags = slotMeal ? mealTags[slotMeal] || [] : [];
      if (k.food === "fat" && slotMeal && !tags.includes("fatty")) add(s.id, { level: "tip", text: `${k.name} лучше усваивается с жирной едой — в «${slotMeal.toLowerCase()}» добавьте яйцо, рыбу, орехи или масло.` });
      if (k.food === "fat" && !slotMeal) add(s.id, { level: "warn", text: `${k.name} нужно принимать во время еды с жиром, а не натощак.` });
      if ((k.food === "food" || k.food === "fat") && (slot === "morning" || slot === "bedtime") && k.key !== "collagen")
        add(s.id, { level: "warn", text: `${k.name} принимают во время еды — перенесите на приём пищи.` });
      for (const a of k.avoid) {
        if (a.tag && tags.includes(a.tag)) add(s.id, { level: "warn", text: `${slotLabel(slot)}: ${a.why} Интервал — ${a.hours} ч.` });
        if (a.kind) {
          for (const o of active) {
            if (o.id === s.id || o.kind !== a.kind) continue;
            const close = o.slots.some((os) => Math.abs(slotIndex(os) - slotIndex(slot)) <= 0 || (os === slot));
            if (close) add(s.id, { level: "warn", text: `${slotLabel(slot)} вместе с «${o.name}»: ${a.why} Разнесите на ${a.hours} ч.` });
          }
        }
      }
    }
    for (const g of k.good) {
      const o = active.find((x) => x.kind === g && x.id !== s.id);
      if (o) add(s.id, { level: "tip", text: `Хорошо сочетается с «${o.name}».` });
    }
  }
  return res;
}

/** Рекомендация при добавлении */
export function adviceFor(name: string, gastritis: boolean) {
  const k = detectKind(name);
  const bad = detectBad(name);
  return { kind: k, bad, slots: k?.slots.slice(0, 1) ?? (["breakfast"] as Slot[]), gastritisNote: gastritis ? k?.gastritis : undefined };
}
