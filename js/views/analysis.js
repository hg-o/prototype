/* S7 ④ 결과 리포트 — 요약 · 분포 · 이슈 태그 · 체크 준수율 · 캐릭터별 · 축/레벨(숨김) · 정합성 · 회차 비교 */
(function (A) {
  const { esc } = A;
  let showHidden = false;
  const cls = (v, base = 4) => v == null ? "" : v < base - 1 ? "bad" : v < base ? "mid" : "good";

  function hist(b) {
    const max = Math.max(1, ...Object.values(b.hist));
    return `<div class="ch"><h4>${esc(b.name)} <small>평균 ${A.round1(b.avg)}</small></h4><div class="hist">${[1, 2, 3, 4, 5].map(k => `<div><span>${b.hist[k] || ""}</span><i style="height:${b.hist[k] / max * 100}%"></i>${k}</div>`).join("")}${b.hist.na ? `<div><span>${b.hist.na}</span><i class="na" style="height:${b.hist.na / max * 100}%"></i>NA</div>` : ""}</div></div>`;
  }

  function render(set) {
    const round = A.q.curRound(set);
    const an = round ? A.analysis.forRound(set, round.id) : null;
    if (!an || !an.scored) { A.V().innerHTML = A.setHead(set, "analysis") + `<div class="empty"><b>아직 채점한 이미지가 없어요</b>③ 이미지 평가을 하면 여기에서 결과를 볼 수 있어요.</div>`; A.bindSetHead(set); return; }
    const rub = A.tpl.rubricOf(set), R = rub.analysis;
    const prevRound = A.q.rounds(set.id).filter(r => r.no < round.no).slice(-1)[0];
    const cmp = prevRound ? A.analysis.compare(A.analysis.forRound(set, prevRound.id), an) : null;
    const maxTag = Math.max(1, ...an.tags.map(t => t.n));
    const hasHidden = an.axes.length > 0;
    const warnN = an.warn.filter(w => w.level === "warn").length;
    const pass = (k, label) => an.pass[k] == null ? "" : `<span class="chip ${an.pass[k] ? "g" : "warnc"}">${label} ${an.pass[k] ? "통과" : "미달"}</span>`;

    A.V().innerHTML = A.setHead(set, "analysis") + `
    <div class="row" style="margin-bottom:12px">${pass("direction", `연출 ≥ ${an.baseline.direction}`)}${pass("style", `화풍 ≥ ${an.baseline.style}`)}${pass("check", `체크 ≥ ${A.pct(an.baseline.check)}`)}
      <span style="flex:1"></span><button class="btn" id="xls">채점 엑셀 내보내기</button><button class="btn pri" id="toReport">보고서 만들기 →</button></div>
    <div class="stats">
      <div class="st"><div class="k">${esc(an.byItem[R.direction]?.name || "연출")} 평균</div><div class="v ${cls(an.byItem[R.direction]?.avg)}">${A.round1(an.byItem[R.direction]?.avg)}</div></div>
      <div class="st"><div class="k">화풍 정제 평균 <span class="hint" title="연출 ${R.excludeDirectionLte}점 이하 · ${(R.excludeFlags || []).join("·")} O · 판정불가 행은 뺀 평균">ⓘ</span></div><div class="v ${cls(an.styleRefined)}">${A.round1(an.styleRefined)} <small>${an.refinedN}장 기준</small></div></div>
      <div class="st"><div class="k">${esc(an.byItem[R.error]?.name || "그림 오류")} 평균</div><div class="v ${cls(an.byItem[R.error]?.avg)}">${A.round1(an.byItem[R.error]?.avg)}</div></div>
      <div class="st"><div class="k">채점 완료</div><div class="v">${an.scored}<small> / ${an.total} (${A.pct(an.completion)})</small></div></div>
    </div>
    <p class="note">화풍 평균에서 뺀 행 — 연출 ≤ ${R.excludeDirectionLte}: ${an.excl.lowDir} · ${(R.excludeFlags || []).map(f => an.flags[f]?.name || f).join("·")} O: ${an.excl.flag} · 판정불가: ${an.excl.na}${an.guardN ? ` · 가드 행 ${an.guardN}개 포함` : ""}${Object.values(an.flags).map(f => ` · ${f.name} ${f.n}건`).join("")}</p>

    <div class="charts">${Object.values(an.byItem).map(hist).join("")}
      <div class="ch"><h4>이슈 태그 <small>${an.tags.reduce((a, t) => a + t.n, 0)}건</small></h4><div class="hbars">${an.tags.slice(0, 8).map(t => `<div class="r" title="${esc(t.tag)}"><span>${esc(t.tag.replace(/\(.*\)/, ""))}</span><div class="bar2"><i style="width:${t.n / maxTag * 100}%"></i></div><span>${t.n}</span></div>`).join("") || `<span class="saved">태그 없음</span>`}</div></div></div>

    <div class="two" style="grid-template-columns:1fr 1fr;margin-bottom:22px">
      <div class="ch"><h4>자동 코멘트</h4><ul class="cmt">${an.comments.map(c => `<li>${esc(c)}</li>`).join("") || "<li>특이사항 없음</li>"}</ul></div>
      <div class="ch"><h4>정합성 경고 <small>${warnN}건 · 참고 ${an.warn.length - warnN}건</small></h4>
        <div class="warnlist">${Object.entries(A.groupBy(an.warn, w => w.kind)).map(([k, ws]) => `<details ${ws[0].level === "warn" ? "open" : ""}><summary><span class="chip ${ws[0].level === "warn" ? "warnc" : ""}">${esc(k)} ${ws.length}</span></summary>${ws.slice(0, 30).map(w => `<button class="wl" data-img="${w.image}">${esc(w.msg)} →</button>`).join("")}</details>`).join("") || `<span class="saved">문제 없어요 ✓</span>`}</div></div>
    </div>

    ${an.checks.rate != null ? `<h3 class="sec">지시 체크 준수율 <small>${A.pct(an.checks.rate)} (O ${an.checks.O} · X ${an.checks.X})</small></h3>
      <table class="tb"><thead><tr><th>카테고리</th><th style="width:40%">준수율</th><th class="n">O</th><th class="n">X</th></tr></thead><tbody>${an.checks.byCat.map((c, i) => `<tr class="${i >= 10 ? "more" : ""}"><td>[${esc(c.cat)}]</td><td><div class="bar2 inline"><i style="width:${c.rate * 100}%;background:${c.rate < an.baseline.check ? "var(--warn)" : "var(--accent)"}"></i></div> ${A.pct(c.rate)}</td><td class="n">${c.O}</td><td class="n">${c.X}</td></tr>`).join("")}</tbody></table>${an.checks.byCat.length > 10 ? `<button class="btn sm" id="moreCk" style="margin:-12px 0 22px">나머지 ${an.checks.byCat.length - 10}개 보기</button>` : ""}` : ""}

    ${an.chars.length > 1 ? `<h3 class="sec">캐릭터별 <small>화풍 낮은 순</small></h3><table class="tb"><thead><tr><th>캐릭터</th><th class="n">장수</th><th class="n">연출</th><th class="n">화풍(정제)</th><th class="n">오류</th>${an.checks.rate != null ? "<th class='n'>체크</th>" : ""}</tr></thead><tbody>${an.chars.map(c => `<tr><td>${esc(c.ch)}</td><td class="n">${c.n}</td><td class="n ${cls(c.direction)}">${A.round1(c.direction)}</td><td class="n ${cls(c.style)}">${A.round1(c.style)}</td><td class="n ${cls(c.error)}">${A.round1(c.error)}</td>${an.checks.rate != null ? `<td class="n">${A.pct(c.check)}</td>` : ""}</tr>`).join("")}</tbody></table>` : ""}

    ${hasHidden ? `<h3 class="sec">축·레벨별 <small>시험지 숨김 정보(QA_MAP) 기준 · 타깃 축만</small> <button class="btn sm" id="hid">${showHidden ? "숨기기" : "🔒 숨김 정보 보기"}</button></h3>
      ${showHidden ? `<table class="tb"><thead><tr><th>축 / 조건</th><th>레벨</th><th class="n">장수</th><th class="n">연출</th><th class="n">화풍(정제)</th><th class="n">오류</th></tr></thead><tbody>${an.axes.map(a => `<tr class="clickable" data-axis="${esc(a.images[0])}"><td>${esc(a.axis)}</td><td>${esc(a.level)}</td><td class="n">${a.n}</td><td class="n ${cls(a.direction)}">${A.round1(a.direction)}</td><td class="n ${cls(a.style)}">${A.round1(a.style)} <small class="hint">${a.styleN}장</small></td><td class="n ${cls(a.error)}">${A.round1(a.error)}</td></tr>`).join("")}</tbody></table>`
        : `<div class="locked">채점자가 어떤 축·레벨을 테스트하는지 모른 채 채점해야 해서 기본으로 숨겨 둬요. 실제 서버에서는 채점이 끝난 뒤나 관리자에게만 보여요.</div>`}` : ""}

    ${cmp ? `<h3 class="sec">회차 비교 <small>${prevRound.no}차 → ${round.no}차</small></h3>
      <div class="two" style="grid-template-columns:1fr 1fr"><table class="tb"><thead><tr><th>항목</th><th class="n">${prevRound.no}차</th><th class="n">${round.no}차</th><th class="n">변화</th></tr></thead><tbody>
        ${cmp.items.map(x => `<tr><td>${esc(x.name)}</td><td class="n">${A.round1(x.a)}</td><td class="n">${A.round1(x.b)}</td><td class="n ${x.d >= 0 ? "good" : "bad"}">${x.d >= 0 ? "+" : ""}${A.round1(x.d)}</td></tr>`).join("")}
        <tr><td>화풍 정제</td><td class="n">${A.round1(cmp.style.a)}</td><td class="n">${A.round1(cmp.style.b)}</td><td class="n ${cmp.style.d >= 0 ? "good" : "bad"}">${cmp.style.d >= 0 ? "+" : ""}${A.round1(cmp.style.d)}</td></tr></tbody></table>
        <table class="tb"><thead><tr><th>이슈 태그</th><th class="n">${prevRound.no}차</th><th class="n">${round.no}차</th><th class="n">변화</th></tr></thead><tbody>${cmp.tags.map(t => `<tr><td>${esc(t.tag)}</td><td class="n">${t.a}</td><td class="n">${t.b}</td><td class="n ${t.d <= 0 ? "good" : "bad"}">${t.d > 0 ? "+" : ""}${t.d}</td></tr>`).join("")}</tbody></table></div>` : ""}`;
    A.bindSetHead(set);
    A.$$("[data-img]").forEach(b => b.onclick = () => A.go(`/sets/${set.id}/review/${b.dataset.img}`));
    const mk = A.$("#moreCk"); if (mk) mk.onclick = () => { A.$$("tr.more").forEach(t => t.classList.add("show")); mk.remove(); };
    const h = A.$("#hid"); if (h) h.onclick = () => { showHidden = !showHidden; A.refresh(); };
    A.$("#xls").onclick = () => A.exporter.exportXlsx(set, round);
    A.$("#toReport").onclick = () => A.go(`/sets/${set.id}/report`);
  }
  A.views.analysis = { render };
})(window.App);
