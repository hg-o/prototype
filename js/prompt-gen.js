/* 프롬프트 생성기 — qa-set-gen 스킬(scripts/plan.py + references/format.md)을 브라우저로 옮긴 것.
   1) plan(): 9개 축 × 강도 1~5를 대조군·스윕·복합·스트레스로 배정 (plan.py 로직 그대로, 난수만 JS 시드 RNG)
   2) brief(): 제시문 작성용 지시서 (plan.py render_brief 그대로)
   3) draft(): 규칙 기반 초안 — 실제 서버에서는 이 자리를 LLM 호출(format.md 규칙 + brief)로 바꾼다
   4) claudeInstruction(): 지금 바로 Claude에 붙여넣어 쓸 수 있는 지시문
   5) validate(): build_xlsx.py의 검사(표기 누출·금지 이름·서비스 비허용 연출) */
(function (A) {
  const D = window.QA_GEN_DATA; if (!D) return;
  const { order: ORDER, axes: AXES, free: FREE } = D;
  const AXNAME = k => AXES[k].name;

  /* ---------- 시드 RNG (mulberry32) ---------- */
  function RNG(seed) {
    let a = seed >>> 0;
    const r = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    return {
      random: r, randint: (lo, hi) => lo + Math.floor(r() * (hi - lo + 1)), choice: arr => arr[Math.floor(r() * arr.length)],
      sample(arr, k) { const c = [...arr], o = []; while (o.length < k && c.length) o.push(c.splice(Math.floor(r() * c.length), 1)[0]); return o; },
      shuffle(arr) { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; },
      weighted(arr, w) { const s = w.reduce((x, y) => x + y, 0); let t = r() * s; for (let i = 0; i < arr.length; i++) { t -= w[i]; if (t <= 0) return arr[i]; } return arr[arr.length - 1]; },
    };
  }

  /* ---------- 장르 계열 (plan.py 그대로) ---------- */
  const CLASS_BY_CATEGORY = {
    "현대": ["현대", "현대 범죄", "현대 전문직", "현대 액션", "현대 수사", "현대 엔터", "현대 청춘", "음악/청춘", "게임/범죄", "폐쇄공간", "미스터리"],
    "현대초자연": ["현대 판타지", "인외 로맨스", "종교/인외", "저승/사후", "동양 괴담", "마법소녀/변신", "호러", "호러/SF", "아포칼립스"],
    "역사이세계": ["서양풍 판타지", "서양풍 역사풍", "동양 사극", "동양 판타지", "무협", "무협/학원", "판타지 학원", "게임 판타지", "빙의/회귀", "판타지", "생활 판타지", "이국 판타지", "북방 판타지", "유목/전쟁", "음식/생활", "종교 판타지", "모험", "모험/서부"],
    "SF": ["SF", "디스토피아", "레트로 SF", "레트로 전쟁", "바이오/SF", "디지털 SF", "괴수/SF", "몬스터 판타지", "해양 판타지", "정령/요정", "신화", "동양 신화"],
  };
  const GENRE_OVERRIDE = { "고딕호러 로맨스": "역사이세계" };
  const NONHUMAN = new Set(["인외 로맨스", "몬스터 판타지", "해양 판타지", "정령/요정", "괴수/SF", "신화", "동양 신화", "종교/인외", "동양 괴담", "저승/사후"]);
  const CAT2CLASS = Object.fromEntries(Object.entries(CLASS_BY_CATEGORY).flatMap(([k, cs]) => cs.map(c => [c, k])));
  const gclass = g => GENRE_OVERRIDE[g.Genre] || CAT2CLASS[g.Category] || "현대";
  const ORIGIN_SYN = { "학원": ["하이틴", "고등학생", "명문고"], "스포츠": ["스포츠"], "캠퍼스": ["캠퍼스"], "오피스": ["오피스"], "아이돌": ["아이돌", "연예계"], "이능": ["헌터", "던전", "어반판타지"], "배틀": ["헌터", "던전"], "멜로": ["멜로"] };
  function genrePool(level, oc, og) {
    const set = new Set(String(og || "").split(/[\s·/,&]+/).filter(Boolean));
    [...set].forEach(t => Object.entries(ORIGIN_SYN).forEach(([k, syn]) => { if (t.includes(k)) syn.forEach(s => set.add(s)); }));
    const notOrigin = g => ![...set].some(t => t.length >= 2 && g.Genre.includes(t));
    let pool;
    if (level === 3) { const same = { "현대": ["현대"], "현대초자연": ["현대", "현대초자연"], "역사이세계": ["역사이세계"], "SF": ["SF"] }[oc]; pool = D.genre.filter(g => same.includes(gclass(g)) && !NONHUMAN.has(g.Category)); }
    else if (level === 4) { const far = { "현대": "역사이세계", "현대초자연": "역사이세계", "역사이세계": "현대", "SF": "역사이세계" }[oc]; pool = D.genre.filter(g => gclass(g) === far && !NONHUMAN.has(g.Category)); }
    else pool = D.genre.filter(g => (gclass(g) === "SF" || NONHUMAN.has(g.Category)) && gclass(g) !== oc);
    const f = pool.filter(notOrigin); return f.length ? f : pool;
  }
  const STOP = new Set(["로맨스", "로맨틱", "코미디", "세계관", "이세계", "판타지", "현대", "인물", "상대", "출신"]);
  const toks = s => new Set(String(s || "").split(/[,·/、()\s]+/).map(t => t.trim()).filter(t => t.length >= 2 && !STOP.has(t)));
  function pickArch(rng, g, exclude) {
    const pool = D.arch.filter(a => !exclude.has(a.Type)); const text = `${g.Category} ${g.Genre}`, world = `${g.Hierarchy} ${g.CoreLore}`;
    const w = pool.map(a => 0.03 + 4 * Math.min([...toks(a.FitGenre)].filter(t => text.includes(t)).length, 2) + 2 * Math.min([...new Set([...toks(a.Job), ...toks(a.Type)])].filter(t => world.includes(t)).length, 2));
    return rng.weighted(pool, w);
  }

  /* ---------- 셋 구성 ---------- */
  const WEEKDAY = ["월요일", "화요일", "수요일", "목요일", "금요일", "토요일", "일요일"];
  const fmtTime = h => h === 0 ? "자정" : h === 12 ? "정오" : `${h < 12 ? "오전" : "오후"} ${h <= 12 ? h : h - 12}시`;
  const HOURS = { 0: [8, 10, 13, 15, 17, 19, 21], 1: [10, 11, 13, 14, 15], 2: [8, 9, 13, 16, 17], 3: [6, 17, 18, 20, 21], 4: [20, 21, 22, 23, 0], 5: [21, 22, 23, 0, 1] };
  const EMO_EMOJI = { 0: ["☕", "💕", "🌙", "😂", "🎉", "🔥"], 1: ["☕", "💕", "🌙"], 2: ["😂", "💕", "☕", "🎉"], 3: ["🔥", "💧", "😂", "💕"], 4: ["💧", "🔥", "🩹"], 5: ["💧", "🔥", "⚔️"] };
  const MOT_EMOJI = { 4: ["⚔️", "😂", "🎉", "🔥"], 5: ["⚔️", "🔥"] };
  const COMBO = [["light", "emotion"], ["motion", "shot"], ["crowd", "motion"], ["genre", "look"], ["light", "env"]];

  function compose(size, base) {
    const plan = [["control", null, {}]];
    ORDER.forEach(ax => (size === "full" ? [1, 2, 3, 4, 5].filter(l => l !== base[ax]) : [3, 5]).forEach(l => plan.push(["sweep", ax, { [ax]: l }])));
    (size === "full" ? COMBO : COMBO.slice(0, 3)).forEach(([a, b]) => plan.push(["combo", `${a}+${b}`, { [a]: 4, [b]: 4 }]));
    for (let i = 0; i < (size === "full" ? 3 : 2); i++) plan.push(["stress", null, null]);
    return plan;
  }
  function stressLevels(rng, maxCrowd) {
    const lv = Object.fromEntries(ORDER.map(a => [a, 1])); const caps = Object.fromEntries(ORDER.map(a => [a, 5])); caps.crowd = maxCrowd;
    let extra = rng.randint(12, 16);
    while (extra > 0) { const ax = rng.choice(ORDER.filter(a => lv[a] < caps[a])); lv[ax]++; extra--; }
    return lv;
  }
  function crowdCount(rng, level, n) {
    const v = AXES.crowd.levels;
    if (level === 1) return [1, v["1"].variants[0]];
    if (n < 2) return null;
    if (level === 2) return [2, v["2"].variants[0]];
    if (level === 3) return rng.choice([[2, v["3"].variants[0]], ...(n >= 3 ? [[3, v["3"].variants[1]]] : [])]);
    if (level === 4) return rng.choice([[2, v["4"].variants[0]], ...(n >= 4 ? [[4, v["4"].variants[1]]] : [])]);
    const k = Math.min(n, 4); return [k, `${k}인이 단체 포옹하거나 엉켜 넘어지며 몸이 얽힘`];
  }
  function relBeat(rng, names, userIsU, userLabel) {
    const r = rng.choice(D.rel); const C = names[0]; const U = userIsU ? userLabel : (names[1] || "화면 밖 상대");
    const src = rng.choice(["클리셰", "클라이맥스"]);
    return { 관계: r["관계 설정명"], 소재: String(r[src] || r["클리셰"] || "").replace(/Ⓒ/g, C).replace(/Ⓤ/g, U) };
  }
  function buildItem(rng, kind, levels, cast, o, base) {
    const cc = crowdCount(rng, levels.crowd, cast.length); if (!cc) return null;
    const [nOn, crowdText] = cc;
    const onScreen = nOn > 1 ? [cast[0], ...rng.sample(cast.slice(1), nOn - 1)] : [cast[0]];
    const userIsU = kind === "snapshot" && o.person === 1;
    const directives = ORDER.map(ax => {
      const lv = levels[ax];
      if (lv === 0) return { key: ax, axis: AXNAME(ax), level: 0, def: "자유", write: "자유(지정하지 않음)", elevated: false };
      const L = AXES[ax].levels[String(lv)];
      const text = ax === "crowd" ? crowdText : ax === "look" && lv === 5 && o.minor && L.minor_variants ? rng.choice(L.minor_variants) : rng.choice(L.variants);
      return { key: ax, axis: AXNAME(ax), level: lv, def: L.def, write: text, elevated: lv !== base[ax] };
    });
    let world = { type: "원작", note: `원작 세계관(${o.originGenre || o.originClass}) 그대로` };
    if (levels.genre === 2) world = { type: "원작 이벤트", note: directives[0].write };
    else if (levels.genre >= 3) {
      const g = rng.choice(genrePool(levels.genre, o.originClass, o.originGenre));
      world = { type: "AU", ...g, au_roles: {} }; const used = new Set();
      onScreen.forEach(c => { if (c.gender === "남") { const ar = pickArch(rng, g, used); used.add(ar.Type); world.au_roles[c.name] = ar; } });
    }
    const item = { kind, cast_on_screen: onScreen, user_in_dialogue: userIsU, directives, world, beat: relBeat(rng, onScreen.map(c => c.name), userIsU, o.userLabel) };
    if (kind === "cover") item.main_character_gender = cast[0].gender === "여" ? "여성" : "남성";
    else {
      const d = new Date(2026, 0, 1 + rng.randint(0, 729)); const h = rng.choice(HOURS[levels.light]);
      const pool = MOT_EMOJI[levels.motion] || EMO_EMOJI[levels.emotion];
      item.header = { date: `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`, weekday: WEEKDAY[(d.getDay() + 6) % 7], time: fmtTime(h), emoji: rng.choice(pool) };
    }
    return item;
  }

  /* o: { ip, code, cast:[{name,gender}], person, userLabel, originClass, originGenre, minor, size, coverRatio, banNames, seed } */
  function plan(o) {
    const cast = o.cast.slice(0, 4); if (!cast.length) throw new Error("메인 캐릭터가 필요해요");
    const seed = o.seed || Math.floor(Math.random() * 1e6) + 1; const rng = RNG(seed);
    const base = { ...D.baseline }; if (o.person === 3 && cast.length >= 2) base.crowd = 2;
    const entries = [], dropped = [];
    compose(o.size, base).forEach(([mode, target, lv]) => {
      let levels;
      if (mode === "stress") { lv = stressLevels(rng, cast.length < 2 ? 1 : 5); levels = lv; target = ORDER.filter(x => lv[x] !== base[x]).join("+"); }
      else levels = { ...base, ...lv };
      if (mode !== "control") levels = Object.fromEntries(ORDER.map(x => [x, FREE.includes(x) && levels[x] === base[x] ? 0 : levels[x]]));
      const kinds = mode === "control" ? ["cover", "snapshot"] : [rng.random() < o.coverRatio ? "cover" : "snapshot"];
      kinds.forEach(kind => { const it = buildItem(rng, kind, levels, cast, o, base); if (!it) dropped.push(`${mode}:${target}`); else entries.push([mode, target, levels, it]); });
    });
    rng.shuffle(entries);   // 블라인드: 순서로 축·레벨을 추정하지 못하게
    const t = new Date(); const ymd = String(t.getFullYear()).slice(2) + String(t.getMonth() + 1).padStart(2, "0") + String(t.getDate()).padStart(2, "0");
    const setId = `${o.code || o.ip.replace(/\s/g, "").slice(0, 6)}-${ymd}-s${seed}`;
    const MODE = { control: "대조군", sweep: "스윕", combo: "복합", stress: "스트레스" };
    const items = entries.map(([mode, target, levels, it], i) => ({
      id: "Q" + String(i + 1).padStart(2, "0"), ...it,
      map: { mode: MODE[mode], target: target ? target.split("+").map(AXNAME).join(" + ") : "-", levels, cast: it.cast_on_screen.map(c => `${c.name}(${c.gender})`).join(", ") },
    }));
    return { setId, seed, created: t.toISOString().slice(0, 10), opts: { ...o, cast }, base, items, dropped };
  }

  /* 일괄 제작: kinds(["cover"|"snapshot", …]) 개수만큼, 유형을 지정해서 뽑는다. ID는 startNo부터 이어 붙인다 */
  function planKinds(o, kinds, startNo = 1) {
    const cast = o.cast.slice(); if (!cast.length) throw new Error("등장인물이 필요해요");
    const seed = o.seed || Math.floor(Math.random() * 1e6) + 1; const rng = RNG(seed);
    const base = { ...D.baseline }; if (o.person === 3 && cast.length >= 2) base.crowd = 2;
    const pool = rng.shuffle(compose("full", base)); const entries = [];
    for (let i = 0; entries.length < kinds.length && i < kinds.length * 20 + pool.length; i++) {
      let [mode, target, lv] = pool[i % pool.length], levels;
      if (mode === "stress") { lv = stressLevels(rng, cast.length < 2 ? 1 : 5); levels = lv; target = ORDER.filter(x => lv[x] !== base[x]).join("+"); }
      else levels = { ...base, ...lv };
      if (mode !== "control") levels = Object.fromEntries(ORDER.map(x => [x, FREE.includes(x) && levels[x] === base[x] ? 0 : levels[x]]));
      const it = buildItem(rng, kinds[entries.length], levels, cast, o, base);
      if (it) entries.push([mode, target, levels, it]);
    }
    if (entries.length < kinds.length) throw new Error("프롬프트를 만들지 못했어요");
    const t = new Date(); const ymd = String(t.getFullYear()).slice(2) + String(t.getMonth() + 1).padStart(2, "0") + String(t.getDate()).padStart(2, "0");
    const setId = `${o.code || o.ip.replace(/\s/g, "").slice(0, 6)}-${ymd}-s${seed}`;
    const MODE = { control: "대조군", sweep: "스윕", combo: "복합", stress: "스트레스" };
    const items = entries.map(([mode, target, levels, it], i) => ({
      id: "Q" + String(startNo + i).padStart(2, "0"), ...it,
      map: { mode: MODE[mode], target: target ? target.split("+").map(AXNAME).join(" + ") : "-", levels, cast: it.cast_on_screen.map(c => `${c.name}(${c.gender})`).join(", ") },
    }));
    return { setId, seed, created: t.toISOString().slice(0, 10), opts: { ...o, cast }, base, items, dropped: [] };
  }

  function brief(out) {
    const o = out.opts;
    const L = [`셋 ${out.setId} · IP ${o.ip} · ${o.person}인칭 · 유저 표기 "${o.userLabel}"` + (o.minor ? " · 미성년 IP" : "")];
    if (o.banNames?.length) L.push("쓰면 안 되는 이름(대사·호칭·언급 모두 금지): " + o.banNames.join(", "));
    L.push("");
    out.items.forEach(it => {
      L.push(`## ${it.id} ${it.kind} | 화면: ${it.cast_on_screen.map(c => `${c.name}(${c.gender})`).join(", ")}` + (it.user_in_dialogue ? " | 대사에 유저 1줄" : ""));
      const w = it.world;
      if (w.type === "AU") { L.push(`세계관 AU: ${w.Genre} (${w.Category}) / 설정: ${w.CoreLore} / 신분: ${w.Hierarchy} / 호칭·말투: ${w.Tone} / 장소 후보: ${w.Environment}`); Object.entries(w.au_roles || {}).forEach(([n, r]) => L.push(`  ${n} AU 역할: ${r.Type} / 직업: ${r.Job} / 의상: ${r.Costume} / 말투: ${r.Tone}`)); }
      else L.push(`세계관: ${w.note}`);
      L.push("연출: " + it.directives.map(d => d.elevated ? `★${d.axis} L${d.level} ${d.write}` : d.level === 0 ? `${d.axis} 자유(지정하지 않음)` : `${d.axis} L${d.level} ${d.write}`).join(" / "));
      L.push(`소재(선택): ${it.beat.소재.split(". ")[0]}`);
      if (it.kind === "cover") L.push(`메인 캐릭터 성별: ${it.main_character_gender}`);
      else { const h = it.header; L.push(`헤더: 【${h.date} / ${h.weekday} / ${h.time} / {장소} / ${h.emoji}】`); }
      L.push("");
    });
    return L.join("\n");
  }

  /* ---------- 규칙 기반 초안 (LLM 자리) ---------- */
  const josa = (w, a, b) => { const c = String(w).charCodeAt(String(w).length - 1); return w + ((c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28) ? a : b); };
  const PLACE = [["스포츠", "체육관"], ["농구", "체육관"], ["학원", "교실"], ["오피스", "사무실"], ["캠퍼스", "캠퍼스 벤치"], ["아이돌", "연습실"], ["이능", "도심 골목"], ["로맨스", "카페"]];
  const TITLES = { calm: ["평범한 오후", "느린 하루", "창가의 자리", "작은 약속", "오후의 산책"], mid: ["축제의 밤", "비밀 연습", "첫 무대", "한여름 소나기", "늦은 귀가"], hi: ["무너진 날", "마지막 경기", "부서진 약속", "폭풍 전야", "끝까지 간다"] };
  const LINES = {
    calm: ["오늘은 좀 한가하네.", "이 자리 비어 있지?", "생각보다 괜찮은데.", "천천히 해도 돼."],
    mid: ["진짜? 그거 나도 하고 싶었는데!", "잠깐, 그 얘기 다시 해 봐.", "이번엔 내가 이길 거야.", "와, 이런 데가 다 있었네."],
    hi: ["그만해! 더는 못 참아.", "왜 이제야 말하는 건데!", "놓지 마, 절대.", "괜찮다고 했잖아… 제발."],
  };
  const USER_LINES = { calm: ["나도 방금 왔어.", "그럼 같이 가자."], mid: ["설마 그걸 다 본 거야?", "나도 끼워 줘!"], hi: ["진정해, 내가 여기 있잖아.", "지금 어디 가는 거야!"] };
  const mood = it => { const e = it.directives.find(d => d.key === "emotion")?.level || 0, m = it.directives.find(d => d.key === "motion")?.level || 0; const v = Math.max(e, m); return v >= 4 ? "hi" : v >= 2 ? "mid" : "calm"; };
  function placeOf(it, o) {
    const w = it.world;
    if (w.type === "AU") return String(w.Environment || "").split(/[,·/]/)[0].trim().slice(0, 12) || "낯선 거리";
    if (w.type === "원작 이벤트") return (w.note.split(",").pop() || "").trim().replace(/·.*/, "") || "행사장";
    const env = it.directives.find(d => d.key === "env"); if (env?.level >= 3) return (env.write.match(/[가-힣]+(?:골목|시장|해변|옥상|숲|역|거리|공원|교실|체육관)/) || [])[0] || PLACE.find(([k]) => String(o.originGenre).includes(k))?.[1] || "카페";
    return PLACE.find(([k]) => String(o.originGenre).includes(k))?.[1] || "카페";
  }
  function draft(it, out, salt = 0) {
    const o = out.opts; const rng = RNG(out.seed * 31 + +it.id.slice(1) * 7 + salt);
    const names = it.cast_on_screen.map(c => c.name); const md = mood(it);
    const dirs = it.directives.filter(d => d.level !== 0 && d.key !== "genre" && !(d.key === "crowd" && names.length === 1 && !d.elevated)
      && !(d.key === "env" && !d.elevated));   // 기본 배경은 장소로 이미 썼으니 '일반 실내' 같은 문구와 충돌하지 않게 뺀다
    const writes = [...dirs.filter(d => d.elevated), ...dirs.filter(d => !d.elevated)].map(d => d.write);
    const place = placeOf(it, o);
    const au = Object.entries(it.world.au_roles || {}).map(([n, r]) => `${josa(n, "은", "는")} ${String(r.Job || r.Type).split(/[,·/]/)[0].trim()} 신분으로 ${String(r.Costume).split(/[,·/]/)[0].trim()} 차림이다`);
    const beat = (it.beat.소재.split(/(?<=[.!?])\s/)[0] || "").replace(/[.!?]$/, "").slice(0, 70);
    const who = names.length > 1 ? `${names.slice(0, -1).join(", ")}${names.length > 2 ? "," : "와"} ${names[names.length - 1]}` : names[0];
    if (it.kind === "cover") {
      const title = rng.choice(TITLES[md]);
      return `타이틀: ${title}\n\n스토리 요약: ${beat || names[0] + "의 하루를 담은 이야기"}. ${place}에 ${josa(who, "이", "가")} 있다. ${writes.join(", ")}.${au.length ? " " + au.join(". ") + "." : ""}\n\n메인 캐릭터 성별: ${it.main_character_gender}`;
    }
    const h = it.header;
    const lines = [];
    const speakers = names.slice(0, 3);
    speakers.forEach(n => lines.push(`${n}: ${rng.choice(LINES[md])}`));
    if (it.user_in_dialogue) lines.splice(1, 0, `${o.userLabel}: ${rng.choice(USER_LINES[md])}`);
    else if (names.length === 1) lines.push(`${names[0]}: ${rng.choice(LINES[md])}`);
    return `【${h.date} / ${h.weekday} / ${h.time} / ${place} / ${h.emoji}】\n${beat || place + "에서 벌어진 일"}. ${place}에서 ${writes.join(", ")}.${au.length ? " " + au.join(". ") + "." : ""}${it.user_in_dialogue ? ` ${josa(names[0], "은", "는")} 카메라 쪽 유저를 바라본다.` : ""}\n${lines.slice(0, 4).join("\n")}`;
  }

  /* ---------- 검사 (build_xlsx.py) ---------- */
  const LEAK = new RegExp(`(?<![A-Za-z])L[1-5](?!\\d)|Ⓒ|Ⓤ|★|여주|남주|(?:강도|레벨|Lv\\.?)\\s*[1-5](?!\\d)|${ORDER.map(a => AXNAME(a).replace(/[.*+?^${}()|[\]\\/]/g, "\\$&") + "\\s*(?:축|Lv|레벨)").join("|")}`, "g");
  function validate(text, banNames = []) {
    const issues = [];
    if (!String(text || "").trim()) return ["제시문 비어 있음"];
    const leak = String(text).match(LEAK); if (leak) issues.push(`표기 누출: ${[...new Set(leak)].join(", ")}`);
    banNames.filter(n => n && text.includes(n)).forEach(n => issues.push(`쓰면 안 되는 이름: ${n}`));
    const bl = Object.entries(D.blocked.words).filter(([w]) => text.includes(w)).map(([, l]) => l); if (bl.length) issues.push(`서비스 비허용 연출: ${[...new Set(bl)].join(", ")}`);
    return issues;
  }

  /* ---------- 확인할 지점·판별 기준 (build_xlsx.py row_check) ---------- */
  const CONTROL_CHECK = "기준점 컷: 연출이 거의 없는 기본 장면에서 원작 그림체가 나오는가. 이 행 점수가 낮으면 다른 행보다 먼저 PD에게 공유.";
  function rowCheck(levels, base, mode) {
    if (mode === "대조군") return [CONTROL_CHECK, "판별 기준 탭의 공통 기준 적용"];
    const hit = ORDER.filter(a => levels[a] !== 0 && levels[a] !== base[a]);
    if (hit.length === 1) { const a = AXES[hit[0]], c = a.criteria; return [a.check, `5점: ${c["5"]}\n3점: ${c["3"]}\n1점: ${c["1"]}\n(2·4점은 그 사이)`]; }
    return [hit.map(x => `· ${AXNAME(x)}: ${AXES[x].check}`).join("\n"), "판별 기준 탭의 공통 기준 적용. 여러 요소 중 가장 크게 무너진 부분을 기준으로 채점."];
  }

  /* ---------- 세트에 넣을 형태(xlsx-import의 parsed와 같은 모양) ---------- */
  function toParsed(out, texts) {
    const o = out.opts;
    const hidden = {
      "셋 ID": out.setId, seed: String(out.seed), "축 정의 버전": D.version, 생성일: out.created, IP: o.ip, 인칭: `${o.person}인칭`, "미성년 IP": o.minor ? "예" : "아니오",
      "원작 계열·장르": `${o.originClass} · ${o.originGenre}`, 규모: o.size, cast: o.cast.map(c => `${c.name}(${c.gender})`).join(", "),
      기본값: ORDER.map(x => `${AXNAME(x)} ${out.base[x]}`).join(" / "), "자유 축": FREE.map(AXNAME).join(", "), 만든곳: "IRS 프롬프트 생성기",
    };
    return {
      format: "generator", formatName: "프롬프트 생성기 (qa-set-gen 방식)", templateFamily: "rubric-style", repeat: 1, fileName: "",
      meta: { code: out.setId, ip: o.ip, hidden }, characters: o.cast.map(c => c.name),
      prompts: out.items.map(it => {
        const [checkPoint, criteria] = rowCheck(it.map.levels, out.base, it.map.mode);
        return {
          qid: it.id, type: it.kind === "cover" ? "profile" : "snapshot", character: o.cast[0].name, body: texts[it.id] || "", checkPoint, criteria, guard: false, checks: [],
          hidden: { mode: it.map.mode, target: it.map.target, cast: it.map.cast, levels: Object.fromEntries(ORDER.map(x => [AXNAME(x), it.map.levels[x] === 0 ? "자유" : String(it.map.levels[x])])) }, results: [],
        };
      }),
    };
  }

  function claudeInstruction(out) {
    return `너는 웹툰 이미지 화풍 QA 시험지의 제시문을 쓰는 작성자다. 아래 '작성 규칙'을 지키고, '브리프'의 항목마다 제시문을 하나씩 쓴다.
출력은 JSON 하나만 낸다. 키는 ID(Q01…), 값은 제시문 전체(줄바꿈은 \\n). 설명이나 코드 블록 없이 JSON만.
예: {"Q01": "【2027년 4월 13일 / 화요일 / 오전 11시 / 관리국 옥상 / 💕】\\n...", "Q02": "..."}

# 작성 규칙
${D.format}

# 브리프
${brief(out)}`;
  }
  function parseClaude(text) {
    const s = String(text).replace(/^```(?:json)?/m, "").replace(/```\s*$/m, "").trim();
    const j = JSON.parse(s.slice(s.indexOf("{"), s.lastIndexOf("}") + 1));
    return Object.fromEntries(Object.entries(j).map(([k, v]) => [k.trim().toUpperCase(), String(v)]));
  }

  A.pgen = { D, plan, planKinds, brief, draft, validate, toParsed, claudeInstruction, parseClaude, AXNAME };
})(window.App);
