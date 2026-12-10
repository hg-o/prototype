/* ① 이미지 프롬프트 등록 › 프롬프트 일괄 제작
   IP 정보(읽기 전용) → 등장인물(읽기 전용) → 일괄 생성 설정(이미지 유형 · 개수) → 대기열에 등록
   프롬프트 내용은 qa-set-gen 방식(축 × 강도 배정 + 규칙 기반 초안)으로 만든다 */
(function (A) {
  const { esc } = A;
  const ST = {};   // setId → 일괄 생성 설정(메모리)
  const MAX = 200;
  const KINDS = [["cover", "Cover"], ["snapshot", "Snapshot"], ["half", "반반"]];
  const CLASS_OF = { 현대판타지: "현대초자연", 로맨스판타지: "역사이세계", 판타지: "역사이세계", 이세계: "역사이세계" };
  const ICON_EDIT = `<svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden="true"><path d="M3 17.25V21h3.75L17.81 9.940l-3.75-3.75L3 17.25zM20.71 7.040a1 1 0 000-1.41l-2.340-2.340a1 1 0 00-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>`;
  /* 여러 장이 겹쳐 쌓인 모양 + 더하기: 한꺼번에 만들어 대기열에 넣는다 */
  const ICON_BULK = `<svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden="true"><path d="M4 6H2v14a2 2 0 002 2h14v-2H4V6zm16-4H8a2 2 0 00-2 2v12a2 2 0 002 2h12a2 2 0 002-2V4a2 2 0 00-2-2zm-1 9h-4v4h-2v-4H9V9h4V5h2v4h4v2z"/></svg>`;
  const genPath = set => `/sets/${set.id}/prompts/gen`;

  function render(set) {
    const s = ST[set.id] ||= { kind: "half", count: "10" };
    const g = A.q.ip(A.q.ipKey(set)), rec = g?.rec;
    const picked = set.characters || [];
    const pool = [...new Set([...(g ? A.views.sets.ipChars(g) : []), ...picked])];   // 예전 세트에만 있는 이름도 남긴다
    const ro = (label, v, cls = "") => `<div class="f ${cls}"><label>${label}</label><input class="in" value="${esc(v || "")}" placeholder="–" disabled></div>`;
    A.V().innerHTML = A.setHead(set, "prompts") + `
    <div class="row" style="margin-bottom:14px"><button class="btn" id="back">← 프롬프트 대기열</button><h2 style="margin:0;font-size:17px">프롬프트 일괄 제작</h2></div>

    <div class="ch pgbox"><div class="gh"><h4>IP 정보</h4><button class="btn icon" id="gEditIp" title="IP 정보 수정" aria-label="IP 정보 수정">${ICON_EDIT}</button></div>
      <div class="ginfo">${ro("IP 이름", A.ipLabel(A.q.ipKey(set)))}${ro("Target", rec?.target)}${ro("Genre", rec?.genre)}${ro("Age", rec?.age)}
        <div class="f full"><label>IP 설명</label><textarea class="in" rows="3" placeholder="–" disabled>${esc(rec?.desc || "")}</textarea></div></div></div>

    <div class="ch pgbox"><div class="gh"><h4>등장인물</h4><button class="btn icon" id="gEditCast" title="등장인물 수정" aria-label="등장인물 수정">${ICON_EDIT}</button></div>
      ${pool.length ? `<div class="row names">${pool.map(n => `<button class="chip pick${picked.includes(n) ? " on" : ""}" aria-pressed="${picked.includes(n)}" disabled>${esc(n)}</button>`).join("")}</div>` : `<span class="hint">이 IP에 등록된 캐릭터가 없어요.</span>`}
      <div class="hint" style="margin-top:8px">${picked.length ? `이 세트에 선택된 인물 ${picked.length}명` : "이 세트에 선택된 인물이 없어요. 수정 아이콘을 눌러 인물을 골라 주세요."}</div></div>

    <div class="ch pgbox"><div class="gh"><h4>일괄 생성 설정</h4></div>
      <div class="form" style="grid-template-columns:1fr;max-width:none">
        <div class="f"><label>일괄 생성할 이미지 유형</label><div class="seg" id="gKind">${KINDS.map(([k, n]) => `<button data-v="${k}" class="${s.kind === k ? "on" : ""}">${n}</button>`).join("")}</div></div>
        <div class="f"><label>일괄 생성할 이미지 개수</label><input class="in" id="gCount" type="number" min="1" max="${MAX}" step="1" inputmode="numeric" value="${esc(s.count)}" placeholder="숫자 입력" style="width:160px"><span class="hint" id="gSplit"></span></div>
      </div></div>

    <button class="btn pri greg" id="gReg">${ICON_BULK}<span>일괄 생성 프롬프트를 대기열에 등록</span></button>`;
    A.bindSetHead(set);

    A.$("#back").onclick = () => A.go(`/sets/${set.id}/prompts`);
    A.$("#gEditIp").onclick = () => askIpEdit(set, g);
    A.$("#gEditCast").onclick = () => askCastEdit(set, g);
    const count = () => { const n = Number(s.count); return Number.isInteger(n) && n >= 1 && n <= MAX ? n : 0; };
    const sync = () => {
      const n = count(), nc = coverCount(s.kind, n);
      A.$("#gSplit").textContent = !String(s.count).trim() ? "" : !n ? `1 ~ ${MAX} 사이의 정수를 넣어 주세요.` : `Cover ${nc}개 · Snapshot ${n - nc}개`;
      A.$("#gReg").disabled = !n || !picked.length;
    };
    A.$$("#gKind button").forEach(b => b.onclick = () => { s.kind = b.dataset.v; A.$$("#gKind button").forEach(x => x.classList.toggle("on", x === b)); sync(); });
    A.$("#gCount").oninput = e => { s.count = e.target.value; sync(); };
    sync();
    A.$("#gReg").onclick = async e => {
      const n = count(); if (!n || !picked.length) return;
      A.$("#gReg").disabled = true;
      try { const added = await register(set, rec, s.kind, n); A.toast(`프롬프트 ${added}개를 대기열에 등록했어요`); A.go(`/sets/${set.id}/prompts`); }
      catch (err) { console.error(err); A.toast(err.message); A.$("#gReg").disabled = false; }
    };
  }
  const coverCount = (kind, n) => kind === "cover" ? n : kind === "snapshot" ? 0 : Math.ceil(n / 2);

  /* IP 정보 수정: IP 전체에 적용되는 값이라 한 번 물어본 뒤 IP 편집 창으로 보낸다 */
  function askIpEdit(set, g) {
    const ov = A.modal(`<p style="margin:4px 0 18px;font-size:15px;line-height:1.6">이 항목의 정보를 수정하기 위해서는 IP 전체에 적용되는 정보를 수정해야합니다. IP 정보 수정 창으로 이동하시겠습니까?</p>
      <div class="row" style="justify-content:flex-end"><button class="btn pri" id="qYes">예</button><button class="btn" id="qNo">아니오</button></div>`);
    ov.firstElementChild.style.maxWidth = "480px";
    A.$("#qNo", ov).onclick = () => ov.remove();
    A.$("#qYes", ov).onclick = () => { ov.remove(); if (g) A.views.sets.ipModal(g, genPath(set)); };
  }
  /* 등장인물 수정: 이 세트의 조합을 바꾸거나(세트 수정), 다른 조합으로 새 세트를 만든다 */
  function askCastEdit(set, g, back = genPath(set)) {
    const ov = A.modal(`<div class="row" style="justify-content:space-between"><h2>등장인물 수정</h2><button class="btn" data-close>닫기</button></div>
      <p class="sub">어떻게 수정할지 골라 주세요.</p>
      <div class="choose"><button id="cThis"><b>이 세트의 캐릭터 조합 수정</b><span>세트 수정 창에서 이 세트의 캐릭터를 다시 골라요.</span></button>
        <button id="cNew"><b>새 세트 생성</b><span>다른 캐릭터 조합으로 새 세트를 만들어요.</span></button></div>`);
    ov.firstElementChild.style.maxWidth = "600px";
    A.$("#cThis", ov).onclick = () => { ov.remove(); if (g) A.views.sets.setModal(set, g, () => A.go(back)); };
    A.$("#cNew", ov).onclick = () => { ov.remove(); A.views.sets.startNew(A.q.ipKey(set)); };
  }

  /* 유형·개수대로 프롬프트를 만들어 지금 대기열 뒤에 붙인다 (기존 프롬프트는 그대로) */
  async function register(set, rec, kind, n) {
    const names = set.characters || [];
    const r = A.pgen.D.roster.find(x => x.ip === set.ip) || null;   // 성별·원작 정보는 로스터에 있으면 가져온다
    const cast = names.map(name => ({ name, gender: r?.cast.find(c => c.name === name)?.gender || "남" }));
    const nc = coverCount(kind, n);
    const kinds = Array.from({ length: n }, (_, i) => i < nc ? "cover" : "snapshot");
    for (let i = kinds.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
    const all = A.q.prompts(set.id);
    const startNo = all.reduce((m, p) => Math.max(m, parseInt(String(p.qid).replace(/\D/g, ""), 10) || 0), all.length) + 1;
    const out = A.pgen.planKinds({
      ip: set.ip || "IP", code: r?.code || "", cast, person: 1, userLabel: "유저",
      originClass: r?.originClass || CLASS_OF[rec?.genre] || "현대", originGenre: r?.originGenre || rec?.genre || "",
      minor: rec?.age ? rec.age === "미성년" : !!r?.minor, size: "full", banNames: r?.ban || [], seed: 0,
    }, kinds, startNo);
    const texts = Object.fromEntries(out.items.map(it => [it.id, A.pgen.draft(it, out)]));
    const order0 = all.reduce((m, p) => Math.max(m, p.order ?? 0), -1) + 1;
    const list = A.pgen.toParsed(out, texts).prompts.map((p, i) => ({ id: A.uid(), setId: set.id, order: order0 + i, qid: p.qid, type: p.type, character: p.character, body: p.body, checkPoint: p.checkPoint, criteria: p.criteria, guard: false, checks: [], hidden: p.hidden }));
    await A.db.putMany("prompts", list);
    return list.length;
  }

  A.views.promptGen = { render, askCastEdit, ICON_EDIT };
})(window.App);
