/* S3 ① 이미지 프롬프트 등록 — 프롬프트 대기열 검토/수정 · 새 대기열 추가(일괄 / 1개 개별) · 엑셀 올리기(아이콘) */
(function (A) {
  const { esc } = A;
  const clamp = (s, n = 2) => `<span class="clamp" style="-webkit-line-clamp:${n}">${esc(s)}</span>`;
  const ICON_XLS = `<svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden="true"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6zm4 18H6V4h7v5h5v11zM8 15.010l1.41 1.41L11 14.840V19h2v-4.160l1.59 1.59L16 15.010 12.010 11 8 15.010z"/></svg>`;

  function render(set, rest = []) {
    if (rest[0] === "gen") return A.views.promptGen.render(set);
    const prompts = A.q.prompts(set.id), multiChar = new Set(prompts.map(p => p.character)).size > 1;
    const src = set.source;
    const prof = prompts.filter(p => p.type === "profile").length;
    const ox = set.oxCols || [];   // 사용자가 추가한 O/X 열: [{ id, text }] · 값은 prompt.ox[id] = "O" | "X"
    const cols = 5 + ox.length + (multiChar ? 1 : 0);
    A.V().innerHTML = A.setHead(set, "prompts") + `
    ${src ? `<div class="banner"><b>${esc(src.formatName || "")}</b>${src.fileName ? ` · ${esc(src.fileName)}` : ""} · 프롬프트 ${prompts.length}개 (프로필 ${prof} · 스냅샷 ${prompts.length - prof}) × 반복 ${set.repeat || 1}
      ${prompts.some(p => p.hidden) ? ` · <span title="축·레벨 등 테스트 정보. 블라인드를 지키려고 채점 화면에는 보여주지 않아요.">숨김 정보 있음 🔒</span>` : ""}${prompts.some(p => p.guard) ? ` · 가드 행 ${prompts.filter(p => p.guard).length}개` : ""}</div>` : ""}
    <div class="row" style="margin-bottom:14px"><button class="btn pri" id="mkP">+ 이미지 생성 프롬프트 만들기</button></div>
    <div class="bar"><b>프롬프트 대기열 ${prompts.length}개</b><span style="flex:1"></span><button class="btn icon" id="xls" title="엑셀 올리기" aria-label="엑셀 올리기">${ICON_XLS}</button>${prompts.length ? `<button class="btn pri" id="next">다음: 이미지 생성 →</button>` : ""}</div>
    <table class="tb ptb" style="margin-bottom:10px"><thead><tr><th style="width:64px">ID</th>${multiChar ? "<th style='width:90px'>캐릭터</th>" : ""}<th style="width:72px">유형</th><th>입력 프롬프트</th><th style="width:${ox.length ? 20 : 28}%">확인할 지점</th>${ox.map(c => `<th class="oxh" title="${esc(c.text)}"><span>${esc(c.text)}</span><button class="oxdel" data-oxdel="${c.id}" title="열 삭제" aria-label="열 삭제">×</button></th>`).join("")}<th class="oxadd"><button id="addCol" title="O/X 열 추가" aria-label="O/X 열 추가">+</button></th></tr></thead>
      <tbody>${prompts.length ? prompts.map(p => `<tr data-id="${p.id}" class="clickable"><td><b>${esc(p.qid)}</b></td>${multiChar ? `<td>${esc(p.character)}</td>` : ""}<td><span class="chip${p.type === "profile" ? " g" : ""}">${A.typeName(p.type)}</span></td>
        <td>${clamp(p.body)}</td><td>${p.guard ? `<span class="guard">※ 가드</span> ` : ""}${clamp(p.checkPoint)}</td>${ox.map(c => { const v = p.ox?.[c.id] || ""; return `<td class="oxc"><button class="oxv${v ? " " + v.toLowerCase() : ""}" data-ox="${c.id}" title="눌러서 O / X 바꾸기">${v || "–"}</button></td>`; }).join("")}<td></td></tr>`).join("")
        : `<tr><td colspan="${cols}" class="qempty">프롬프트 대기열이 비어 있어요. 아래 '새 대기열 추가'로 프롬프트를 넣어 주세요.</td></tr>`}</tbody></table>
    <button class="addq" id="addQ">+ 새 대기열 추가</button>`;
    A.bindSetHead(set);

    A.$("#xls").onclick = () => xlsModal(set, prompts);
    A.$("#addQ").onclick = A.$("#mkP").onclick = () => addChooser(set);
    const nx = A.$("#next"); if (nx) nx.onclick = () => A.go(`/sets/${set.id}/generate`);
    A.$$("tr[data-id]").forEach(tr => tr.onclick = () => edit(set, A.S.prompts[tr.dataset.id]));
    /* O/X 열: 칸을 누르면 – → O → X → – 로 바뀐다. 행 수정 창은 열지 않는다 */
    A.$$("[data-ox]").forEach(b => b.onclick = async e => {
      e.stopPropagation();
      const p = A.S.prompts[b.closest("tr").dataset.id], id = b.dataset.ox;
      const v = { "": "O", O: "X", X: "" }[p.ox?.[id] || ""];
      p.ox = { ...(p.ox || {}) }; if (v) p.ox[id] = v; else delete p.ox[id];
      await A.db.put("prompts", p);
      b.textContent = v || "–"; b.className = "oxv" + (v ? " " + v.toLowerCase() : "");
    });
    A.$("#addCol").onclick = () => colModal(set);
    A.$$("[data-oxdel]").forEach(b => b.onclick = async () => {
      const c = ox.find(x => x.id === b.dataset.oxdel);
      if (!confirm(`'${c.text}' 열과 이 열에 표시한 O/X를 지울까요?`)) return;
      set.oxCols = ox.filter(x => x !== c); await A.db.put("sets", set);
      for (const p of prompts) if (p.ox && c.id in p.ox) { delete p.ox[c.id]; await A.db.put("prompts", p); }
      A.render();
    });
  }

  /* 열 추가: O/X만 표시하는 열. 제목은 짧은 문장(50자 이내) */
  const COL_MAX = 50;
  function colModal(set) {
    const ov = A.modal(`<div class="row" style="justify-content:space-between"><h2>O/X 열 추가</h2><button class="btn" data-close>닫기</button></div>
      <p class="sub">O 또는 X만 표시하는 열을 추가해요. 확인할 내용을 짧은 문장으로 적어 주세요.</p>
      <div class="form" style="grid-template-columns:1fr">
        <div class="f"><label>열 제목<i>*</i></label><input class="in" id="colText" maxlength="${COL_MAX}" placeholder="예: GPT 그림체가 심하게 반영됐는가?"><span class="hint" id="colCnt">0 / ${COL_MAX}자</span></div>
        <div class="f"><div class="row"><button class="btn pri" id="colSave" disabled>추가</button></div></div>
      </div>`);
    ov.firstElementChild.style.maxWidth = "560px";
    const inp = A.$("#colText", ov), save = A.$("#colSave", ov);
    const text = () => inp.value.replace(/\s+/g, " ").trim();
    inp.focus();
    inp.oninput = () => { if (inp.value.length > COL_MAX) inp.value = inp.value.slice(0, COL_MAX); A.$("#colCnt", ov).textContent = `${inp.value.length} / ${COL_MAX}자`; save.disabled = !text(); };
    const go = async () => {
      const t = text(); if (!t) return;
      if ((set.oxCols || []).some(c => c.text === t)) { A.toast("같은 제목의 열이 이미 있어요"); return; }
      set.oxCols = [...(set.oxCols || []), { id: A.uid(), text: t }]; await A.db.put("sets", set);
      ov.remove(); A.toast("열을 추가했어요"); A.render();
    };
    save.onclick = go; inp.onkeydown = e => { if (e.key === "Enter" && !e.isComposing) go(); };
  }

  /* 새 대기열 추가: 일괄 추가(프롬프트 만들기 화면) / 1개 개별 추가(프롬프트 하나 입력 창) */
  function addChooser(set) {
    const ov = A.modal(`<div class="row" style="justify-content:space-between"><h2>새 대기열 추가</h2><button class="btn" data-close>닫기</button></div>
      <p class="sub">프롬프트를 어떻게 추가할지 골라 주세요.</p>
      <div class="choose"><button id="cBulk"><b>일괄 추가</b><span>이미지 유형과 개수를 정하면 프롬프트를 한꺼번에 만들어 대기열에 넣어요.</span></button>
        <button id="cOne"><b>1개 개별 추가</b><span>프롬프트 하나를 직접 써서 대기열에 넣어요.</span></button></div>`);
    ov.firstElementChild.style.maxWidth = "600px";
    A.$("#cBulk", ov).onclick = () => { ov.remove(); A.go(`/sets/${set.id}/prompts/gen`); };
    A.$("#cOne", ov).onclick = () => { ov.remove(); edit(set, null); };
  }

  /* 엑셀 올리기 (+ 직접 붙여넣기) */
  function xlsModal(set, prompts) {
    const ov = A.modal(`<div class="row" style="justify-content:space-between"><h2>엑셀 올리기</h2><button class="btn" data-close>닫기</button></div>
      <div class="form" style="grid-template-columns:1fr;margin-top:14px">
      <div class="f"><label>엑셀 파일</label>
        <div class="drop" id="dx"><span class="msg">qa-set-gen · instruction-qa-gen 채점지, 또는 'ID / 유형 / 제시문' 열이 있는 표. 끌어다 놓거나 <button class="btn" id="pick">파일 선택</button></span>
          <label class="row" style="font-size:13px;color:var(--muted)"><input type="checkbox" id="withScores" checked> 엑셀에 점수가 있으면 같이 가져오기 <span class="hint">(끄면 같은 시험지로 새로 채점)</span></label>
          <div id="xstat" class="saved"></div></div></div>
      <div class="f"><label>직접 붙여넣기</label>
        <textarea class="in log" id="paste" placeholder="한 줄에 하나: Q01 | 스냅샷 | 입력 프롬프트&#10;여러 줄 입력 프롬프트는 다음 줄에 이어서 쓰면 돼요.&#10;엑셀에서 ID·유형·입력 프롬프트 세 칸을 복사해 붙여넣어도 돼요." style="min-height:110px"></textarea>
        <div class="row"><button class="btn" id="pasteGo">붙여넣은 내용으로 대기열 만들기</button></div></div>
      </div>`);
    ov.firstElementChild.style.maxWidth = "720px";
    const doImport = async parsed => {
      const r = A.q.curRound(set); const scored = r ? A.q.images(r.id).filter(i => A.S.scores[i.id]).length : 0;
      if (prompts.length && !confirm(`지금 프롬프트 ${prompts.length}개${scored ? `와 점수 ${scored}건` : ""}을 지우고 새로 가져올까요?`)) return;
      const res = await A.importer.apply(set, parsed, { withScores: A.$("#withScores", ov).checked });
      ov.remove(); A.toast(`프롬프트 ${res.prompts}개${res.scores ? ` · 점수 ${res.scores}건` : ""} 가져왔어요`); A.render();
    };
    const fromFile = async f => {
      const st = A.$("#xstat", ov); st.textContent = "읽는 중…";
      try { const parsed = await A.importer.parseFile(f); const s = A.importer.summary(parsed); st.textContent = `${parsed.formatName} · 프롬프트 ${s.total}개 · 점수 ${s.scored}건`; await doImport(parsed); }
      catch (e) { console.error(e); st.textContent = "읽지 못했어요: " + e.message; st.style.color = "var(--warn)"; }
    };
    const z = A.$("#dx", ov);
    z.ondragover = e => { e.preventDefault(); z.classList.add("over"); }; z.ondragleave = () => z.classList.remove("over");
    z.ondrop = e => { e.preventDefault(); z.classList.remove("over"); const f = e.dataTransfer.files[0]; if (f) fromFile(f); };
    A.$("#pick", ov).onclick = async e => { e.preventDefault(); const [f] = await A.pickFiles({ accept: ".xlsx,.xls,.csv", multiple: false }); if (f) fromFile(f); };
    A.$("#pasteGo", ov).onclick = async () => { try { await doImport(A.importer.parseText(A.$("#paste", ov).value)); } catch (e) { A.toast(e.message); } };
  }

  function edit(set, p) {
    const isNew = !p; const all = A.q.prompts(set.id);
    /* ID는 쓰지 않고 자동으로 붙는다: 지금 대기열에서 가장 큰 번호 다음 */
    const nextNo = all.reduce((m, x) => Math.max(m, parseInt(String(x.qid).replace(/\D/g, ""), 10) || 0), all.length) + 1;
    const g = A.q.ip(A.q.ipKey(set)), picked = set.characters || [];
    const pool = [...new Set([...(g ? A.views.sets.ipChars(g) : []), ...picked])];
    p = p ? { ...p } : { id: A.uid(), setId: set.id, order: all.reduce((m, x) => Math.max(m, x.order ?? 0), -1) + 1, qid: "Q" + String(nextNo).padStart(2, "0"), type: "snapshot", character: set.characters?.[0] || "", body: "", checkPoint: "", criteria: "", guard: false, checks: [], hidden: null };
    const ov = A.modal(`<div class="row" style="justify-content:space-between"><h2>${isNew ? "1개 개별 추가" : "프롬프트 수정 · " + esc(p.qid)}</h2><button class="btn" data-close>닫기</button></div>
      <div class="form" style="margin-top:14px">
        <div class="f full"><label>유형</label><div class="seg" id="et"><button data-t="profile" class="${p.type === "profile" ? "on" : ""}">Cover</button><button data-t="snapshot" class="${p.type === "snapshot" ? "on" : ""}">Snapshot</button></div></div>
        <div class="f full"><label>등장인물</label><div class="castro"><div class="row names">${pool.length ? pool.map(n => `<button class="chip pick${picked.includes(n) ? " on" : ""}" aria-pressed="${picked.includes(n)}" disabled>${esc(n)}</button>`).join("") : `<span class="hint">이 IP에 등록된 캐릭터가 없어요.</span>`}</div><button class="btn icon" id="ecast" title="등장인물 수정" aria-label="등장인물 수정">${A.views.promptGen.ICON_EDIT}</button></div></div>
        <div class="f full"><label>입력 프롬프트<i>*</i></label><textarea class="in" id="eb" style="min-height:150px">${esc(p.body)}</textarea></div>
        <div class="f"><label>확인할 지점</label><textarea class="in" id="ek">${esc(p.checkPoint)}</textarea></div>
        <div class="f"><label>판별 기준</label><textarea class="in" id="er">${esc(p.criteria)}</textarea></div>
        <div class="f full row">${isNew ? "" : `<button class="btn danger" id="edel">삭제</button>`}<span style="flex:1"></span><button class="btn pri" id="esave">저장</button></div>
      </div>`, { wide: true });
    A.$$("#et button", ov).forEach(b => b.onclick = () => { p.type = b.dataset.t; A.$$("#et button", ov).forEach(x => x.classList.toggle("on", x === b)); });
    /* 등장인물은 세트에서 정한다: 일괄 제작의 '등장인물 수정'과 같은 선택 창으로 보낸다 */
    A.$("#ecast", ov).onclick = () => { ov.remove(); A.views.promptGen.askCastEdit(set, g, `/sets/${set.id}/prompts`); };
    A.$("#esave", ov).onclick = async () => {
      p.body = A.$("#eb", ov).value; p.checkPoint = A.$("#ek", ov).value; p.criteria = A.$("#er", ov).value;
      if (!p.body.trim()) { A.toast("입력 프롬프트를 넣어 주세요"); return; }
      await A.db.put("prompts", p); ov.remove(); A.toast("저장됨"); A.render();
    };
    const d = A.$("#edel", ov); if (d) d.onclick = async () => {
      if (!confirm("이 프롬프트와 이 프롬프트의 이미지·점수를 지울까요?")) return;
      const ids = A.db.list("images", i => i.promptId === p.id).map(i => i.id);
      for (const id of ids) { await A.db.del("images", id); await A.db.del("scores", id); }
      await A.db.del("prompts", p.id); ov.remove(); A.render();
    };
  }
  A.views.prompts = { render };
})(window.App);
