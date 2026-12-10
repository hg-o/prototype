/* ① 프롬프트 등록 › 프롬프트 만들기 — qa-set-gen 스킬을 화면으로 옮김
   셋업(IP·캐스트·인칭·규모) → 배정(블라인드) → 제시문(자동 초안 / Claude 복사·붙여넣기) → 검사 → 세트에 적용 */
(function (A) {
  const { esc } = A;
  const ST = {};   // setId → 작업 상태(메모리)
  const CLASSES = ["현대", "현대초자연", "역사이세계", "SF"];

  function state(set) {
    if (ST[set.id]) return ST[set.id];
    const r = A.pgen.D.roster.find(x => x.ip === set.ip) || null;
    const s = ST[set.id] = { rosterIp: r ? r.ip : "", ip: set.ip || "", code: r?.code || "", originClass: r?.originClass || "현대", originGenre: r?.originGenre || "", minor: r?.minor || false,
      castPool: r ? r.cast.map(c => ({ ...c })) : [], picked: [], main: "", manualCast: (set.characters || []).map(n => n + ":남").join(", "),
      person: 1, size: "full", coverRatio: 0.25, seed: "", userLabel: "유저", banNames: r?.ban || [], note: r?.note || "", noPair: r?.noPair || null,
      out: null, texts: {}, showMap: false, mode: "auto" };
    if (r) { const want = (set.characters || []).filter(n => r.cast.some(c => c.name === n)); s.picked = (want.length ? want : r.cast.slice(0, Math.min(4, r.cast.length)).map(c => c.name)).slice(0, 4); s.main = s.picked[0]; }
    return s;
  }
  function castOf(s) {
    if (s.castPool.length) { const p = s.castPool.filter(c => s.picked.includes(c.name)); const m = p.find(c => c.name === s.main) || p[0]; return m ? [m, ...p.filter(c => c !== m)] : []; }
    return s.manualCast.split(",").map(x => x.trim()).filter(Boolean).map(x => { const [n, g] = x.split(":"); return { name: n.trim(), gender: (g || "").trim() === "여" ? "여" : "남" }; });
  }

  function render(set) {
    const s = state(set); const D = A.pgen.D; const cast = castOf(s);
    const pairWarn = s.noPair && s.noPair.every(n => cast.some(c => c.name === n));
    const issuesAll = s.out ? s.out.items.map(it => [it.id, A.pgen.validate(s.texts[it.id], s.banNames)]) : [];
    const bad = issuesAll.filter(([, v]) => v.length).length, filled = s.out ? s.out.items.filter(it => (s.texts[it.id] || "").trim()).length : 0;
    A.V().innerHTML = A.setHead(set, "prompts") + `
    <div class="row" style="margin-bottom:14px"><button class="btn" id="back">← 프롬프트 대기열</button><h2 style="margin:0;font-size:17px">프롬프트 만들기</h2><span class="chip">qa-set-gen 방식 · 축 정의 ${esc(D.version)}</span><span style="flex:1"></span><span class="saved">엑셀 없이 여기서 시험지를 바로 만들어요</span></div>

    <div class="ch" style="margin-bottom:18px"><h4>1. 셋업</h4>
      <div class="form" style="max-width:none">
        <div class="f"><label>IP<i>*</i></label><select class="in" id="gRoster"><option value="">직접 입력</option>${D.roster.map(r => `<option ${s.rosterIp === r.ip ? "selected" : ""}>${esc(r.ip)}</option>`).join("")}</select>
          ${s.rosterIp ? "" : `<input class="in" id="gIp" value="${esc(s.ip)}" placeholder="IP 이름" style="margin-top:6px">`}<span class="hint">로스터에 있는 IP는 캐스트·원작 정보가 자동으로 채워져요</span></div>
        <div class="f"><label>코드 · 원작 계열</label><div class="row"><input class="in" id="gCode" value="${esc(s.code)}" placeholder="예: GB" style="width:90px"><div class="seg" id="gClass">${CLASSES.map(c => `<button data-v="${c}" class="${s.originClass === c ? "on" : ""}">${c}</button>`).join("")}</div></div></div>
        <div class="f"><label>원작 장르 한 줄</label><input class="in" id="gGenre" value="${esc(s.originGenre)}" placeholder="예: 고교 농구 스포츠"></div>
        <div class="f"><label>미성년 IP</label><div class="seg" id="gMinor"><button data-v="1" class="${s.minor ? "on" : ""}">예</button><button data-v="0" class="${!s.minor ? "on" : ""}">아니오</button></div><span class="hint">예면 스킨십·외형 변형을 학원물 수준으로 제한해요</span></div>
        <div class="f full"><label>캐스트 (최대 4명 · 첫 번째가 메인)<i>*</i></label>
          ${s.castPool.length ? `<div class="tags" id="gCast">${s.castPool.map(c => `<button class="tg${s.picked.includes(c.name) ? " on" : ""}" data-n="${esc(c.name)}">${s.main === c.name ? "★ " : ""}${esc(c.name)} <small>${c.gender}</small></button>`).join("")}</div>
            <span class="hint">눌러서 넣고 빼요 · 넣은 사람을 한 번 더 누르면 메인(★)이 돼요 · 지금 ${cast.length}명: ${esc(cast.map(c => c.name).join(", ")) || "없음"}</span>`
          : `<input class="in" id="gManual" value="${esc(s.manualCast)}" placeholder="이름:성별, 이름:성별 (예: 한치오:남, 권미래:여)">`}
          ${s.note ? `<div class="kpoint" style="margin-top:6px"><b>로스터 메모</b> ${esc(s.note)}</div>` : ""}
          ${pairWarn ? `<div class="kpoint" style="border-color:var(--warn);color:var(--warn)">동시 출연 금지: ${esc(s.noPair.join("·"))} — 같은 인물이라 한 셋에 같이 넣지 않아요. 한 명을 빼 주세요.</div>` : ""}
          ${cast.length === 1 ? `<span class="hint">캐스트가 1명이라 인원·접촉 축 항목은 빠져요</span>` : ""}</div>
        <div class="f"><label>인칭</label><div class="seg" id="gPerson"><button data-v="1" class="${s.person === 1 ? "on" : ""}">1인칭 (유저가 대화에 포함)</button><button data-v="3" class="${s.person === 3 ? "on" : ""}">3인칭 (캐릭터끼리)</button></div></div>
        <div class="f"><label>규모</label><div class="seg" id="gSize"><button data-v="full" class="${s.size === "full" ? "on" : ""}">전체 (약 46개)</button><button data-v="lite" class="${s.size === "lite" ? "on" : ""}">축약 (약 25개)</button></div></div>
        <div class="f"><label>쓰면 안 되는 이름 (U 포지션)</label><input class="in" id="gBan" value="${esc(s.banNames.join(", "))}" placeholder="없으면 비워 두세요"><span class="hint">유저가 연기하는 캐릭터라 제시문 어디에도 쓰지 않아요 · 유저 대사는 '${esc(s.userLabel)}'로</span></div>
        <div class="f"><label>프로필 비율 · seed</label><div class="row"><input class="in" type="number" step=".05" min="0" max="1" id="gCover" value="${s.coverRatio}" style="width:90px"><input class="in" id="gSeed" value="${esc(s.seed)}" placeholder="비우면 무작위" style="width:140px"></div></div>
        <div class="f full"><div class="row"><button class="btn pri" id="gPlan">${s.out ? "다시 배정하기" : "배정하기"}</button><span class="saved">9개 축 × 강도를 대조군·스윕·복합·스트레스로 나눠요. 문항 순서는 섞여서 순서로 축을 알 수 없어요.</span></div></div>
      </div></div>

    ${s.out ? `
    <div class="ch" style="margin-bottom:18px"><h4>2. 배정 결과 <small>${esc(s.out.setId)}</small></h4>
      <div class="stats" style="margin-bottom:10px">${[["문항", s.out.items.length], ["프로필", s.out.items.filter(i => i.kind === "cover").length], ["스냅샷", s.out.items.filter(i => i.kind === "snapshot").length], ["빠진 항목", s.out.dropped.length]].map(([k, v]) => `<div class="st"><div class="k">${k}</div><div class="v">${v}</div></div>`).join("")}</div>
      <button class="btn sm" id="gMap">${s.showMap ? "배정 내용 숨기기" : "🔒 배정 내용 보기 (관리자)"}</button>
      ${s.showMap ? `<table class="tb" style="margin-top:10px"><thead><tr><th>ID</th><th>모드</th><th>타깃 축</th><th>유형</th><th>화면 인물</th>${A.pgen.D.order.map(k => `<th class="n">${esc(A.pgen.AXNAME(k))}</th>`).join("")}</tr></thead><tbody>${s.out.items.map(it => `<tr><td><b>${it.id}</b></td><td>${esc(it.map.mode)}</td><td>${esc(it.map.target)}</td><td>${it.kind === "cover" ? "프로필" : "스냅샷"}</td><td>${esc(it.map.cast)}</td>${A.pgen.D.order.map(k => { const v = it.map.levels[k]; return `<td class="n ${v !== 0 && v !== s.out.base[k] ? "good" : ""}">${v === 0 ? "–" : v}</td>`; }).join("")}</tr>`).join("")}</tbody></table>`
        : `<p class="note" style="margin:8px 0 0">채점자는 어떤 축·레벨을 테스트하는지 몰라야 해서 기본으로 숨겨 둬요. 세트에 적용하면 이 정보는 숨김 정보(QA_MAP)로 들어가고, ④ 결과 리포트의 축·레벨 표에 쓰여요.</p>`}
    </div>

    <div class="ch" style="margin-bottom:18px"><h4>3. 제시문 쓰기 <small>${filled} / ${s.out.items.length}개 작성 · 검사 걸림 ${bad}개</small></h4>
      <div class="subtabs" style="margin:6px 0 12px"><button class="${s.mode === "auto" ? "on" : ""}" data-m="auto">자동 초안</button><button class="${s.mode === "claude" ? "on" : ""}" data-m="claude">Claude에서 쓰기</button></div>
      ${s.mode === "auto" ? `<div class="row"><button class="btn pri" id="gDraft">${filled ? "빈 칸만 자동 초안 채우기" : "전체 자동 초안 쓰기"}</button>${filled ? `<button class="btn" id="gDraftAll">전체 다시 쓰기</button>` : ""}<span class="saved">규칙 기반 초안이에요. 실제 서버에서는 이 자리를 LLM이 format.md 규칙대로 써요. 고칠 곳은 아래에서 바로 고치면 돼요.</span></div>`
        : `<ol class="steps-ol"><li>아래 버튼으로 <b>지시문</b>(작성 규칙 + 배정 브리프)을 복사해서 Claude에 붙여넣어요. 브리프에는 축·레벨이 들어 있으니 채점자에게 보내지 마세요.</li><li>Claude가 준 JSON(<code>{"Q01": "…"}</code>)을 아래 칸에 붙여넣고 <b>결과 읽기</b>를 눌러요.</li></ol>
          <div class="row"><button class="btn pri" id="gCopy">지시문 복사</button><button class="btn" id="gDl">지시문 다운로드 (.txt)</button></div>
          <textarea class="in log" id="gPaste" placeholder='{"Q01": "【2026년 5월 1일 / 금요일 / 오후 2시 / … 】\\n…", "Q02": "…"}' style="min-height:110px;margin-top:10px"></textarea>
          <div class="row"><button class="btn" id="gRead">결과 읽기</button><span class="saved" id="gReadStat"></span></div>`}
      <table class="tb ptb" style="margin-top:14px"><thead><tr><th style="width:56px">ID</th><th style="width:72px">유형</th><th style="width:140px">화면 인물</th><th>제시문</th><th style="width:170px">검사</th></tr></thead><tbody>
        ${s.out.items.map(it => { const iss = issuesAll.find(x => x[0] === it.id)[1]; return `<tr><td><b>${it.id}</b></td><td><span class="chip${it.kind === "cover" ? " g" : ""}">${it.kind === "cover" ? "프로필" : "스냅샷"}</span></td><td>${esc(it.cast_on_screen.map(c => c.name).join(", "))}${it.user_in_dialogue ? `<br><small class="hint">+ 유저 대사</small>` : ""}</td>
          <td><textarea class="in gtext" data-q="${it.id}" style="min-height:${it.kind === "cover" ? 110 : 96}px;font-size:12.5px">${esc(s.texts[it.id] || "")}</textarea></td>
          <td id="iss-${it.id}">${(s.texts[it.id] || "").trim() ? (iss.length ? iss.map(x => `<div class="chip warnc" style="margin-bottom:4px;white-space:normal">${esc(x)}</div>`).join("") : `<span class="chip g">통과</span>`) : `<span class="saved">비어 있음</span>`}${s.mode === "auto" ? `<br><button class="btn sm" data-re="${it.id}" style="margin-top:6px">이 문항 다시 쓰기</button>` : ""}</td></tr>`; }).join("")}</tbody></table>
    </div>

    <div class="row" style="justify-content:flex-end"><span class="saved">${bad ? `검사에 걸린 ${bad}개를 고쳐야 적용할 수 있어요 · ` : ""}${filled < s.out.items.length ? `빈 제시문 ${s.out.items.length - filled}개 · ` : ""}적용하면 지금 문항을 바꾸고 숨김 정보까지 함께 저장해요</span>
      <button class="btn pri" id="gApply" ${bad || filled < s.out.items.length ? "disabled" : ""}>세트에 적용 (문항 ${s.out.items.length}개)</button></div>` : ""}`;
    A.bindSetHead(set);
    bind(set, s);
  }

  function bind(set, s) {
    const re = () => { const y = window.scrollY; render(set); window.scrollTo(0, y); };
    A.$("#back").onclick = () => A.go(`/sets/${set.id}/prompts`);
    A.$("#gRoster").onchange = e => {
      const r = A.pgen.D.roster.find(x => x.ip === e.target.value);
      Object.assign(s, r ? { rosterIp: r.ip, ip: r.ip, code: r.code, originClass: r.originClass, originGenre: r.originGenre, minor: r.minor, castPool: r.cast.map(c => ({ ...c })), picked: r.cast.slice(0, 4).map(c => c.name), main: r.cast[0].name, banNames: r.ban, note: r.note, noPair: r.noPair }
        : { rosterIp: "", castPool: [], picked: [], main: "", note: "", noPair: null, banNames: [] });
      s.out = null; s.texts = {}; re();
    };
    const val = (id, k, f = v => v) => { const el = A.$("#" + id); if (el) el.oninput = () => { s[k] = f(el.value); }; };
    val("gIp", "ip"); val("gCode", "code"); val("gGenre", "originGenre"); val("gManual", "manualCast"); val("gCover", "coverRatio", v => Math.max(0, Math.min(1, +v || 0)));
    val("gSeed", "seed"); val("gBan", "banNames", v => v.split(",").map(x => x.trim()).filter(Boolean));
    const seg = (id, k, f = v => v) => A.$$(`#${id} button`).forEach(b => b.onclick = () => { s[k] = f(b.dataset.v); re(); });
    seg("gClass", "originClass"); seg("gMinor", "minor", v => v === "1"); seg("gPerson", "person", Number); seg("gSize", "size");
    A.$$("#gCast .tg").forEach(b => b.onclick = () => {
      const n = b.dataset.n;
      if (!s.picked.includes(n)) { if (s.picked.length >= 4) { A.toast("캐스트는 최대 4명이에요"); return; } s.picked.push(n); if (!s.main) s.main = n; }
      else if (s.main !== n) s.main = n;
      else { s.picked = s.picked.filter(x => x !== n); s.main = s.picked[0] || ""; }
      re();
    });
    A.$("#gPlan").onclick = () => {
      const c = castOf(s);
      if (!(s.ip || s.rosterIp)) { A.toast("IP를 넣어 주세요"); return; }
      if (!c.length) { A.toast("캐스트를 한 명 이상 넣어 주세요"); return; }
      if (s.noPair && s.noPair.every(n => c.some(x => x.name === n))) { A.toast("동시 출연 금지 캐릭터가 같이 들어 있어요"); return; }
      if (s.out && Object.keys(s.texts).length && !confirm("다시 배정하면 지금 쓴 제시문이 지워져요. 계속할까요?")) return;
      try {
        s.out = A.pgen.plan({ ip: s.ip || s.rosterIp, code: s.code, cast: castOf(s), person: s.person, userLabel: s.userLabel, originClass: s.originClass, originGenre: s.originGenre, minor: s.minor, size: s.size, coverRatio: s.coverRatio, banNames: s.banNames, seed: parseInt(s.seed, 10) || 0 });
        s.texts = {}; s.showMap = false; A.toast(`${s.out.items.length}개 뽑았어요`); re();
      } catch (e) { A.toast(e.message); }
    };
    if (!s.out) return;
    A.$("#gMap").onclick = () => { s.showMap = !s.showMap; re(); };
    A.$$("[data-m]").forEach(b => b.onclick = () => { s.mode = b.dataset.m; re(); });
    const status = () => {
      const iss = s.out.items.map(it => [it, A.pgen.validate(s.texts[it.id], s.banNames)]);
      const bad = iss.filter(([it, v]) => (s.texts[it.id] || "").trim() && v.length).length, filled = s.out.items.filter(it => (s.texts[it.id] || "").trim()).length;
      const ap = A.$("#gApply"); if (ap) ap.disabled = !!bad || filled < s.out.items.length;
    };
    A.$$(".gtext").forEach(t => {
      t.oninput = () => { s.texts[t.dataset.q] = t.value; status(); };
      t.onchange = () => { const v = A.pgen.validate(t.value, s.banNames); A.$("#iss-" + t.dataset.q).innerHTML = t.value.trim() ? (v.length ? v.map(x => `<div class="chip warnc" style="margin-bottom:4px;white-space:normal">${esc(x)}</div>`).join("") : `<span class="chip g">통과</span>`) : `<span class="saved">비어 있음</span>`; status(); };
    });
    const fill = all => { s.out.items.forEach(it => { if (all || !(s.texts[it.id] || "").trim()) s.texts[it.id] = A.pgen.draft(it, s.out); }); re(); };
    const d1 = A.$("#gDraft"); if (d1) d1.onclick = () => fill(false);
    const d2 = A.$("#gDraftAll"); if (d2) d2.onclick = () => { if (confirm("고친 내용까지 모두 새 초안으로 바꿀까요?")) fill(true); };
    A.$$("[data-re]").forEach(b => b.onclick = () => { const it = s.out.items.find(x => x.id === b.dataset.re); it._salt = (it._salt || 0) + 1; s.texts[it.id] = A.pgen.draft(it, s.out, it._salt); re(); });
    const cp = A.$("#gCopy"); if (cp) cp.onclick = () => A.copy(A.pgen.claudeInstruction(s.out));
    const dl = A.$("#gDl"); if (dl) dl.onclick = () => A.download(`제시문지시_${s.out.setId}.txt`, A.pgen.claudeInstruction(s.out));
    const rd = A.$("#gRead"); if (rd) rd.onclick = () => {
      try { const j = A.pgen.parseClaude(A.$("#gPaste").value); const ids = new Set(s.out.items.map(i => i.id)); let n = 0; Object.entries(j).forEach(([k, v]) => { if (ids.has(k)) { s.texts[k] = v; n++; } }); A.toast(`${n}개 읽었어요${n < ids.size ? ` · 빠진 ${ids.size - n}개` : ""}`); re(); }
      catch (e) { A.$("#gReadStat").textContent = "JSON을 읽지 못했어요: " + e.message; A.$("#gReadStat").style.color = "var(--warn)"; }
    };
    const ap = A.$("#gApply"); if (ap) ap.onclick = async () => {
      const r = A.q.curRound(set); const has = A.q.prompts(set.id).length; const scored = r ? A.q.images(r.id).filter(i => A.S.scores[i.id]).length : 0;
      if (has && !confirm(`지금 문항 ${has}개${scored ? `와 점수 ${scored}건` : ""}을 지우고 만든 문항으로 바꿀까요?`)) return;
      const parsed = A.pgen.toParsed(s.out, s.texts);
      set.ip = s.ip || s.rosterIp; set.characters = s.out.opts.cast.map(c => c.name);
      const res = await A.importer.apply(set, parsed, { withScores: false });
      delete ST[set.id]; A.toast(`문항 ${res.prompts}개를 세트에 넣었어요`); A.go(`/sets/${set.id}/prompts`);
    };
  }
  A.views.promptGen = { render };
})(window.App);
