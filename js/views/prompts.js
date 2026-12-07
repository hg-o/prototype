/* S3 ① 프롬프트 — 엑셀 업로드 · 직접 붙여넣기 · 문항 검토/수정 */
(function (A) {
  const { esc } = A;
  const clamp = (s, n = 2) => `<span class="clamp" style="-webkit-line-clamp:${n}">${esc(s)}</span>`;

  function render(set, rest = []) {
    if (rest[0] === "gen") return A.views.promptGen.render(set);
    const prompts = A.q.prompts(set.id), multiChar = new Set(prompts.map(p => p.character)).size > 1;
    const src = set.source;
    const prof = prompts.filter(p => p.type === "profile").length;
    A.V().innerHTML = A.setHead(set, "prompts") + `
    <div class="genbox"><div><b>엑셀 없이 프롬프트 만들기</b><span>qa-set-gen 스킬처럼 IP·캐스트를 고르면 9개 축 × 강도를 배정하고, 제시문 초안까지 만들어요. Claude에 붙여넣어 쓰는 방식도 돼요.</span></div><button class="btn pri" id="toGen">프롬프트 만들기 →</button></div>
    <div class="two" style="grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);margin-bottom:20px">
      <div class="f"><label>엑셀 올리기</label>
        <div class="drop" id="dx"><span class="msg">qa-set-gen · instruction-qa-gen 채점지, 또는 'ID / 유형 / 제시문' 열이 있는 표. 끌어다 놓거나 <button class="btn" id="pick">파일 선택</button></span>
          <label class="row" style="font-size:13px;color:var(--muted)"><input type="checkbox" id="withScores" checked> 엑셀에 점수가 있으면 같이 가져오기 <span class="hint">(끄면 같은 시험지로 새로 채점)</span></label>
          <div id="xstat" class="saved"></div></div></div>
      <div class="f"><label>직접 붙여넣기</label>
        <textarea class="in log" id="paste" placeholder="한 줄에 하나: Q01 | 스냅샷 | 제시문&#10;여러 줄 제시문은 다음 줄에 이어서 쓰면 돼요.&#10;엑셀에서 ID·유형·제시문 세 칸을 복사해 붙여넣어도 돼요." style="min-height:110px"></textarea>
        <div class="row"><button class="btn" id="pasteGo">붙여넣은 내용으로 문항 만들기</button></div></div>
    </div>
    ${src ? `<div class="banner"><b>${esc(src.formatName || "")}</b>${src.fileName ? ` · ${esc(src.fileName)}` : ""} · 문항 ${prompts.length}개 (프로필 ${prof} · 스냅샷 ${prompts.length - prof}) × 반복 ${set.repeat || 1}
      ${prompts.some(p => p.hidden) ? ` · <span title="축·레벨 등 테스트 정보. 블라인드를 지키려고 채점 화면에는 보여주지 않아요.">숨김 정보 있음 🔒</span>` : ""}${prompts.some(p => p.guard) ? ` · 가드 행 ${prompts.filter(p => p.guard).length}개` : ""}</div>` : ""}
    <div class="bar"><b>문항 ${prompts.length}개</b><span style="flex:1"></span><button class="btn" id="addP">+ 문항 추가</button>${prompts.length ? `<button class="btn pri" id="next">다음: 생성 →</button>` : ""}</div>
    ${prompts.length ? `<table class="tb ptb"><thead><tr><th style="width:64px">ID</th>${multiChar ? "<th style='width:90px'>캐릭터</th>" : ""}<th style="width:72px">유형</th><th>제시문</th><th style="width:28%">확인할 지점</th><th style="width:56px">체크</th></tr></thead>
      <tbody>${prompts.map(p => `<tr data-id="${p.id}" class="clickable"><td><b>${esc(p.qid)}</b></td>${multiChar ? `<td>${esc(p.character)}</td>` : ""}<td><span class="chip${p.type === "profile" ? " g" : ""}">${A.typeName(p.type)}</span></td>
        <td>${clamp(p.body)}</td><td>${p.guard ? `<span class="guard">※ 가드</span> ` : ""}${clamp(p.checkPoint)}</td><td class="n">${p.checks?.length || "–"}</td></tr>`).join("")}</tbody></table>`
        : `<div class="empty"><b>아직 문항이 없어요</b>엑셀을 올리거나 직접 붙여넣어 주세요.</div>`}`;
    A.bindSetHead(set);

    const doImport = async parsed => {
      const r = A.q.curRound(set); const scored = r ? A.q.images(r.id).filter(i => A.S.scores[i.id]).length : 0;
      if (prompts.length && !confirm(`지금 문항 ${prompts.length}개${scored ? `와 점수 ${scored}건` : ""}을 지우고 새로 가져올까요?`)) return;
      const res = await A.importer.apply(set, parsed, { withScores: A.$("#withScores").checked });
      A.toast(`문항 ${res.prompts}개${res.scores ? ` · 점수 ${res.scores}건` : ""} 가져왔어요`); A.render();
    };
    const fromFile = async f => {
      const st = A.$("#xstat"); st.textContent = "읽는 중…";
      try { const parsed = await A.importer.parseFile(f); const s = A.importer.summary(parsed); st.textContent = `${parsed.formatName} · 문항 ${s.total}개 · 점수 ${s.scored}건`; await doImport(parsed); }
      catch (e) { console.error(e); st.textContent = "읽지 못했어요: " + e.message; st.style.color = "var(--warn)"; }
    };
    const z = A.$("#dx");
    z.ondragover = e => { e.preventDefault(); z.classList.add("over"); }; z.ondragleave = () => z.classList.remove("over");
    z.ondrop = e => { e.preventDefault(); z.classList.remove("over"); const f = e.dataTransfer.files[0]; if (f) fromFile(f); };
    A.$("#pick").onclick = async e => { e.preventDefault(); const [f] = await A.pickFiles({ accept: ".xlsx,.xls,.csv", multiple: false }); if (f) fromFile(f); };
    A.$("#pasteGo").onclick = async () => { try { await doImport(A.importer.parseText(A.$("#paste").value)); } catch (e) { A.toast(e.message); } };
    A.$("#addP").onclick = () => edit(set, null);
    A.$("#toGen").onclick = () => A.go(`/sets/${set.id}/prompts/gen`);
    const nx = A.$("#next"); if (nx) nx.onclick = () => A.go(`/sets/${set.id}/generate`);
    A.$$("tr[data-id]").forEach(tr => tr.onclick = () => edit(set, A.S.prompts[tr.dataset.id]));
  }

  function edit(set, p) {
    const isNew = !p; const all = A.q.prompts(set.id);
    p = p ? { ...p } : { id: A.uid(), setId: set.id, order: all.length, qid: "Q" + String(all.length + 1).padStart(2, "0"), type: "snapshot", character: set.characters?.[0] || "", body: "", checkPoint: "", criteria: "", guard: false, checks: [], hidden: null };
    const ov = A.modal(`<div class="row" style="justify-content:space-between"><h2>${isNew ? "문항 추가" : "문항 수정 · " + esc(p.qid)}</h2><button class="btn" data-close>닫기</button></div>
      <div class="form" style="margin-top:14px">
        <div class="f"><label>ID</label><input class="in" id="eq" value="${esc(p.qid)}"></div>
        <div class="f"><label>유형</label><div class="seg" id="et"><button data-t="profile" class="${p.type === "profile" ? "on" : ""}">프로필</button><button data-t="snapshot" class="${p.type === "snapshot" ? "on" : ""}">스냅샷</button></div></div>
        <div class="f"><label>캐릭터</label><input class="in" id="ec" value="${esc(p.character)}"></div><div></div>
        <div class="f full"><label>제시문<i>*</i></label><textarea class="in" id="eb" style="min-height:150px">${esc(p.body)}</textarea></div>
        <div class="f"><label>확인할 지점</label><textarea class="in" id="ek">${esc(p.checkPoint)}</textarea></div>
        <div class="f"><label>판별 기준</label><textarea class="in" id="er">${esc(p.criteria)}</textarea></div>
        <div class="f full"><label>체크 문항 (O/X, 한 줄에 하나)</label><textarea class="in" id="eck" placeholder="[장소] 양옆에 나무가 늘어선 흙길 산책로인가?">${esc((p.checks || []).map(c => c.text).join("\n"))}</textarea><span class="hint">평가 템플릿이 체크를 쓰는 경우(지시 QA)에만 채점 화면에 나와요.</span></div>
        <div class="f full row">${isNew ? "" : `<button class="btn danger" id="edel">삭제</button>`}<span style="flex:1"></span><button class="btn pri" id="esave">저장</button></div>
      </div>`, { wide: true });
    A.$$("#et button", ov).forEach(b => b.onclick = () => { p.type = b.dataset.t; A.$$("#et button", ov).forEach(x => x.classList.toggle("on", x === b)); });
    A.$("#esave", ov).onclick = async () => {
      p.qid = A.$("#eq", ov).value.trim(); p.character = A.$("#ec", ov).value.trim(); p.body = A.$("#eb", ov).value; p.checkPoint = A.$("#ek", ov).value; p.criteria = A.$("#er", ov).value;
      p.checks = A.$("#eck", ov).value.split("\n").map(s => s.trim()).filter(Boolean).map(t => ({ text: t, cat: A.importer.checkCat(t) }));
      if (!p.qid || !p.body.trim()) { A.toast("ID와 제시문을 넣어 주세요"); return; }
      await A.db.put("prompts", p); ov.remove(); A.toast("저장됨"); A.render();
    };
    const d = A.$("#edel", ov); if (d) d.onclick = async () => {
      if (!confirm("이 문항과 이 문항의 이미지·점수를 지울까요?")) return;
      const ids = A.db.list("images", i => i.promptId === p.id).map(i => i.id);
      for (const id of ids) { await A.db.del("images", id); await A.db.del("scores", id); }
      await A.db.del("prompts", p.id); ov.remove(); A.render();
    };
  }
  A.views.prompts = { render };
})(window.App);
