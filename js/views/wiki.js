/* S6 위키로 보내기 모달 · S8 위키 이슈 목록
   카테고리·필드는 설정 › 위키 카테고리(임시안)를 따른다. 위키 연동은 목업: 2초 뒤 '동기화됨'. */
(function (A) {
  const { esc } = A;
  let flt = { set: "", cat: "", sync: "" };
  const SYNC = { pending: "동기화 대기", synced: "동기화됨", failed: "동기화 실패" };
  const suggest = tag => !tag ? "style" : /복붙/.test(tag) ? "copy" : /연출|배경 오류/.test(tag) ? "direction" : /손가락|비율|3D|배경/.test(tag) ? "error" : /얼굴|헤어|채색|일러스트|광택|표정/.test(tag) ? "style" : "etc";

  function autoInfo(set, image, score) {
    const p = A.S.prompts[image.promptId]; const rub = A.tpl.rubricOf(set); const v = score?.values || {};
    return {
      세트: A.setTitle(set) + (set.code ? ` (${set.code})` : ""), 회차: (A.S.rounds[image.roundId]?.no || 1) + "차",
      문항: `${p.character && A.multiChar(set) ? p.character + " " : ""}${p.qid}${(set.repeat || 1) > 1 ? " · " + image.rep : ""} (${A.typeName(p.type)})`,
      이미지: image.fileName || "(목업 이미지)",
      점수: rub.items.filter(i => i.type === "score").map(i => `${i.name} ${v[i.key] === "na" ? "판정불가" : v[i.key] ?? "–"}`).join(" · ") + (score?.tag ? ` · ${score.tag}` : ""),
      제시문: String(p.body).split("\n").slice(0, 2).join(" ").slice(0, 120),
    };
  }

  function issueModal({ set, image, score, issue }) {
    const cats = A.tpl.wiki().categories; const isNew = !issue;
    set = set || A.S.sets[issue.setId]; image = image || A.S.images[issue.imageId]; score = score || A.S.scores[image?.id];
    if (!image) { A.toast("이미지를 찾을 수 없어요"); return; }
    let catKey = issue?.category || suggest(score?.tag); if (!cats.some(c => c.key === catKey)) catKey = cats[0].key;
    const vals = issue ? { ...issue.fields } : { title: `${A.S.prompts[image.promptId].qid} ${score?.tag ? score.tag.replace(/\(.*\)/, "") : ""}`.trim(), symptom: score?.reason || "", got: score?.reason || "", memo: score?.reason || "", severity: "보통" };
    const info = issue?.auto || autoInfo(set, image, score);
    const ov = A.modal(`<div class="row" style="justify-content:space-between"><h2>${isNew ? "위키로 보내기" : "위키 이슈"}</h2>${issue ? `<span class="chip ${issue.sync === "synced" ? "g" : ""}">${SYNC[issue.sync]}</span>` : ""}<span style="flex:1"></span><button class="btn" data-close>닫기</button></div>
      <div class="two" style="margin-top:12px;grid-template-columns:minmax(0,.8fr) minmax(0,1.2fr)">
        <div><div class="eimg"><img src="${A.img.of(image)}" alt="" id="wImg"></div>
          <dl class="dl">${Object.entries(info).map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join("")}</dl><p class="note" style="margin:0">위 정보는 위키 표에 자동으로 들어가요.</p></div>
        <div><label class="lb2">카테고리</label><div class="tags" id="wCats">${cats.map(c => `<button class="tg${c.key === catKey ? " on" : ""}" data-c="${c.key}">${esc(c.name)}</button>`).join("")}</div>
          <div class="form" id="wFields" style="grid-template-columns:1fr;gap:12px"></div>
          <div class="row" style="margin-top:16px">${isNew ? "" : `<button class="btn danger" id="wDel">삭제</button><button class="btn" id="wCp">위키 마크업 복사</button>${issue.status === "resolved" ? `<button class="btn" id="wRe">다시 열기</button>` : `<button class="btn" id="wRes">해결됨 표시</button>`}`}<span style="flex:1"></span><span class="saved" id="wStat"></span><button class="btn pri" id="wSave">${isNew ? "위키로 보내기" : "저장"}</button></div></div></div>`, { wide: true });
    const drawFields = () => {
      const cat = cats.find(c => c.key === catKey);
      A.$("#wFields", ov).innerHTML = cat.fields.map(f => `<div class="f"><label>${esc(f.label)}${f.required ? "<i>*</i>" : ""}</label>${
        f.type === "textarea" ? `<textarea class="in" data-f="${f.key}">${esc(vals[f.key] || "")}</textarea>`
        : f.type === "select" ? `<select class="in" data-f="${f.key}"><option value="">선택</option>${f.options.map(o => `<option ${vals[f.key] === o ? "selected" : ""}>${esc(o)}</option>`).join("")}</select>`
        : `<input class="in" data-f="${f.key}" value="${esc(vals[f.key] || "")}">`}</div>`).join("");
      A.$$("[data-f]", ov).forEach(i => i.oninput = i.onchange = () => vals[i.dataset.f] = i.value);
    };
    drawFields();
    A.$$("#wCats .tg", ov).forEach(b => b.onclick = () => { catKey = b.dataset.c; A.$$("#wCats .tg", ov).forEach(x => x.classList.toggle("on", x === b)); drawFields(); });
    A.$("#wImg", ov).onclick = e => A.zoom(e.target.src);
    A.$("#wSave", ov).onclick = async () => {
      const cat = cats.find(c => c.key === catKey);
      const miss = cat.fields.filter(f => f.required && !String(vals[f.key] || "").trim()).map(f => f.label);
      if (miss.length) { A.$("#wStat", ov).textContent = "필수: " + miss.join(", "); A.$("#wStat", ov).style.color = "var(--warn)"; return; }
      const fields = Object.fromEntries(cat.fields.map(f => [f.key, vals[f.key] || ""]));
      const it = issue || { id: A.uid(), setId: set.id, roundId: image.roundId, imageId: image.id, createdBy: A.S.me || "(이름 없음)", createdAt: Date.now(), status: "open" };
      Object.assign(it, { category: catKey, categoryName: cat.name, fields, auto: info, sync: "pending", updatedAt: Date.now() });
      await A.db.put("issues", it); ov.remove(); A.toast(isNew ? "위키 이슈를 만들었어요 (동기화 대기)" : "저장됨");
      setTimeout(async () => { it.sync = "synced"; it.wikiUrl = `https://wiki.example/IRS-QA/${it.id}`; await A.db.put("issues", it); if (/wiki|review|report/.test(location.hash)) A.refresh(); }, 2000);
      A.refresh();
    };
    if (!isNew) {
      A.$("#wDel", ov).onclick = async () => { if (!confirm("이 이슈를 지울까요?")) return; await A.db.del("issues", issue.id); ov.remove(); A.refresh(); };
      A.$("#wCp", ov).onclick = () => A.copy(markup([issue]));
      const res = A.$("#wRes", ov) || A.$("#wRe", ov); res.onclick = async () => { issue.status = issue.status === "resolved" ? "open" : "resolved"; await A.db.put("issues", issue); ov.remove(); A.refresh(); };
    }
  }

  /* Confluence 표 마크업 */
  function markup(list) {
    const head = "||카테고리||제목||세트||회차||문항||이미지||심각도||내용||작성자||날짜||";
    const cell = s => String(s ?? "").replace(/\|/g, "/").replace(/\n/g, " ");
    return [head, ...list.map(i => "|" + [i.categoryName, i.fields.title, i.auto?.세트, i.auto?.회차, i.auto?.문항, i.auto?.이미지, i.fields.severity, i.fields.symptom || i.fields.got || i.fields.memo || "", i.createdBy, A.dt(i.createdAt)].map(cell).join("|") + "|")].join("\n");
  }

  function render() {
    const all = A.q.issues(); const cats = A.tpl.wiki().categories;
    const list = all.filter(i => (!flt.set || i.setId === flt.set) && (!flt.cat || i.category === flt.cat) && (!flt.sync || (flt.sync === "resolved" ? i.status === "resolved" : i.sync === flt.sync)));
    const sets = [...new Set(all.map(i => i.setId))].map(id => A.S.sets[id]).filter(Boolean);
    A.V().innerHTML = `<h1>위키 이슈</h1><p class="sub">채점 중 '위키로 보내기'로 만든 이슈를 모아 봐요. 카테고리 양식은 설정 › 위키 카테고리에서 바꿀 수 있어요 (지금은 임시 양식).</p>
      <div class="bar"><select class="in" id="fs"><option value="">모든 세트</option>${sets.map(s => `<option value="${s.id}" ${flt.set === s.id ? "selected" : ""}>${esc(A.setTitle(s))}</option>`).join("")}</select>
        <select class="in" id="fc"><option value="">모든 카테고리</option>${cats.map(c => `<option value="${c.key}" ${flt.cat === c.key ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select>
        <select class="in" id="fy"><option value="">모든 상태</option>${[["pending", "동기화 대기"], ["synced", "동기화됨"], ["resolved", "해결됨"]].map(([k, n]) => `<option value="${k}" ${flt.sync === k ? "selected" : ""}>${n}</option>`).join("")}</select>
        <span style="flex:1"></span><button class="btn" id="cpAll" ${list.length ? "" : "disabled"}>보이는 ${list.length}건 위키 표로 복사</button></div>
      ${list.length ? `<table class="tb"><thead><tr><th style="width:56px"></th><th>카테고리</th><th>제목</th><th>세트 · 문항</th><th>심각도</th><th>작성자</th><th>상태</th><th>날짜</th></tr></thead><tbody>
        ${list.map(i => { const im = A.S.images[i.imageId]; return `<tr class="clickable" data-id="${i.id}"><td>${im ? `<div class="thumb" style="width:44px;height:44px"><img src="${A.img.of(im)}" alt=""></div>` : ""}</td><td><span class="chip">${esc(i.categoryName)}</span></td><td><b>${esc(i.fields.title)}</b></td><td>${esc(i.auto?.세트 || "")}<br><small class="hint">${esc(i.auto?.회차 || "")} · ${esc(i.auto?.문항 || "")}</small></td>
          <td><span class="chip sev-${esc(i.fields.severity || "")}">${esc(i.fields.severity || "–")}</span></td><td>${esc(i.createdBy)}</td><td><span class="chip ${i.sync === "synced" ? "g" : ""}">${i.status === "resolved" ? "해결됨" : SYNC[i.sync]}</span></td><td><small>${A.dt(i.createdAt)}</small></td></tr>`; }).join("")}</tbody></table>`
        : `<div class="empty"><b>${all.length ? "조건에 맞는 이슈가 없어요" : "아직 위키 이슈가 없어요"}</b>③ 이미지 평가 화면에서 '위키로 보내기'(단축키 W)를 누르면 여기에 쌓여요.</div>`}`;
    A.$("#fs").onchange = e => { flt.set = e.target.value; render(); };
    A.$("#fc").onchange = e => { flt.cat = e.target.value; render(); };
    A.$("#fy").onchange = e => { flt.sync = e.target.value; render(); };
    A.$("#cpAll").onclick = () => A.copy(markup(list));
    A.$$("tr[data-id]").forEach(tr => tr.onclick = () => issueModal({ issue: A.S.issues[tr.dataset.id] }));
  }
  A.views.wiki = { render, issueModal, markup };
})(window.App);
