/* S7b ⑤ 보고서·개선 — 문제점 보고서 · 좋은점 보고서 · feature 수정 프롬프트 · 회차 */
(function (A) {
  const { esc } = A;
  const SUBS = [["problem", "문제점 보고서"], ["good", "좋은점 보고서"], ["fix", "feature 수정 프롬프트"], ["rounds", "회차"]];
  const rid = (round, kind) => `${round.id}:${kind}`;

  function render(set, rest) {
    const round = A.q.curRound(set); const sub = SUBS.some(s => s[0] === rest[0]) ? rest[0] : "problem";
    const scored = round ? A.q.images(round.id).filter(i => A.S.scores[i.id]).length : 0;
    A.V().innerHTML = A.setHead(set, "report") + `<div class="subtabs">${SUBS.map(([k, n]) => {
      const r = round && A.S.reports[rid(round, k)];
      return `<button class="${k === sub ? "on" : ""}" data-sub="${k}">${n}${r ? (r.confirmed ? " ✓" : " ·초안") : ""}</button>`;
    }).join("")}</div><div id="subview"></div>`;
    A.bindSetHead(set);
    A.$$("[data-sub]").forEach(b => b.onclick = () => A.go(`/sets/${set.id}/report/${b.dataset.sub}`));
    const box = A.$("#subview");
    if (!round || (!scored && sub !== "rounds")) { box.innerHTML = `<div class="empty"><b>채점 결과가 없어요</b>③ 이미지 평가을 마치면 보고서를 만들 수 있어요.</div>`; return; }
    ({ problem: reportView, good: reportView, fix: fixView, rounds: roundsView })[sub](set, round, box, sub);
  }

  /* ---------- 문제점 / 좋은점 보고서 ---------- */
  function reportView(set, round, box, kind) {
    const r = A.S.reports[rid(round, kind)];
    const name = kind === "problem" ? "문제점" : "좋은점";
    if (!r) {
      box.innerHTML = `<div class="empty"><b>${name} 보고서가 아직 없어요</b>${kind === "problem" ? "분석 결과와 위키 이슈에서 문제 항목을 뽑아 초안을 만들어요." : "분석 결과에서 잘 버틴 축·기준 통과 항목·개선된 점·만점 컷을 뽑아 초안을 만들어요. 고칠 때 지켜야 할 점으로도 쓰여요."}<div style="margin-top:14px"><button class="btn pri" id="mk">초안 만들기</button></div></div>`;
      A.$("#mk").onclick = () => make(set, round, kind); return;
    }
    box.innerHTML = `<div class="row" style="margin-bottom:12px"><span class="chip ${r.confirmed ? "g" : ""}">${r.confirmed ? "확정됨 " + A.dt(r.confirmedAt) : "초안"}</span><span class="saved">만든 시각 ${A.dt(r.createdAt)} · 항목 ${r.items.length}개</span><span style="flex:1"></span>
        <button class="btn" id="remk">다시 만들기</button><button class="btn" id="cpMd">마크다운 복사</button><button class="btn" id="cpCf">Confluence 마크업 복사</button><button class="btn" id="dl">다운로드</button>
        <button class="btn pri" id="conf">${r.confirmed ? "확정 풀기" : "확정"}</button></div>
      <div class="two" style="grid-template-columns:minmax(0,1fr) minmax(0,1.1fr)">
        <div><h3 class="sec" style="margin-top:0">${name} 항목</h3>
          ${r.items.map((it, i) => `<div class="ritem ${kind}"><div class="row"><b>${i + 1}. ${esc(it.title)}</b>${it.severity ? `<span class="chip sev-${esc(it.severity)}">${esc(it.severity)}</span>` : ""}<span class="chip">${esc(it.source)}</span></div>
            <div class="ev-t">${esc(it.evidence)}</div>
            ${it.images?.length ? `<div class="refs">${it.images.map(id => A.S.images[id] ? `<div class="thumb" data-img="${id}" title="${esc(A.report.imgLabel(id))}"><img src="${A.img.of(A.S.images[id])}" alt=""></div>` : "").join("")}</div>` : ""}</div>`).join("") || `<div class="saved">뽑힌 항목이 없어요.</div>`}</div>
        <div><h3 class="sec" style="margin-top:0">본문 <small>직접 고칠 수 있어요 · 자동 저장</small></h3><textarea class="in log" id="body" style="min-height:520px">${esc(r.body)}</textarea></div></div>`;
    let t = null; A.$("#body").oninput = e => { r.body = e.target.value; r.updatedAt = Date.now(); clearTimeout(t); t = setTimeout(() => A.db.put("reports", r), 400); };
    A.$("#remk").onclick = () => { if (confirm("본문을 새 초안으로 덮어쓸까요?")) make(set, round, kind); };
    A.$("#cpMd").onclick = () => A.copy(r.body);
    A.$("#cpCf").onclick = () => A.copy(A.report.toConfluence(r.body));
    A.$("#dl").onclick = () => A.download(`QA${name}보고서_${set.code || set.ip || "set"}_${round.no}차_${A.stamp()}.md`, r.body, "text/markdown");
    A.$("#conf").onclick = async () => { r.confirmed = !r.confirmed; r.confirmedAt = Date.now(); await A.db.put("reports", r); if (r.confirmed && kind === "problem") { round.status = "reported"; await A.db.put("rounds", round); } A.toast(r.confirmed ? "확정했어요" : "확정을 풀었어요"); A.refresh(); };
    A.$$("[data-img]").forEach(b => b.onclick = () => A.go(`/sets/${set.id}/review/${b.dataset.img}`));
  }
  async function make(set, round, kind) {
    const b = A.report.build(set, round, kind);
    await A.db.put("reports", { id: rid(round, kind), setId: set.id, roundId: round.id, kind, items: b.items, body: b.body, confirmed: false, createdAt: Date.now(), createdBy: A.S.me });
    if (round.status === "reviewing" || round.status === "generated") { round.status = "analyzed"; await A.db.put("rounds", round); }
    A.toast("초안을 만들었어요"); A.refresh();
  }

  /* ---------- feature 수정 프롬프트 ---------- */
  function fixView(set, round, box) {
    const P = A.S.reports[rid(round, "problem")], G = A.S.reports[rid(round, "good")];
    const fixes = A.db.list("fixes", f => f.roundId === round.id).sort((a, b) => b.createdAt - a.createdAt);
    const tpl = A.tpl.fix();
    if (!P) { box.innerHTML = `<div class="empty"><b>문제점 보고서를 먼저 만들어 주세요</b>보고서에서 고칠 항목을 골라 수정 프롬프트를 만들어요.<div style="margin-top:14px"><button class="btn pri" id="goP">문제점 보고서로</button></div></div>`; A.$("#goP").onclick = () => A.go(`/sets/${set.id}/report/problem`); return; }
    box.innerHTML = `<p class="note" style="margin:0 0 14px">템플릿: <b>${esc(tpl.name)} ${esc(tpl.version)}</b> ${tpl.note ? `(${esc(tpl.note)})` : ""} · <a href="#/settings/fix">설정에서 바꾸기</a>${P.confirmed ? "" : " · <span style='color:var(--amber)'>문제점 보고서가 아직 초안이에요</span>"}</p>
      <div class="two" style="grid-template-columns:minmax(0,1fr) minmax(0,1.1fr)">
        <div><h3 class="sec" style="margin-top:0">고칠 문제 <small>${P.items.length}개</small></h3>
          <div class="cblist">${P.items.map((it, i) => `<label><input type="checkbox" data-p="${i}" ${i < 3 ? "checked" : ""}> <b>${esc(it.title)}</b> <span class="chip sev-${esc(it.severity || "")}">${esc(it.severity || "")}</span><br><small>${esc(it.evidence)}</small></label>`).join("") || `<span class="saved">문제 항목 없음</span>`}</div>
          <h3 class="sec">유지할 점 <small>${G ? G.items.length + "개" : "좋은점 보고서 없음"}</small></h3>
          ${G ? `<div class="cblist">${G.items.map((it, i) => `<label><input type="checkbox" data-g="${i}" checked> <b>${esc(it.title)}</b><br><small>${esc(it.evidence)}</small></label>`).join("")}</div>` : `<button class="btn" id="mkG">좋은점 보고서 만들기</button>`}
          <div class="row" style="margin-top:14px"><button class="btn pri" id="gen">수정 프롬프트 만들기</button></div></div>
        <div><h3 class="sec" style="margin-top:0">만든 수정 프롬프트 <small>${fixes.length}개</small></h3>
          ${fixes.map(f => `<div class="ritem"><div class="row"><b>${A.dt(f.createdAt)}</b><span class="chip ${f.status === "applied" ? "g" : ""}">${{ draft: "작성됨", sent: "전달함", applied: "반영됨 → " + (A.S.rounds[f.nextRoundId]?.no || "?") + "차" }[f.status]}</span><span style="flex:1"></span>
            <button class="btn sm" data-cp="${f.id}">복사</button>${f.status === "draft" ? `<button class="btn sm" data-sent="${f.id}">전달함 표시</button>` : ""}<button class="btn sm danger" data-delf="${f.id}">삭제</button></div>
            <pre class="box mono" style="max-height:360px">${esc(f.text)}</pre></div>`).join("") || `<div class="saved">아직 없어요. 왼쪽에서 항목을 고르고 만들어 주세요.</div>`}</div></div>`;
    const mg = A.$("#mkG"); if (mg) mg.onclick = async () => { await make(set, round, "good"); A.go(`/sets/${set.id}/report/fix`); };
    A.$("#gen").onclick = async () => {
      const ps = A.$$("[data-p]:checked").map(c => P.items[+c.dataset.p]), gs = G ? A.$$("[data-g]:checked").map(c => G.items[+c.dataset.g]) : [];
      if (!ps.length) { A.toast("고칠 문제를 하나 이상 골라 주세요"); return; }
      const an = A.analysis.forRound(set, round.id); const r = A.report.fillFix(set, round, ps, gs, an);
      await A.db.put("fixes", { id: A.uid(), setId: set.id, roundId: round.id, problems: ps, goods: gs, text: r.text, templateId: r.templateId, status: "draft", createdAt: Date.now(), createdBy: A.S.me });
      A.toast("수정 프롬프트를 만들었어요"); A.refresh();
    };
    A.$$("[data-cp]").forEach(b => b.onclick = () => A.copy(A.S.fixes[b.dataset.cp].text));
    A.$$("[data-sent]").forEach(b => b.onclick = async () => { const f = A.S.fixes[b.dataset.sent]; f.status = "sent"; await A.db.put("fixes", f); round.status = "fix"; await A.db.put("rounds", round); A.refresh(); });
    A.$$("[data-delf]").forEach(b => b.onclick = async () => { if (confirm("이 수정 프롬프트를 지울까요?")) { await A.db.del("fixes", b.dataset.delf); A.refresh(); } });
  }

  /* ---------- 회차 ---------- */
  function roundsView(set, round, box) {
    const rounds = A.q.rounds(set.id);
    box.innerHTML = `<p class="note" style="margin:0 0 14px">수정을 반영한 새 빌드는 <b>같은 시험지(문항)</b>로 다음 회차를 돌려야 서로 비교할 수 있어요. 문항을 바꾸면 비교가 안 돼요.</p>
      <table class="tb"><thead><tr><th>회차</th><th>모델·빌드</th><th>상태</th><th class="n">생성</th><th class="n">채점</th><th class="n">화풍 정제</th><th>메모</th><th></th></tr></thead><tbody>
      ${rounds.map(r => { const imgs = A.q.images(r.id); const sc = imgs.filter(i => A.S.scores[i.id]).length; const an = sc ? A.analysis.forRound(set, r.id) : null;
        return `<tr class="${r.id === round.id ? "cur" : ""}"><td><b>${r.no}차</b></td><td>${esc(r.model || "–")}</td><td><span class="chip">${esc(A.ROUND_STATUS[r.status] || r.status)}</span></td><td class="n">${imgs.filter(i => i.status === "done").length}</td><td class="n">${sc}</td><td class="n">${A.round1(an?.styleRefined)}</td><td>${esc(r.note || "")}</td><td>${r.id === round.id ? "<span class='saved'>보는 중</span>" : `<button class="btn sm" data-view="${r.id}">보기</button>`}</td></tr>`; }).join("")}</tbody></table>
      <div class="row"><button class="btn pri" id="nextR">다음 회차 만들기</button></div>`;
    A.$$("[data-view]").forEach(b => b.onclick = async () => { set.currentRoundId = b.dataset.view; await A.db.put("sets", set); A.refresh(); });
    A.$("#nextR").onclick = () => nextRoundModal(set);
  }
  function nextRoundModal(set) {
    const last = A.q.rounds(set.id).slice(-1)[0];
    const fixes = A.db.list("fixes", f => f.setId === set.id && f.status !== "applied").sort((a, b) => b.createdAt - a.createdAt);
    const ov = A.modal(`<div class="row" style="justify-content:space-between"><h2>${last.no + 1}차 만들기</h2><button class="btn" data-close>닫기</button></div>
      <p class="sub">문항 ${A.q.prompts(set.id).length}개를 그대로 쓰고, 생성 설정은 ${last.no}차를 복사해요.</p>
      <div class="form" style="grid-template-columns:1fr">
        <div class="f"><label>모델·빌드</label><input class="in" id="nm" value="${esc(last.model || set.model || "")}" placeholder="예: gpt-image-2 · build 1209"></div>
        <div class="f"><label>반영한 수정 프롬프트</label><select class="in" id="nf"><option value="">없음</option>${fixes.map(f => `<option value="${f.id}">${A.dt(f.createdAt)} · ${esc(f.problems.map(p => p.title).join(", ").slice(0, 60))}</option>`).join("")}</select></div>
        <div class="f"><label>메모</label><input class="in" id="nn" placeholder="무엇을 고친 회차인지"></div>
        <div class="row"><button class="btn pri" id="ok">만들고 ② 이미지 생성으로</button></div></div>`);
    A.$("#ok", ov).onclick = async () => {
      const r = { id: A.uid(), setId: set.id, no: last.no + 1, model: A.$("#nm", ov).value.trim(), genSettings: JSON.parse(JSON.stringify(last.genSettings)), status: "ready", note: A.$("#nn", ov).value.trim(), fixId: A.$("#nf", ov).value || null, createdAt: Date.now() };
      await A.db.put("rounds", r);
      if (r.fixId) { const f = A.S.fixes[r.fixId]; f.status = "applied"; f.nextRoundId = r.id; await A.db.put("fixes", f); }
      if (last.status !== "closed") { last.status = "fix"; await A.db.put("rounds", last); }
      set.currentRoundId = r.id; await A.db.put("sets", set);
      ov.remove(); A.toast(`${r.no}차를 만들었어요`); A.go(`/sets/${set.id}/generate`);
    };
  }
  A.views.report = { render };
})(window.App);
