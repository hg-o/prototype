/* S5 ③ 이미지 평가 — 한 장씩 평가. 평가 입력은 세트에 고정된 평가 템플릿으로 그린다.
   블라인드: 문항의 hidden(QA_MAP 축·레벨)은 이 화면에 절대 렌더하지 않는다.
   단축키: 1~5 점수 · 0 판정불가 · ↑/↓ 항목 이동 · ←/→ 이전/다음 · O 토글 · W 위키로 보내기 */
(function (A) {
  const { esc } = A;
  let listFilter = "todo", focusIdx = 0;

  const label = (p, im, set) => `${A.multiChar(set) && p.character ? p.character + " · " : ""}${p.qid}${(set.repeat || 1) > 1 ? " · " + im.rep : ""}`;
  const sumOf = (s, rub) => s ? rub.items.filter(i => i.type === "score").map(i => s.values?.[i.key] === "na" ? "–" : s.values?.[i.key] ?? "·").join("·") : "";
  const isDone = (s, rub) => s && rub.items.filter(i => i.type === "score").every(i => s.values?.[i.key] != null);
  function needReason(s, rub) {
    if (!s) return false; const r = rub.reasonRule || {};
    return rub.items.some(i => i.type === "score" && typeof s.values[i.key] === "number" && s.values[i.key] <= (r.scoreLte ?? 2)) || (r.flags || []).some(f => s.values[f]) || (r.checkX && (s.checks || []).includes("X"));
  }

  function render(set, rest) {
    const rub = A.tpl.rubricOf(set); const round = A.q.curRound(set);
    const imgs = round ? A.q.images(round.id).filter(i => i.status === "done") : [];
    if (!imgs.length) { A.V().innerHTML = A.setHead(set, "review") + `<div class="empty"><b>채점할 이미지가 없어요</b>② 이미지 생성에서 이미지를 먼저 만들어 주세요.</div>`; A.bindSetHead(set); return; }
    let cur = A.S.images[rest[0]];
    if (!cur || cur.roundId !== round.id) cur = imgs.find(i => !isDone(A.S.scores[i.id], rub)) || imgs[0];
    const idx = imgs.indexOf(cur); const p = A.S.prompts[cur.promptId];
    const s = A.S.scores[cur.id] || { id: cur.id, setId: set.id, roundId: round.id, values: {}, tag: null, checks: [], reason: "" };
    const done = imgs.filter(i => isDone(A.S.scores[i.id], rub)).length;
    const issueImgs = new Set(A.q.issues(i => i.setId === set.id).map(i => i.imageId));
    const lf = listFilter === "todo" && done === imgs.length ? "all" : listFilter;
    const shown = imgs.filter(i => lf === "all" || (lf === "todo" ? !isDone(A.S.scores[i.id], rub) || i.id === cur.id : issueImgs.has(i.id)));
    const prevRound = A.q.rounds(set.id).filter(r => r.no < round.no).slice(-1)[0];
    const prevImg = prevRound && A.q.images(prevRound.id).find(i => i.promptId === cur.promptId && i.rep === cur.rep);
    const prevScore = prevImg && A.S.scores[prevImg.id];
    const items = rub.items; const showChecks = rub.useChecks && p.checks?.length;

    A.V().innerHTML = A.setHead(set, "review") + `
    <div class="ev">
      <div><div class="seg" id="lf" style="width:100%;margin-bottom:8px">${[["todo", "미채점"], ["all", "전체"], ["issue", "이슈"]].map(([k, n]) => `<button data-f="${k}" class="${listFilter === k ? "on" : ""}" style="flex:1">${n}</button>`).join("")}</div>
        <div class="row" style="justify-content:space-between;font-size:12px;color:var(--muted)"><span>채점 ${done} / ${imgs.length}</span><span>${A.pct(done / imgs.length)}</span></div>
        <div class="prog" style="margin-bottom:10px"><span style="width:${done / imgs.length * 100}%"></span></div>
        <div class="plist" id="plist">${shown.map(i => { const pp = A.S.prompts[i.promptId], ss = A.S.scores[i.id], ok = isDone(ss, rub);
          return `<button class="pi${i.id === cur.id ? " on" : ""}${ok ? " ok" : ""}" data-id="${i.id}"><span class="t">${esc(label(pp, i, set))} ${issueImgs.has(i.id) ? `<span class="chip warnc">이슈</span>` : ""}</span><span class="d">${ok ? `✓ ${sumOf(ss, rub)}${ss.tag ? " · " + esc(ss.tag.replace(/\(.*\)/, "")) : ""}` : "미채점"} · ${A.typeName(pp.type)}</span></button>`; }).join("") || `<div class="saved">해당하는 이미지가 없어요</div>`}</div></div>

      <div>
        <div class="row" style="margin-bottom:12px"><h2 style="margin:0;font-size:18px">${esc(label(p, cur, set))}</h2><span class="chip${p.type === "profile" ? " g" : ""}">${A.typeName(p.type)}</span>${p.guard ? `<span class="chip guardc">※ 가드 행</span>` : ""}
          <span style="flex:1"></span><span class="saved" id="savedAt">${s.savedAt ? "저장됨 " + A.hhmm(s.savedAt) : ""}</span>
          <button class="btn" id="prev" ${idx <= 0 ? "disabled" : ""}>← 이전</button><button class="btn" id="next" ${idx >= imgs.length - 1 ? "disabled" : ""}>다음 →</button>
          <button class="btn danger" id="toWiki" title="W">위키로 보내기</button></div>
        <div class="eitem rv">
          <div><div class="eimg"><img src="${A.img.of(cur)}" alt="결과 이미지" id="mainImg"></div>
            <div class="saved" style="margin-top:6px">${esc(cur.fileName || "파일명 없음")} · ${idx + 1} / ${imgs.length}</div>
            ${set.refs?.length ? `<div style="margin-top:10px;font-size:12px;color:var(--muted)">레퍼런스</div><div class="refs">${set.refs.map(r => `<div class="thumb"><img src="${A.img.src(r)}" alt="레퍼런스"></div>`).join("")}</div>` : `<div class="saved" style="margin-top:10px">레퍼런스 없음</div>`}
            ${prevScore ? `<div class="others"><b>${prevRound.no}차 결과</b>: ${sumOf(prevScore, rub)}${prevScore.tag ? " · " + esc(prevScore.tag) : ""}${prevScore.reason ? `<br>${esc(prevScore.reason)}` : ""}</div>` : ""}
          </div>
          <div>
            <b>제시문</b><pre class="box" style="max-height:220px">${esc(p.body)}</pre>
            ${p.checkPoint ? `<div class="kpoint${p.guard ? " guard" : ""}"><b>확인할 지점</b> ${esc(p.checkPoint)}</div>` : ""}
            ${p.criteria ? `<details class="pr" style="margin:6px 0 4px"><summary>판별 기준 보기</summary><pre class="box">${esc(p.criteria)}</pre></details>` : ""}
            <div class="evform" id="evf">
              ${items.map((it, k) => itemHtml(it, k, s)).join("")}
              ${showChecks ? `<div class="crit" style="align-items:start"><span class="lb">지시 체크</span><div class="checks">${p.checks.map((c, i) => `<div class="ckrow"><span>${esc(c.text)}</span><div class="sc sm">${["O", "X"].map(v => `<button data-ck="${i}" data-v="${v}" class="${s.checks?.[i] === v ? "on" + (v === "X" ? " x" : "") : ""}">${v}</button>`).join("")}</div></div>`).join("")}
                <button class="btn sm" id="allO">남은 칸 모두 O</button></div></div>` : ""}
              <div class="crit" style="align-items:start"><span class="lb">이슈 태그</span><div class="tags" id="tags">${rub.tags.map(([t, d]) => `<button class="tg${s.tag === t ? " on" : ""}" data-tag="${esc(t)}" title="${esc(d)}">${esc(t)}</button>`).join("")}</div></div>
              <div class="crit" style="align-items:start"><span class="lb">사유</span><textarea class="in${needReason(s, rub) && !String(s.reason || "").trim() ? " need" : ""}" id="reason" placeholder="점수가 낮거나 O/X에 X가 있으면 꼭 적어 주세요">${esc(s.reason || "")}</textarea></div>
            </div>
            <p class="note" style="margin-top:10px">단축키 · 1~5 점수 · 0 판정불가 · ↑/↓ 항목 · ←/→ 이전/다음 · O 토글 · W 위키</p>
          </div>
        </div>
      </div>
    </div>`;
    A.bindSetHead(set);

    /* ---- 저장 ---- */
    const save = async () => {
      s.grader = A.S.me || "(이름 없음)"; s.savedAt = Date.now(); s.setId = set.id; s.roundId = round.id;
      await A.db.put("scores", s);
      if (round.status === "generated" || round.status === "ready" || round.status === "generating") { round.status = "reviewing"; A.db.put("rounds", round); }
      A.$("#savedAt").textContent = "저장됨 " + A.hhmm(s.savedAt);
      const nd = imgs.filter(i => isDone(A.S.scores[i.id], rub)).length; const tb = A.$('[data-step="review"] .tb-badge'); if (tb) tb.textContent = `${nd}/${imgs.length}`;
      A.$("#reason").classList.toggle("need", needReason(s, rub) && !String(s.reason || "").trim());
      const li = A.$(`.pi[data-id="${cur.id}"]`); if (li) { const ok = isDone(s, rub); li.classList.toggle("ok", ok); li.querySelector(".d").textContent = (ok ? `✓ ${sumOf(s, rub)}${s.tag ? " · " + s.tag.replace(/\(.*\)/, "") : ""}` : "미채점") + " · " + A.typeName(p.type); }
      if (!A.S.me) A.toast("오른쪽 위에서 작업자 이름을 넣어 주세요 (채점자로 기록돼요)");
    };
    const setFocus = k => { focusIdx = Math.max(0, Math.min(items.length - 1, k)); A.$$(".crit[data-k]").forEach(c => c.classList.toggle("focus", +c.dataset.k === focusIdx)); };
    setFocus(Math.min(focusIdx, items.length - 1));
    const setScore = (k, v, toggle = false) => {
      const it = items[k]; s.values[it.key] = toggle && s.values[it.key] === v ? null : v;
      const box = A.$(`.crit[data-k="${k}"]`);
      A.$$(".sc button", box).forEach(b => b.classList.toggle("on", String(s.values[it.key]) === b.dataset.v));
      A.$(`.rub[data-k="${k}"]`).textContent = rubText(it, s.values[it.key]); save();
    };
    const toggleFlag = k => { const it = items[k]; s.values[it.key] = !s.values[it.key]; A.$(`.crit[data-k="${k}"] .tg`).classList.toggle("on", s.values[it.key]); save(); };

    A.$$(".crit[data-k]").forEach(box => {
      const k = +box.dataset.k, it = items[k];
      box.onclick = () => setFocus(k);
      A.$$(".sc button", box).forEach(b => b.onclick = () => setScore(k, b.dataset.v === "na" ? "na" : +b.dataset.v, true));
      if (it.type === "flag") A.$(".tg", box).onclick = () => toggleFlag(k);
      if (it.type === "multiflag") A.$$(".tg", box).forEach(b => b.onclick = () => { const arr = s.values[it.key] ||= []; const o = b.dataset.o; const i = arr.indexOf(o); i >= 0 ? arr.splice(i, 1) : arr.push(o); b.classList.toggle("on", i < 0); save(); });
    });
    A.$$("[data-ck]").forEach(b => b.onclick = () => { const i = +b.dataset.ck; s.checks ||= []; s.checks[i] = s.checks[i] === b.dataset.v ? null : b.dataset.v; A.$$(`[data-ck="${i}"]`).forEach(x => { x.classList.toggle("on", s.checks[i] === x.dataset.v); x.classList.toggle("x", s.checks[i] === "X" && x.dataset.v === "X"); }); save(); });
    const ao = A.$("#allO"); if (ao) ao.onclick = () => { s.checks ||= []; p.checks.forEach((c, i) => { if (!s.checks[i]) s.checks[i] = "O"; }); save(); A.refresh(); };
    A.$$("#tags .tg").forEach(b => b.onclick = () => { s.tag = s.tag === b.dataset.tag ? null : b.dataset.tag; A.$$("#tags .tg").forEach(x => x.classList.toggle("on", x.dataset.tag === s.tag)); save(); });
    let rt = null; A.$("#reason").oninput = e => { s.reason = e.target.value; clearTimeout(rt); rt = setTimeout(save, 400); };

    const goto = i => { const im = imgs[i]; if (im) A.go(`/sets/${set.id}/review/${im.id}`); };
    A.$("#prev").onclick = () => goto(idx - 1); A.$("#next").onclick = () => goto(idx + 1);
    A.$$("#plist .pi").forEach(b => b.onclick = () => A.go(`/sets/${set.id}/review/${b.dataset.id}`));
    A.$$("#lf button").forEach(b => b.onclick = () => { listFilter = b.dataset.f; A.refresh(); });
    A.$("#mainImg").onclick = e => A.zoom(e.target.src);
    A.$$(".refs img").forEach(m => m.onclick = () => A.zoom(m.src));
    A.$("#toWiki").onclick = () => A.views.wiki.issueModal({ set, image: cur, score: s });
    A.$(".pi.on")?.scrollIntoView({ block: "nearest" });

    const onKey = e => {
      if (document.querySelector(".ov,.zoom")) return;
      if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) { if (e.key === "Escape") e.target.blur(); return; }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const it = items[focusIdx];
      if (/^[1-5]$/.test(e.key) && it?.type === "score") { e.preventDefault(); setScore(focusIdx, +e.key); const nk = items.findIndex((x, j) => j > focusIdx && x.type === "score"); if (nk >= 0) setFocus(nk); }
      else if (e.key === "0" && it?.allowNA) { e.preventDefault(); setScore(focusIdx, "na"); }
      else if ((e.key === "o" || e.key === "O") && it?.type === "flag") { e.preventDefault(); toggleFlag(focusIdx); }
      else if (e.key === "ArrowDown") { e.preventDefault(); setFocus(focusIdx + 1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); setFocus(focusIdx - 1); }
      else if (e.key === "ArrowRight") { e.preventDefault(); focusIdx = 0; goto(idx + 1); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); focusIdx = 0; goto(idx - 1); }
      else if (e.key === "w" || e.key === "W") { e.preventDefault(); A.$("#toWiki").click(); }
    };
    document.addEventListener("keydown", onKey); A.cleanup.push(() => document.removeEventListener("keydown", onKey));
  }

  function rubText(it, v) {
    if (v == null) return it.desc || "";
    if (v === "na") return `${it.naLabel || "판정불가"}: ${it.naDesc || ""}`;
    return `${v}점: ${it.scale?.[v] || ""}`;
  }
  function itemHtml(it, k, s) {
    const v = s.values?.[it.key];
    if (it.type === "score") return `<div class="crit" data-k="${k}"><span class="lb" title="${esc(it.desc || "")}">${esc(it.name)}</span><div class="sc">${[1, 2, 3, 4, 5].map(n => `<button data-v="${n}" class="${v === n ? "on" : ""}" title="${esc(it.scale?.[n] || "")}">${n}</button>`).join("")}${it.allowNA ? `<button data-v="na" class="na${v === "na" ? " on" : ""}" title="${esc(it.naDesc || "")}">${esc(it.naLabel || "판정불가")}</button>` : ""}</div><div class="rub" data-k="${k}">${esc(rubText(it, v))}</div></div>`;
    if (it.type === "flag") return `<div class="crit" data-k="${k}"><span class="lb" title="${esc(it.desc || "")}">${esc(it.name)}</span><div class="row"><button class="tg${v ? " on" : ""}">O 해당</button><span class="hint">${esc(it.desc || "")}</span></div></div>`;
    if (it.type === "multiflag") return `<div class="crit" data-k="${k}"><span class="lb" title="${esc(it.desc || "")}">${esc(it.name)}</span><div class="tags" style="margin:0">${it.options.map(o => `<button class="tg${(v || []).includes(o) ? " on" : ""}" data-o="${esc(o)}">${esc(o)}</button>`).join("")}</div></div>`;
    return "";
  }
  A.views.review = { render, isDone };
})(window.App);
