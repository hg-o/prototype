/* 라우터·공통 레이아웃 — 해시 라우팅
   #/sets(QA Home) · #/sets/ip/:name · #/sets/new · #/sets/:id/(prompts|generate|review|analysis|report)[/:sub] · #/projects[/add[/:titleId]] · #/wiki · #/settings/(rubric|wiki|fix|preset) */
(function (A) {
  A.views = A.views || {};
  A.cleanup = [];
  A.go = path => { if (location.hash === "#" + path) A.render(); else location.hash = path; };
  A.route = () => { const h = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean); return { parts: h.map(decodeURIComponent) }; };

  const STEPS = [["prompts", "① 이미지 프롬프트 등록"], ["generate", "② 이미지 생성"], ["review", "③ 이미지 평가"], ["analysis", "④ 결과 리포트"], ["report", "⑤ 보고서·개선"]];
  A.STEPS = STEPS;
  const ROUND_STATUS = { ready: "준비", generating: "생성 중", generated: "생성 완료", reviewing: "채점 중", analyzed: "분석", reported: "보고서 확정", fix: "수정 요청", closed: "종료" };
  A.ROUND_STATUS = ROUND_STATUS;

  /* 세트 이름: setCast는 캐릭터만(IP 화면의 세트 카드), setTitle은 IP까지 */
  A.setCast = set => `${(set.characters || []).slice(0, 3).join(", ") || "캐릭터 미기재"}${set.characters?.length > 3 ? ` 외 ${set.characters.length - 3}` : ""}`;
  A.setTitle = set => `${set.ip || "IP 미기재"} · ${A.setCast(set)}`;

  /* 세트 상세 공통 헤더: 제목 + 회차 전환 + 단계 탭 */
  A.setHead = (set, tab) => {
    const rounds = A.q.rounds(set.id), cur = A.q.curRound(set);
    const prompts = A.q.prompts(set.id).length, imgs = cur ? A.q.images(cur.id) : [];
    const done = imgs.filter(i => i.status === "done").length, scored = imgs.filter(i => A.S.scores[i.id]).length;
    const issues = A.q.issues(i => i.setId === set.id).length;
    const badge = { prompts: prompts, generate: imgs.length ? `${done}/${imgs.length}` : "", review: imgs.length ? `${scored}/${imgs.length}` : "", analysis: "", report: issues ? `이슈 ${issues}` : "" };
    const t = A.S.templates[set.templateId];
    return `<div class="phead"><div><h2>${A.esc(A.setTitle(set))}</h2>
      <div class="row" style="margin-top:6px">${set.evalType ? `<span class="chip g">${A.esc(set.evalType)}</span>` : ""}${set.code ? `<span class="chip">${A.esc(set.code)}</span>` : ""}<span class="chip">${A.esc(set.model || "모델 미기재")}</span><span class="chip">${A.esc(t ? t.name + " " + t.version : "템플릿 없음")}</span>${set.source?.formatName ? `<span class="chip">${A.esc(set.source.formatName)}</span>` : ""}${cur ? `<span class="chip g">${A.esc(ROUND_STATUS[cur.status] || cur.status)}</span>` : ""}</div></div>
      <span style="flex:1"></span>
      ${rounds.length > 1 ? `<div class="seg" id="roundSeg">${rounds.map(r => `<button data-r="${r.id}" class="${cur?.id === r.id ? "on" : ""}">${r.no}차</button>`).join("")}</div>` : cur ? `<span class="chip">${cur.no}차</span>` : ""}
      <button class="btn" data-del-set>세트 삭제</button></div>
      <div class="tabs">${STEPS.map(([k, n]) => `<button class="tab${k === tab ? " on" : ""}" data-step="${k}">${n}${badge[k] !== "" && badge[k] != null ? ` <span class="tb-badge">${badge[k]}</span>` : ""}</button>`).join("")}</div>`;
  };
  /* 세트와 그 문항·이미지·점수·이슈·보고서를 모두 지운다 */
  A.deleteSet = async set => {
    for (const st of ["prompts", "rounds", "images", "scores", "issues", "reports", "fixes"]) await A.db.delWhere(st, x => x.setId === set.id);
    await A.db.del("sets", set.id);
  };
  A.bindSetHead = (set) => {
    A.$$("[data-step]").forEach(b => b.onclick = () => A.go(`/sets/${set.id}/${b.dataset.step}`));
    A.$$("#roundSeg button").forEach(b => b.onclick = async () => { set.currentRoundId = b.dataset.r; await A.db.put("sets", set); A.render(); });
    const d = A.$("[data-del-set]"); if (d) d.onclick = async () => {
      if (!confirm("이 세트와 문항·이미지·점수·이슈·보고서를 모두 지울까요? 되돌릴 수 없어요.")) return;
      await A.deleteSet(set); A.toast("삭제됨"); A.go(A.ipPath(A.q.ipKey(set)));
    };
  };

  function crumb(parts, set) {
    const c = [["Image QA"]];   // [이름, 이동 경로]
    if (parts[0] === "sets") {
      c.push(["QA Home", "/sets"]);
      if (parts[1] === "new") { const ip = A.views.sets.draftIp(); if (ip != null) c.push([A.ipLabel(ip), A.ipPath(ip)]); c.push(["새 세트"]); }
      else if (parts[1] === "ip") c.push([A.ipLabel(A.ipFromPath(parts[2]))]);
      else if (set) { const ip = A.q.ipKey(set); c.push([A.ipLabel(ip), A.ipPath(ip)], [A.setTitle(set)]); const s = STEPS.find(x => x[0] === parts[2]); if (s) c.push([s[1]]); else if (parts[2] === "result") c.push(["결과보기"]); }
    }
    else if (parts[0] === "projects") { c.length = 0; c.push(["Projects"]); }
    else if (parts[0] === "wiki") c.push(["위키 이슈"]);
    else if (parts[0] === "settings") c.push(["설정"]);
    A.$("#crumb").innerHTML = c.map(([x, p], i) => i === c.length - 1 ? `<b>${A.esc(x)}</b>` : p ? `<a href="#${p}">${A.esc(x)}</a>` : A.esc(x)).join(" <span>›</span> ");
  }

  A.render = () => {
    A.cleanup.splice(0).forEach(f => { try { f(); } catch (e) { } });
    A.$$(".ov").forEach(n => n.remove());
    const { parts } = A.route();
    if (!parts.length) { location.replace("#/sets"); return; }
    const nav = parts[0];
    A.$$("[data-nav]").forEach(b => b.classList.toggle("on", b.dataset.nav === nav));
    A.$("#cntSets").textContent = `(${Object.keys(A.S.sets).length})`;
    const ni = Object.keys(A.S.issues).length; A.$("#cntIssues").textContent = ni ? `(${ni})` : "";
    let set = null;
    if (nav === "sets" && parts[1] && parts[1] !== "new" && parts[1] !== "ip") { set = A.S.sets[parts[1]]; if (!set) { A.go("/sets"); return; } }
    crumb(parts, set);
    window.scrollTo(0, 0);
    try {
      if (nav === "sets" && !parts[1]) A.views.sets.home();
      else if (nav === "sets" && parts[1] === "ip") A.views.sets.ip(A.ipFromPath(parts[2]));
      else if (nav === "sets" && parts[1] === "new") A.views.sets.create();
      else if (set) { const step = parts[2] || "prompts"; (A.views[step] || A.views.prompts).render(set, parts.slice(3)); }
      else if (nav === "projects") A.views.projects.render(parts.slice(1));
      else if (nav === "wiki") A.views.wiki.render();
      else if (nav === "settings") A.views.settings.render(parts[1] || "rubric");
      else A.go("/sets");
    } catch (e) { console.error(e); A.V().innerHTML = `<div class="empty"><b>화면을 그리지 못했어요</b>${A.esc(e.message)}</div>`; }
  };

  /* 일부만 다시 그리기용: 현재 해시를 유지한 채 다시 렌더 (스크롤 유지) */
  A.refresh = () => { const y = window.scrollY; A.render(); window.scrollTo(0, y); };

  window.addEventListener("hashchange", A.render);
  A.$$("[data-nav]").forEach(b => b.onclick = () => A.go(b.dataset.nav === "settings" ? "/settings/rubric" : "/" + b.dataset.nav));
  A.$("#exp").onclick = () => A.exporter.exportJSON();
  A.$("#imp").onclick = () => A.exporter.importJSON();
  A.$$("[data-dummy]").forEach(b => b.onclick = () => A.toast(`'${b.dataset.dummy}'는 IRS 기존 메뉴예요 — 프로토타입에는 Labs › Image QA만 있어요`));
  A.$("#labs .subt").onclick = () => { const l = A.$("#labs"); l.classList.toggle("open"); A.$("#labs .subt").setAttribute("aria-expanded", l.classList.contains("open")); };
  /* 작업자: 실제로는 로그인 계정. 프로토타입에서는 이름만 입력 */
  A.drawUser = () => { A.$("#userName").textContent = A.S.me || "이름 입력"; A.$("#userPill").classList.toggle("empty", !A.S.me); };
  A.askName = () => {
    A.$$(".userpop").forEach(n => n.remove());
    const d = document.createElement("div"); d.className = "userpop";
    d.innerHTML = `<b>작업자</b><p>실제 서비스에서는 로그인한 계정이 들어가요. 프로토타입에서는 이름만 넣어 주세요. 채점자·작성자로 기록돼요.</p><input class="in" id="meName" value="${A.esc(A.S.me)}" placeholder="이름"><div class="row" style="justify-content:flex-end;margin-top:8px"><button class="btn sm" data-x>닫기</button><button class="btn sm pri" data-ok>저장</button></div>`;
    document.body.appendChild(d); const i = A.$("#meName", d); i.focus(); i.select();
    const ok = async () => { A.S.me = i.value.trim(); await A.db.put("meta", { id: "me", v: A.S.me }); A.drawUser(); d.remove(); A.toast("작업자 이름 저장됨"); };
    A.$("[data-ok]", d).onclick = ok; A.$("[data-x]", d).onclick = () => d.remove(); i.onkeydown = e => { if (e.key === "Enter") ok(); if (e.key === "Escape") d.remove(); };
  };
  A.$("#userPill").onclick = () => A.$(".userpop") ? A.$(".userpop").remove() : A.askName();
  document.addEventListener("mousedown", e => { const d = A.$(".userpop"); if (d && !d.contains(e.target) && !e.target.closest("#userPill")) d.remove(); });

  (async () => {
    await A.db.load(); await A.tpl.seed(); A.drawUser();
    if (!A.S.persist) A.$("#warn").innerHTML = `<div class="wrap" style="min-height:0;margin-bottom:12px;padding:14px 18px;background:var(--warn-soft);color:var(--warn)"><b>이 브라우저에서는 작업 내용이 저장되지 않아요.</b> 창을 닫으면 사라지니 끝나면 JSON으로 내보내 주세요. 크롬이나 엣지로 열면 자동 저장돼요.</div>`;
    A.render();
  })();
})(window.App);
