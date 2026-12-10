/* S4 ② 이미지 생성 — 실제 IRS 'Snapshot Gen' 화면 구조를 따른다
   프로젝트 → [결과 목록 | 생성] 탭. 생성 탭: 스냅샷/프로필 Gen 전환 · 캐릭터 · 입력 데이터(=QA 세트 문항) · 모델/품질/Variant/비율/로고 · Continuity
   · Retrieval Test · 가중치 · LLM Safety Check · 이미지 생성. 결과 목록 탭: 카드 그리드 + 페이지 (목업 큐) */
(function (A) {
  const { esc } = A;
  const ST = { idle: "미생성", queued: "대기", running: "생성 중", done: "완료", failed: "실패" };
  const OPT = {
    model: [["gpt-image-2", "gpt-image-2 (default)"], ["gpt-image-1", "gpt-image-1"]],
    quality: [["low", "low"], ["medium", "medium"], ["high", "high"]],
    variant: [["DEFAULT", "DEFAULT"], ["EXPERIMENTAL", "EXPERIMENTAL (예시)"]],
    ratio: [["2:3", "2:3 (960×1440)"], ["1:1", "1:1 (1024×1024)"], ["3:4", "3:4 (960×1280)"], ["4:3", "4:3 (1280×960)"], ["16:9", "16:9 (1536×864)"]],
    logo: [["none", "로고 없이"], ["with", "로고 포함"]],
    weight: [["project", "가중치: 프로젝트 설정"], ["strong", "가중치: 레퍼런스 강하게"], ["weak", "가중치: 레퍼런스 약하게"]],
  };
  A.GEN_OPT = OPT;
  const label = (k, v) => (OPT[k].find(o => o[0] === v) || [, v])[1];
  /* 예전 설정(ratio/quality/refs)도 새 항목으로 채워 쓴다 */
  const DEF = { model: "gpt-image-2", quality: "medium", variant: "DEFAULT", ratio: "2:3", logo: "none", weight: "project", continuity: false, extra: "" };
  A.genCfg = (round, type) => {
    const g = round.genSettings ||= {}; const c = g[type] ||= {};
    for (const [k, v] of Object.entries(DEF)) if (c[k] === undefined || (k === "ratio" && !OPT.ratio.some(o => o[0] === c[k])) || (k === "quality" && !OPT.quality.some(o => o[0] === c[k]))) c[k] = k === "quality" && type === "profile" ? "high" : v;
    return c;
  };

  const UI = {};   // setId → { tab, kind, char, page, filter, idx }
  const PAGE = 24;
  const I = {
    list: '<svg viewBox="64 64 896 896" width="1em" height="1em" fill="currentColor"><path d="M912 192H328c-4.4 0-8 3.6-8 8v56c0 4.4 3.6 8 8 8h584c4.4 0 8-3.6 8-8v-56c0-4.4-3.6-8-8-8zm0 284H328c-4.4 0-8 3.6-8 8v56c0 4.4 3.6 8 8 8h584c4.4 0 8-3.6 8-8v-56c0-4.4-3.6-8-8-8zm0 284H328c-4.4 0-8 3.6-8 8v56c0 4.4 3.6 8 8 8h584c4.4 0 8-3.6 8-8v-56c0-4.4-3.6-8-8-8zM104 228a56 56 0 10112 0 56 56 0 10-112 0zm0 284a56 56 0 10112 0 56 56 0 10-112 0zm0 284a56 56 0 10112 0 56 56 0 10-112 0z"/></svg>',
    spark: '<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M8 1l1.5 3.5L13 6l-3.5 1.5L8 11 6.5 7.5 3 6l3.5-1.5L8 1zM3 11l.75 1.75L5.5 13.5l-1.75.75L3 16l-.75-1.75L.5 13.5l1.75-.75L3 11z"/></svg>',
    bolt: '<svg viewBox="64 64 896 896" width="1em" height="1em" fill="currentColor"><path d="M848 359.3H627.7L825.8 109c4.1-5.3.4-13-6.3-13H436c-2.8 0-5.5 1.5-6.9 4L170 547.5c-3.1 5.3.7 12 6.9 12h174.4l-89.4 357.6c-1.9 7.8 7.5 13.3 13.3 7.7L853.5 373c5.2-4.9 1.7-13.7-5.5-13.7z"/></svg>',
    search: '<svg viewBox="64 64 896 896" width="1em" height="1em" fill="currentColor"><path d="M909.6 854.5L649.9 594.8C690.2 542.7 712 479 712 412c0-165.7-134.3-300-300-300S112 246.3 112 412s134.3 300 300 300c67 0 130.6-21.8 182.7-62l259.7 259.6a8.2 8.2 0 0011.6 0l43.6-43.5a8.2 8.2 0 000-11.6zM412 636c-123.7 0-224-100.3-224-224s100.3-224 224-224 224 100.3 224 224-100.3 224-224 224z"/></svg>',
    safety: '<svg viewBox="0 0 1024 1024" width="1em" height="1em" fill="currentColor"><path d="M512 64L128 192v384c0 212.1 171.9 384 384 384s384-171.9 384-384V192L512 64zm312 512c0 172.3-139.7 312-312 312S200 748.3 200 576V246l312-110 312 110v330z"/><path d="M378.4 475.1a35.91 35.91 0 00-50.9 0 35.91 35.91 0 000 50.9l129.4 129.4 2.1 2.1a33.98 33.98 0 0048.1 0L730.6 434a33.98 33.98 0 000-48.1l-2.8-2.8a33.98 33.98 0 00-48.1 0L483 579.7 378.4 475.1z"/></svg>',
    reload: '<svg viewBox="64 64 896 896" width="1em" height="1em" fill="currentColor"><path d="M909.1 209.3l-56.4 44.1C775.8 155.1 656.2 92 521.9 92 290 92 102.3 279.5 102 511.5 101.7 743.7 289.8 932 521.9 932c181.3 0 335.8-115 394.6-276.1 1.5-4.2-.7-8.9-4.9-10.3l-56.7-19.5a8 8 0 00-10.1 4.8C796.1 757 670.2 856 522 856c-190 0-344-154-344-344s154-344 344-344c110.4 0 208.6 52 271.6 132.9l-60.2 47a8 8 0 003 14.1l175.6 43c5 1.2 9.9-2.6 9.9-7.7l.8-180.9c-.1-6.6-7.8-10.3-13-6.2z"/></svg>',
    cloud: '<svg viewBox="64 64 896 896" width="1em" height="1em" fill="currentColor"><path d="M624 706.3h-74.1V464c0-4.4-3.6-8-8-8h-60c-4.4 0-8 3.6-8 8v242.3H400c-6.7 0-10.4 7.7-6.3 12.9l112 141.7a8 8 0 0012.6 0l112-141.7c4.1-5.2.4-12.9-6.3-12.9z"/><path d="M811.4 366.7C765.6 245.9 648.9 160 512.2 160S258.8 245.8 213 366.6C127.3 389.1 64 467.2 64 560c0 110.5 89.5 200 199.9 200H304c4.4 0 8-3.6 8-8v-60c0-4.4-3.6-8-8-8h-40.1c-70 0-126.3-58.4-123.9-128.3 2-56.6 42.6-103.4 92.3-116.4l37.9-9.9 13.9-36.6C318.8 276 408.8 236 512.2 236S705.6 276 742 363.3l13.8 36.5 37.8 10C846.1 454.5 884 503.8 884 560c0 68.4-55.6 124-124 124H720c-4.4 0-8 3.6-8 8v60c0 4.4 3.6 8 8 8h40.1C870.5 760 960 670.5 960 560c0-92.7-63.1-170.7-148.6-193.3z"/></svg>',
    right: '<svg viewBox="64 64 896 896" width="1em" height="1em" fill="currentColor"><path d="M765.7 486.8L314.9 134.7A7.97 7.97 0 00302 141v77.3c0 4.9 2.3 9.6 6.1 12.6l360 281.1-360 281.1c-3.9 3-6.1 7.7-6.1 12.6V883c0 6.7 7.7 10.4 12.9 6.3l450.8-352.1a31.96 31.96 0 000-50.4z"/></svg>',
    more: '<svg viewBox="64 64 896 896" width="1em" height="1em" fill="currentColor"><path d="M456 231a56 56 0 10112 0 56 56 0 10-112 0zm0 280a56 56 0 10112 0 56 56 0 10-112 0zm0 280a56 56 0 10112 0 56 56 0 10-112 0z"/></svg>',
    like: '<svg viewBox="64 64 896 896" width="1em" height="1em" fill="currentColor"><path d="M885.9 533.7c16.8-22.2 26.1-49.4 26.1-77.7 0-44.9-25.1-87.4-65.5-111.1a67.67 67.67 0 00-34.3-9.3H572.4l6-122.9c1.4-29.7-9.1-57.9-29.5-79.4A106.62 106.62 0 00471 99.9c-52 0-98 35-111.8 85.1l-85.9 311H144c-17.7 0-32 14.3-32 32v364c0 17.7 14.3 32 32 32h601.3c9.2 0 18.2-1.8 26.5-5.4 47.6-20.3 78.3-66.8 78.3-118.4 0-12.6-1.8-25-5.4-37 16.8-22.2 26.1-49.4 26.1-77.7 0-12.6-1.8-25-5.4-37 16.8-22.2 26.1-49.4 26.1-77.7-.2-12.6-2-25.1-5.6-37.1zM184 852V568h81v284h-81zm636.4-353l-21.9 19 13.9 25.4a56.2 56.2 0 016.9 27.3c0 16.5-7.2 32.2-19.6 43l-21.9 19 13.9 25.4a56.2 56.2 0 016.9 27.3c0 16.5-7.2 32.2-19.6 43l-21.9 19 13.9 25.4a56.2 56.2 0 016.9 27.3c0 22.4-13.2 42.6-33.6 51.8H329V564.8l99.5-360.5a44.1 44.1 0 0142.2-32.3c7.6 0 15.1 2.2 21.1 6.7 9.9 7.4 15.2 18.6 14.6 30.5l-9.6 198.4h314.4C829 418.5 840 436.9 840 456c0 16.5-7.2 32.1-19.6 43z"/></svg>',
  };
  I.dislike = I.like.replace("<svg ", '<svg style="transform:scaleY(-1)" ');

  const sel = (id, k, v, w) => `<select class="in" id="${id}" data-k="${k}" style="width:${w}px">${OPT[k].map(([val, l]) => `<option value="${val}" ${val === v ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>`;
  const field = (lb, html) => `<div class="gf"><b>${lb}</b>${html}</div>`;

  function render(set) {
    const round = A.q.curRound(set); const prompts = A.q.prompts(set.id);
    if (!round) { A.V().innerHTML = A.setHead(set, "generate") + `<div class="empty"><b>회차가 없어요</b></div>`; A.bindSetHead(set); return; }
    if (!prompts.length) { A.V().innerHTML = A.setHead(set, "generate") + `<div class="empty"><b>문항이 없어요</b>① 이미지 프롬프트 등록에서 먼저 엑셀을 올리거나 프롬프트를 만들어 주세요.</div>`; A.bindSetHead(set); return; }
    const imgs0 = A.q.images(round.id);
    const u = UI[set.id] ||= { tab: imgs0.some(i => i.status === "done") ? "results" : "gen", kind: prompts.some(p => p.type === "snapshot") ? "snapshot" : "profile", char: "", page: 1, filter: "all", idx: 0 };
    const chars = [...new Set(prompts.map(p => p.character).filter(Boolean))];
    A.V().innerHTML = A.setHead(set, "generate") + `
      <div class="gen-proj"><b>프로젝트</b><select class="in" id="gProj"><option>${esc(set.ip || "프로젝트 미지정")}</option></select><span class="hint">실제로는 IRS 프로젝트와 연결돼요. 캐릭터·레퍼런스·가중치를 프로젝트 설정에서 가져와요.</span></div>
      <div class="atabs"><button class="${u.tab === "results" ? "on" : ""}" data-tab="results">${I.list}<span>결과 목록</span><span class="tb-badge" id="gCount"></span></button><button class="${u.tab === "gen" ? "on" : ""}" data-tab="gen">${I.spark}<span>생성</span></button></div>
      <div id="gBody"></div>`;
    A.bindSetHead(set);
    A.$$("[data-tab]").forEach(b => b.onclick = () => { u.tab = b.dataset.tab; render(set); });
    if (u.tab === "gen") genTab(set, round, prompts, chars, u); else resultsTab(set, round, prompts, chars, u);
    const cnt = () => { const im = A.q.images(round.id); A.$("#gCount").textContent = im.length ? `${im.filter(i => i.status === "done").length}/${im.length}` : ""; };
    cnt();
    let t = null, was = A.gen.running;
    const off = A.gen.on(() => { clearTimeout(t); t = setTimeout(() => { cnt(); if (was && !A.gen.running) { was = false; u.tab = "results"; A.refresh(); return; } was = A.gen.running; A.views.generate._tick?.(); }, 80); });
    A.cleanup.push(off, () => { A.views.generate._tick = null; });
  }

  /* ---------------- 생성 탭 ---------------- */
  function genTab(set, round, prompts, chars, u) {
    const cfg = A.genCfg(round, u.kind); const rep = set.repeat || 1;
    const pick = prompts.filter(p => p.type === u.kind && (!u.char || p.character === u.char));
    const nProf = prompts.filter(p => p.type === "profile").length, nSnap = prompts.length - nProf;
    u.idx = Math.min(u.idx, Math.max(0, pick.length - 1)); const cur = pick[u.idx];
    const save = () => A.db.put("rounds", round);
    A.$("#gBody").innerHTML = `<div style="max-width:860px">
      <div class="seg" id="gKind" style="margin-bottom:16px"><button data-v="snapshot" class="${u.kind === "snapshot" ? "on" : ""}" ${nSnap ? "" : "disabled"}>Snapshot Gen <small>${nSnap}</small></button><button data-v="profile" class="${u.kind === "profile" ? "on" : ""}" ${nProf ? "" : "disabled"}>Profile Gen <small>${nProf}</small></button></div>
      <p class="note" style="margin:-6px 0 16px">${u.kind === "snapshot" ? "스냅샷 설명 기반으로 웹툰 스타일 스냅샷 이미지를 생성합니다." : "프로필(Cover) 설명 기반으로 캐릭터 프로필 이미지를 생성합니다."} 설정은 ${u.kind === "snapshot" ? "스냅샷" : "프로필"} 문항에만 적용돼요.</p>
      ${field("캐릭터", `<select class="in" id="gChar"><option value="">전체</option>${chars.map(c => `<option ${u.char === c ? "selected" : ""}>${esc(c)}</option>`).join("")}</select>`)}
      <div class="gf"><div class="row" style="justify-content:space-between"><b>입력 데이터 <span class="hint" style="font-weight:400">QA 세트 문항을 차례로 넣어요 · ${pick.length}개 × 반복 ${rep}</span></b>
        <div class="row"><button class="btn sm" id="gPrev" ${u.idx ? "" : "disabled"}>‹</button><span class="saved" style="min-width:70px;text-align:center">${cur ? `${esc(cur.qid)} · ${u.idx + 1}/${pick.length}` : "–"}</span><button class="btn sm" id="gNextP" ${u.idx < pick.length - 1 ? "" : "disabled"}>›</button><button class="btn sm" id="gEdit">① 이미지 프롬프트 등록에서 고치기</button></div></div>
        <textarea class="in" readonly style="font-size:13px;min-height:130px;max-height:310px;background:var(--panel-2)">${esc(cur?.body || "이 조건에 맞는 문항이 없어요")}</textarea></div>
      <div class="gopts">
        ${field("이미지 생성 모델", sel("oModel", "model", cfg.model, 260))}
        ${field("이미지 품질 (gpt 전용)", sel("oQual", "quality", cfg.quality, 160))}
        ${field("Prompt Variant", sel("oVar", "variant", cfg.variant, 160))}
        ${field("출력 비율", sel("oRatio", "ratio", cfg.ratio, 160))}
        ${field("로고", sel("oLogo", "logo", cfg.logo, 160))}
      </div>
      ${u.kind === "snapshot" ? `<label class="gbox"><input type="checkbox" id="oCont" ${cfg.continuity ? "checked" : ""}><b>Snapshot Continuity 모드</b><span class="hint">직전 SUCCESS 이미지의 의상/헤어를 유지하며 연속 생성</span>
        ${cfg.continuity ? `<div class="warnline">QA에서는 끄는 걸 권해요. 문항끼리 결과가 이어지면 문항별 점수가 독립적이지 않아요.</div>` : ""}</label>` : ""}
      <details class="gf"><summary><b>추가 지시 (선택)</b></summary><textarea class="in" id="oExtra" data-k="extra" style="min-height:56px;margin-top:6px" placeholder="모든 ${u.kind === "snapshot" ? "스냅샷" : "프로필"} 프롬프트 뒤에 붙일 문장">${esc(cfg.extra || "")}</textarea></details>
      <div class="row gacts">
        <button class="btn lg" id="gRet">${I.search}<span>Retrieval Test</span></button>
        ${sel("oWeight", "weight", cfg.weight, 230).replace('class="in"', 'class="in lg"')}
        <button class="btn lg" id="gSafe">${I.safety}<span>LLM Safety Check</span></button>
        <button class="btn pri lg" id="gGo" ${pick.length ? "" : "disabled"}>${I.bolt}<span>이미지 생성 (${pick.length * rep}장)</span></button>
      </div>
      <div class="row" style="margin-top:10px"><span class="saved" id="gProg"></span><span style="flex:1"></span>
        <button class="btn" id="gAll" title="프로필·스냅샷을 각자 설정으로 한 번에">전체 생성 (${prompts.length * rep}장)</button><button class="btn" id="gStop">중지</button><button class="btn" id="gFolder" title="파일명에 Q01 같은 문항 ID가 들어 있으면 자동으로 맞춰 넣어요">결과 이미지 폴더 연결</button></div>
      <p class="note" style="margin-top:14px">목업이에요: 실제 생성 대신 잠깐 기다린 뒤 가짜 그림을 넣고, 약 5%는 일부러 실패시켜요. 생성이 끝나면 '결과 목록' 탭으로 넘어가요. 이미 뽑아 둔 이미지가 있으면 결과 이미지 폴더를 연결해요(파일명 Q01_*.png로 매칭).</p></div>`;

    A.$$("#gKind button").forEach(b => b.onclick = () => { u.kind = b.dataset.v; u.idx = 0; render(set); });
    A.$("#gChar").onchange = e => { u.char = e.target.value; u.idx = 0; render(set); };
    A.$("#gPrev").onclick = () => { u.idx--; render(set); }; A.$("#gNextP").onclick = () => { u.idx++; render(set); };
    A.$("#gEdit").onclick = () => A.go(`/sets/${set.id}/prompts`);
    A.$$("select[data-k]").forEach(s => s.onchange = () => { cfg[s.dataset.k] = s.value; save(); });
    const ex = A.$("#oExtra"); ex.onchange = () => { cfg.extra = ex.value; save(); };
    const ct = A.$("#oCont"); if (ct) ct.onchange = () => { cfg.continuity = ct.checked; save(); render(set); };
    A.$("#gRet").onclick = () => retrieval(set, cur, cfg);
    A.$("#gSafe").onclick = () => safety(pick);
    A.$("#gGo").onclick = () => run(set, round, pick);
    A.$("#gAll").onclick = () => run(set, round, prompts);
    A.$("#gStop").onclick = () => A.gen.stop();
    A.$("#gFolder").onclick = () => folder(set, round).then(() => A.views.generate._tick?.());
    const tick = () => {
      const im = A.q.images(round.id); const c = k => im.filter(i => i.status === k).length;
      A.$("#gProg").innerHTML = im.length ? `완료 <b>${c("done")}</b> · 생성 중·대기 <b>${c("running") + c("queued")}</b> · 실패 <b>${c("failed")}</b> / ${im.length}장${A.gen.running ? " — 생성 중…" : ""}` : "아직 생성하지 않았어요";
      A.$("#gStop").disabled = !A.gen.running; A.$("#gGo").disabled = A.gen.running || !pick.length; A.$("#gAll").disabled = A.gen.running;
    };
    A.views.generate._tick = tick; tick();
  }

  async function folder(set, round) {
    const files = await A.pickFiles({ accept: "image/*", dir: true }); if (!files.length) return;
    await A.gen.ensureSlots(set, round);
    A.toast("이미지 읽는 중…");
    const r = await A.gen.connectFolder(set, round, files);
    A.toast(`이미지 ${r.files}장 중 ${r.matched}장 매칭 · ${r.applied}칸에 바로 반영${r.matched > r.applied ? " · 나머지는 생성할 때 들어가요" : ""}`);
  }

  async function run(set, round, list) {
    await A.gen.ensureSlots(set, round);
    const ids = new Set(list.map(p => p.id));
    const imgs = A.q.images(round.id).filter(i => ids.has(i.promptId)); let target = imgs.filter(i => i.status !== "done");
    if (!target.length) { if (!confirm(`모두 생성돼 있어요. ${imgs.length}장을 전부 다시 생성할까요? (점수는 지워지고 이전 결과는 로그에 남아요)`)) return; target = imgs; for (const i of target) archive(i); }
    await A.gen.queue(target); A.toast(`${target.length}장 생성 시작`); A.views.generate._tick?.(); A.gen.start(set, round);
  }

  /* Retrieval Test (목업): 이 문항에 붙을 레퍼런스를 미리 본다 */
  function retrieval(set, p, cfg) {
    if (!p) return;
    const refs = set.refs || []; const w = { project: 1, strong: 1.15, weak: 0.85 }[cfg.weight];
    const sim = i => Math.min(0.99, (0.82 - i * 0.07 + ((p.qid.charCodeAt(2) || 0) % 7) / 100) * w).toFixed(2);
    A.modal(`<div class="row" style="justify-content:space-between"><h2>Retrieval Test · ${esc(p.qid)}</h2><button class="btn" data-close>닫기</button></div>
      <p class="note" style="margin:8px 0 12px">이 문항으로 생성할 때 같이 들어갈 레퍼런스예요. ${esc(label("weight", cfg.weight))} · 목업 유사도</p>
      ${refs.length ? `<div class="refs">${refs.map((r, i) => `<div style="text-align:center"><div class="thumb"><img src="${A.img.src(r)}" alt=""></div><small class="hint">${sim(i)}</small></div>`).join("")}</div>`
        : `<div class="empty" style="padding:24px"><b>세트에 레퍼런스가 없어요</b>실제 서버에서는 프로젝트 이미지 풀에서 찾아와요. 새 세트를 만들 때 레퍼런스를 넣으면 여기서 미리 볼 수 있어요.</div>`}
      <details style="margin-top:12px"><summary><b>제시문</b></summary><pre class="box">${esc(p.body)}</pre></details>`, { wide: true });
  }

  /* LLM Safety Check (목업): 서비스 비허용 연출 단어 · 표기 누출을 먼저 걸러 본다 */
  function safety(list) {
    const words = A.pgen?.D?.blocked?.words || {};
    const res = list.map(p => {
      const hit = Object.entries(words).filter(([w]) => p.body.includes(w)).map(([, l]) => l);
      const leak = (p.body.match(/(?<![A-Za-z])L[1-5](?!\d)|Ⓒ|Ⓤ|★/g) || []);
      return { p, issues: [...new Set(hit)].map(x => "비허용 연출: " + x).concat(leak.length ? ["표기 누출: " + [...new Set(leak)].join(", ")] : []) };
    });
    const bad = res.filter(r => r.issues.length);
    A.modal(`<div class="row" style="justify-content:space-between"><h2>LLM Safety Check</h2><button class="btn" data-close>닫기</button></div>
      <div class="stats" style="margin:12px 0"><div class="st"><div class="k">검사</div><div class="v">${res.length}</div></div><div class="st"><div class="k">통과</div><div class="v">${res.length - bad.length}</div></div><div class="st"><div class="k">걸림</div><div class="v">${bad.length}</div></div></div>
      ${bad.length ? `<table class="tb"><thead><tr><th style="width:70px">ID</th><th>걸린 이유</th></tr></thead><tbody>${bad.map(r => `<tr><td><b>${esc(r.p.qid)}</b></td><td>${r.issues.map(esc).join("<br>")}</td></tr>`).join("")}</tbody></table>` : `<div class="saved">모두 통과했어요.</div>`}
      <p class="note" style="margin-top:12px">목업이라 단어 목록으로만 봐요. 실제 서버에서는 LLM이 문장 전체를 보고 판단해요.</p>`);
  }

  /* ---------------- 결과 목록 탭 ---------------- */
  function resultsTab(set, round, prompts, chars, u) {
    const rep = set.repeat || 1;
    A.$("#gBody").innerHTML = `
      <div class="row" style="margin-bottom:14px;flex-wrap:wrap">
        <div class="seg" id="rFilter">${[["all", "전체"], ["done", "완료"], ["failed", "실패"], ["wait", "대기·생성 중"]].map(([k, n]) => `<button data-v="${k}" class="${u.filter === k ? "on" : ""}">${n}</button>`).join("")}</div>
        ${chars.length > 1 ? `<select class="in" id="rChar" style="width:150px"><option value="">캐릭터 전체</option>${chars.map(c => `<option ${u.char === c ? "selected" : ""}>${esc(c)}</option>`).join("")}</select>` : ""}
        <span style="flex:1"></span>
        <button class="btn" id="rMeta">${I.cloud}<span>모델/시간 일괄 조회</span></button>
        <button class="btn" id="rReload">${I.reload}<span>새로고침</span></button>
        <button class="btn" id="gRetry">실패만 재시도</button>
        <button class="btn" id="gFolder" title="파일명에 Q01 같은 문항 ID가 들어 있으면 자동으로 맞춰 넣어요">결과 이미지 폴더 연결</button>
        <button class="btn pri" id="gNext">다음: 이미지 평가 →</button></div>
      <div class="stats" id="gStats"></div><div id="gGrid"></div><div id="gPager" class="pager"></div>`;
    const list = () => {
      const all = A.q.images(round.id).filter(i => { const p = A.S.prompts[i.promptId]; return p && (!u.char || p.character === u.char); });
      return all.filter(i => u.filter === "all" || (u.filter === "wait" ? ["queued", "running"].includes(i.status) : i.status === u.filter));
    };
    const draw = () => {
      const imgs = A.q.images(round.id); const c = k => imgs.filter(i => i.status === k).length;
      A.$("#gStats").innerHTML = [["완료", c("done")], ["생성 중 · 대기", c("running") + c("queued")], ["실패", c("failed")], ["전체", `${imgs.length}<small> / ${prompts.length * rep}</small>`]].map(([k, v]) => `<div class="st"><div class="k">${k}</div><div class="v">${v}</div></div>`).join("");
      const L = list(); const pages = Math.max(1, Math.ceil(L.length / PAGE)); u.page = Math.min(u.page, pages);
      const slice = L.slice((u.page - 1) * PAGE, u.page * PAGE);
      A.$("#gGrid").innerHTML = slice.length ? `<div class="rgrid">${slice.map(im => card(set, round, im, rep)).join("")}</div>`
        : `<div class="empty"><b>${imgs.length ? "이 조건에 맞는 이미지가 없어요" : "아직 생성하지 않았어요"}</b>${imgs.length ? "" : "'생성' 탭에서 이미지 생성을 누르거나 결과 이미지 폴더를 연결해 주세요."}</div>`;
      A.$("#gPager").innerHTML = pages > 1 ? `<button class="pg" data-pg="${u.page - 1}" ${u.page === 1 ? "disabled" : ""}>‹</button>${Array.from({ length: pages }, (_, i) => i + 1).map(n => `<button class="pg${n === u.page ? " on" : ""}" data-pg="${n}">${n}</button>`).join("")}<button class="pg" data-pg="${u.page + 1}" ${u.page === pages ? "disabled" : ""}>›</button>` : "";
      A.$("#gRetry").disabled = !c("failed") || A.gen.running;
      bindCards(set, round, draw);
      A.$$("[data-pg]").forEach(b => b.onclick = () => { u.page = +b.dataset.pg; draw(); window.scrollTo(0, A.$("#gStats").offsetTop - 80); });
    };
    A.views.generate._tick = draw; draw();
    A.$$("#rFilter button").forEach(b => b.onclick = () => { u.filter = b.dataset.v; u.page = 1; A.$$("#rFilter button").forEach(x => x.classList.toggle("on", x === b)); draw(); });
    const rc = A.$("#rChar"); if (rc) rc.onchange = () => { u.char = rc.value; u.page = 1; draw(); };
    A.$("#rMeta").onclick = () => { A.toast("모델·생성 시간을 다시 불러왔어요 (목업)"); draw(); };
    A.$("#rReload").onclick = () => draw();
    A.$("#gRetry").onclick = async () => { await A.gen.queue(A.q.images(round.id).filter(i => i.status === "failed")); A.gen.start(set, round); };
    A.$("#gNext").onclick = () => A.go(`/sets/${set.id}/review`);
    A.$("#gFolder").onclick = () => folder(set, round).then(draw);
  }

  const when = t => { const d = new Date(t); const h = d.getHours(); return `${String(d.getMonth() + 1).padStart(2, "0")}. ${String(d.getDate()).padStart(2, "0")}. ${h < 12 ? "오전" : "오후"} ${String(h % 12 || 12).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
  function card(set, round, im, rep) {
    const p = A.S.prompts[im.promptId];
    const title = `${esc(p.qid)}${rep > 1 ? `<small> · ${im.rep}</small>` : ""}${p.character && A.multiChar(set) ? ` · ${esc(p.character)}` : ""}`;
    return `<div class="rcard st-${im.status}" data-id="${im.id}">
      <div class="im">${im.status === "idle" ? `<div class="ph">미생성</div>` : `<img src="${A.img.of(im)}" alt="" loading="lazy">`}${im.status !== "done" ? `<span class="badge">${ST[im.status]}</span>` : ""}</div>
      <div class="body"><div class="ops"><button class="ib" data-open title="채점 화면에서 열기" ${im.status === "done" ? "" : "disabled"}>${I.right}</button><button class="ib" data-more title="더보기">${I.more}</button></div><b class="ttl">${title}</b>
        <div class="row" style="gap:4px;margin-top:4px"><span class="atag">${esc(im.model || A.genCfg(round, p.type).model)}</span><span class="atag${p.type === "profile" ? " g" : ""}">${A.typeName(p.type)}</span>${A.S.scores[im.id] ? `<span class="atag g">채점됨</span>` : ""}</div>
        <div class="foot"><span class="hint">${im.status === "idle" ? "–" : when(im.updatedAt)}</span>
          <span class="lk"><button class="up" data-like title="좋아요 (빠른 반응, 채점과 별개)">${I.like} ${im.like || 0}</button><button class="dn" data-dislike title="별로예요 (빠른 반응, 채점과 별개)">${I.dislike} ${im.dislike || 0}</button></span></div></div>
</div>`;
  }
  function bindCards(set, round, draw) {
    A.$$(".rcard").forEach(c => {
      const im = A.S.images[c.dataset.id];
      const img = A.$(".im img", c); if (img) img.onclick = () => A.zoom(img.src);
      A.$("[data-open]", c).onclick = () => A.go(`/sets/${set.id}/review/${im.id}`);
      A.$("[data-like]", c).onclick = async () => { im.like = (im.like || 0) + 1; await A.db.put("images", im); draw(); };
      A.$("[data-dislike]", c).onclick = async () => { im.dislike = (im.dislike || 0) + 1; await A.db.put("images", im); draw(); };
      A.$("[data-more]", c).onclick = e => {
        e.stopPropagation(); A.$$(".dmenu").forEach(n => n.remove());
        const m = document.createElement("div"); m.className = "dmenu";
        const busy = im.status === "running" || im.status === "queued";
        m.innerHTML = `<button data-a="regen" ${busy ? "disabled" : ""}>재생성</button><button data-a="log">생성 로그</button><button data-a="zoom" ${im.status === "done" ? "" : "disabled"}>크게 보기</button><button data-a="dl" ${im.blobId ? "" : "disabled"}>이미지 다운로드</button>`;
        c.appendChild(m);
        const close = ev => { if (!m.contains(ev.target)) { m.remove(); document.removeEventListener("mousedown", close); } };
        setTimeout(() => document.addEventListener("mousedown", close));
        A.$$("button", m).forEach(b => b.onclick = async () => {
          m.remove(); const a = b.dataset.a;
          if (a === "regen") regen(set, round, im);
          if (a === "log") logModal(im);
          if (a === "zoom") A.zoom(A.img.of(im));
          if (a === "dl") { const s = A.img.of(im); const l = document.createElement("a"); l.href = s; l.download = im.fileName || `${A.S.prompts[im.promptId].qid}_${im.rep}.png`; l.click(); }
        });
      };
    });
  }

  /* 재생성: 이전 결과·점수는 history에 남기고 대기로 */
  function archive(im) {
    const s = A.S.scores[im.id];
    (im.history ||= []).push({ at: Date.now(), blobId: im.blobId, fileName: im.fileName, log: im.log, score: s || null });
    if (s) A.db.del("scores", im.id);
  }
  async function regen(set, round, im) {
    if (A.S.scores[im.id] && !confirm("이미 채점한 이미지예요. 다시 생성하면 점수는 이력으로 옮겨져요. 계속할까요?")) return;
    archive(im); await A.gen.queue([im]); A.gen.start(set, round);
  }
  function logModal(im) {
    const p = A.S.prompts[im.promptId];
    A.modal(`<div class="row" style="justify-content:space-between"><h2>${esc(p.qid)}${im.rep > 1 ? " · " + im.rep : ""} 생성 로그</h2><button class="btn" data-close>닫기</button></div>
      <div class="two" style="margin-top:12px"><div class="eimg"><img src="${A.img.of(im)}" alt=""></div>
      <div><dl class="dl"><dt>상태</dt><dd>${ST[im.status]}</dd><dt>모델</dt><dd>${esc(im.model || "–")}</dd><dt>파일</dt><dd>${esc(im.fileName || "–")}</dd><dt>갱신</dt><dd>${A.dt(im.updatedAt)}</dd><dt>이력</dt><dd>${im.history?.length || 0}건</dd></dl>
      <b>실행 로그</b><pre class="box mono">${esc(im.log || "(없음)")}</pre>
      <details style="margin-top:12px"><summary><b>제시문</b></summary><pre class="box">${esc(p.body)}</pre></details></div></div>`, { wide: true });
  }
  A.views.generate = { render };
})(window.App);
