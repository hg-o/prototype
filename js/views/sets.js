/* S1 세트 목록 · S2 새 세트 — 참고 HTML의 '작업 목록'(카드 그리드)·'새로 등록'(폼) 구조 */
(function (A) {
  const { esc } = A;
  let filter = "all";
  const STATUS_GROUP = { ready: "prep", generating: "gen", generated: "review", reviewing: "review", analyzed: "done", reported: "done", fix: "done", closed: "done" };

  function cardStats(set) {
    const r = A.q.curRound(set); const imgs = r ? A.q.images(r.id) : [];
    const scored = imgs.filter(i => A.S.scores[i.id]).length;
    const thumb = imgs.find(i => i.blobId && A.S.blobs[i.blobId]) || imgs[0];
    let style = null; if (scored) { try { style = A.analysis.forRound(set, r.id).styleRefined; } catch (e) { } }
    return { r, imgs, scored, thumb, style, prompts: A.q.prompts(set.id).length };
  }

  function list() {
    const sets = A.q.sets();
    const shown = sets.filter(s => filter === "all" || STATUS_GROUP[A.q.curRound(s)?.status || "ready"] === filter);
    A.V().innerHTML = `<h1>QA 세트</h1><p class="sub">시험지(엑셀)마다 세트를 하나 만들어요. 세트 안에서 프롬프트 → 생성 → 채점 → 분석 → 보고서 순서로 진행해요.</p>
    <div class="bar"><button class="btn pri" id="new">+ 새 세트</button><button class="btn" id="sample">샘플 세트 불러오기</button><span style="flex:1"></span>
      <div class="seg" id="flt">${[["all", "전체"], ["prep", "준비"], ["gen", "생성 중"], ["review", "채점 중"], ["done", "완료"]].map(([k, n]) => `<button data-f="${k}" class="${filter === k ? "on" : ""}">${n}</button>`).join("")}</div></div>
    ${shown.length ? `<div class="grid">${shown.map(s => {
      const c = cardStats(s); const st = c.r?.status || "ready"; const prog = c.imgs.length ? c.scored / c.imgs.length : 0;
      return `<button class="card" data-id="${s.id}"><div class="im">${c.thumb ? `<img src="${A.img.of(c.thumb)}" alt="">` : `<div class="noimg">이미지 없음</div>`}<span class="badge">${esc(A.ROUND_STATUS[st] || st)}</span></div>
        <div class="meta"><span class="nm">${esc(A.setTitle(s))}</span>
        <span class="row">${s.code ? `<span class="chip">${esc(s.code)}</span>` : ""}<span class="chip">${esc(A.S.templates[s.templateId]?.name || "–")}</span>${c.r?.no > 1 ? `<span class="chip g">${c.r.no}차</span>` : ""}</span>
        <span class="when"><span>문항 ${c.prompts} × ${s.repeat || 1}</span><span>채점 ${c.scored}/${c.imgs.length}</span></span>
        <div class="prog"><span style="width:${Math.round(prog * 100)}%"></span></div>
        <span class="when"><span>화풍 정제 평균</span><b style="color:var(--text)">${A.round1(c.style)}</b></span></div></button>`;
    }).join("")}</div>`
        : `<div class="empty"><b>${sets.length ? "이 상태의 세트가 없어요" : "아직 세트가 없어요"}</b>새 세트를 만들거나, 샘플 세트를 불러와 바로 둘러볼 수 있어요.</div>`}`;
    A.$$(".card").forEach(c => c.onclick = () => A.go(`/sets/${c.dataset.id}/${defaultStep(A.S.sets[c.dataset.id])}`));
    A.$$("#flt button").forEach(b => b.onclick = () => { filter = b.dataset.f; list(); });
    A.$("#new").onclick = () => A.go("/sets/new");
    A.$("#sample").onclick = sampleModal;
  }
  function defaultStep(set) {
    const r = A.q.curRound(set); if (!A.q.prompts(set.id).length) return "prompts";
    const imgs = r ? A.q.images(r.id) : []; if (!imgs.length || imgs.some(i => i.status !== "done")) return "generate";
    return imgs.every(i => A.S.scores[i.id]) ? "analysis" : "review";
  }

  function sampleModal() {
    const ov = A.modal(`<div class="row" style="justify-content:space-between"><h2>샘플 세트 불러오기</h2><button class="btn" data-close>닫기</button></div>
      <p class="sub">실제 채점지 엑셀로 세트를 만들어요. 업로드할 때와 같은 파서로 읽어요.</p>
      <div class="plist">${(window.SAMPLE_SETS || []).map(s => `<button class="pi" data-k="${s.key}"><span class="t">${esc(s.label)}</span><span class="d">${esc(s.file)}${s.withScores ? " · 점수 포함" : " · 점수 빼고 문항만"}</span></button>`).join("")}</div>`);
    A.$$("[data-k]", ov).forEach(b => b.onclick = async () => {
      b.disabled = true; b.querySelector(".d").textContent = "불러오는 중…";
      try { const set = await loadSample(window.SAMPLE_SETS.find(x => x.key === b.dataset.k)); ov.remove(); A.toast("샘플 세트를 만들었어요"); A.go(`/sets/${set.id}/${defaultStep(set)}`); }
      catch (e) { console.error(e); A.toast("불러오지 못했어요: " + e.message); b.disabled = false; }
    });
  }
  async function loadSample(s) {
    const bin = atob(s.b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    const parsed = await A.importer.parseFile(new File([u], s.file));
    const set = { id: A.uid(), ip: "", characters: [], model: "gpt-image-2", quality: "medium", templateId: A.tpl.latest(parsed.templateFamily || "rubric-style").id, repeat: parsed.repeat, refs: [], createdAt: Date.now(), createdBy: A.S.me || "샘플" };
    await A.importer.apply(set, parsed, { withScores: s.withScores });
    return set;
  }

  /* ---------- S2 새 세트 ---------- */
  let draft = null;
  function create() {
    const d = draft ??= { ip: "", characters: "", model: "gpt-image-2", quality: "medium", templateFamily: "rubric-style", repeat: 1, refs: [] };
    const rubrics = A.tpl.families("rubric");
    const ips = [...new Set(A.q.sets().map(s => s.ip).filter(Boolean))], chars = [...new Set(A.q.sets().flatMap(s => s.characters || []))];
    A.V().innerHTML = `<h1>새 세트</h1><p class="sub">세트 정보를 넣고 만들면 ① 프롬프트로 넘어가요. IP·캐릭터는 엑셀을 올리면 자동으로 채워지니 비워 둬도 돼요.</p>
    <div class="form">
      <div class="f"><label>IP</label><input class="in" id="fip" list="iplist" value="${esc(d.ip)}" placeholder="예: 가비지타임"><datalist id="iplist">${ips.map(c => `<option value="${esc(c)}">`).join("")}</datalist></div>
      <div class="f"><label>캐릭터</label><input class="in" id="fch" list="chlist" value="${esc(d.characters)}" placeholder="쉼표로 구분, 최대 4명 (예: 박병찬, 성준수)"><datalist id="chlist">${chars.map(c => `<option value="${esc(c)}">`).join("")}</datalist></div>
      <div class="f"><label>모델·빌드</label><input class="in" id="fmodel" value="${esc(d.model)}"></div>
      <div class="f"><label>퀄리티</label><div class="seg" id="fq">${["low", "medium", "high"].map(q => `<button data-q="${q}" class="${d.quality === q ? "on" : ""}">${q}</button>`).join("")}</div></div>
      <div class="f"><label>평가 템플릿<i>*</i></label><select class="in" id="ftpl">${rubrics.map(t => `<option value="${t.family}" ${d.templateFamily === t.family ? "selected" : ""}>${esc(t.name)} ${esc(t.version)} — ${esc(t.note || "")}</option>`).join("")}</select><span class="hint">세트를 만들 때 이 버전으로 고정돼요. 나중에 템플릿이 바뀌어도 이 세트 결과는 그대로예요.</span></div>
      <div class="f"><label>반복 수</label><input class="in" type="number" min="1" max="5" id="frep" value="${d.repeat}"><span class="hint">문항 하나를 몇 장 생성할지 (지시 QA는 3)</span></div>
      <div class="f full"><label>레퍼런스 이미지</label><div class="drop" id="dref"><span class="msg">원작 레퍼런스를 끌어다 놓거나 <button class="btn" data-pick>파일 선택</button> · 이 칸을 누른 뒤 Ctrl+V로 붙여넣기</span><div class="thumbs" id="trefs"></div></div></div>
      <div class="f full"><div class="row"><button class="btn pri" id="fsave">세트 만들기</button><button class="btn" id="fcancel">취소</button><span class="saved" id="fstat"></span></div></div>
    </div>`;
    const bind = (id, k) => A.$("#" + id).oninput = e => d[k] = e.target.value;
    bind("fip", "ip"); bind("fch", "characters"); bind("fmodel", "model"); bind("frep", "repeat");
    A.$("#ftpl").onchange = e => { d.templateFamily = e.target.value; if (d.templateFamily === "rubric-instruction" && +d.repeat === 1) { d.repeat = 3; A.$("#frep").value = 3; } };
    A.$$("#fq button").forEach(b => b.onclick = () => { d.quality = b.dataset.q; A.$$("#fq button").forEach(x => x.classList.toggle("on", x === b)); });
    const draw = () => { const t = A.$("#trefs"); t.innerHTML = d.refs.map((x, i) => `<div class="thumb"><img src="data:${x.mime};base64,${x.data}" alt=""><button class="x" data-i="${i}" aria-label="삭제">×</button></div>`).join(""); A.$$(".x", t).forEach(b => b.onclick = () => { d.refs.splice(+b.dataset.i, 1); draw(); }); };
    draw();
    const add = async files => { for (const f of files) { if (!f.type.startsWith("image/")) continue; try { const p = await A.img.prepare(f, 1200); if (!d.refs.some(x => x.id === p.id)) d.refs.push(p); } catch (e) { A.toast("이미지를 읽지 못했어요: " + f.name); } } draw(); };
    const z = A.$("#dref"); z.tabIndex = 0;
    z.ondragover = e => { e.preventDefault(); z.classList.add("over"); }; z.ondragleave = () => z.classList.remove("over");
    z.ondrop = e => { e.preventDefault(); z.classList.remove("over"); add(e.dataTransfer.files); };
    z.onpaste = e => { const fs = [...e.clipboardData.items].filter(i => i.kind === "file").map(i => i.getAsFile()); if (fs.length) { e.preventDefault(); add(fs); } };
    A.$("[data-pick]").onclick = async e => { e.preventDefault(); add(await A.pickFiles({ accept: "image/*" })); };
    A.$("#fcancel").onclick = () => { draft = null; A.go("/sets"); };
    A.$("#fsave").onclick = async () => {
      const chars = d.characters.split(",").map(s => s.trim()).filter(Boolean);
      if (chars.length > 4) { A.$("#fstat").textContent = "캐릭터는 최대 4명이에요"; A.$("#fstat").style.color = "var(--warn)"; return; }
      for (const r of d.refs) await A.db.put("blobs", r);
      const set = { id: A.uid(), ip: d.ip.trim(), characters: chars, model: d.model.trim(), quality: d.quality, templateId: A.tpl.latest(d.templateFamily).id, repeat: Math.max(1, Math.min(5, +d.repeat || 1)), refs: d.refs.map(r => r.id), createdAt: Date.now(), createdBy: A.S.me };
      const round = { id: A.uid(), setId: set.id, no: 1, model: set.model, genSettings: JSON.parse(JSON.stringify(A.tpl.preset())), status: "ready", note: "", createdAt: Date.now() };
      set.currentRoundId = round.id;
      await A.db.put("sets", set); await A.db.put("rounds", round);
      draft = null; A.toast("세트를 만들었어요"); A.go(`/sets/${set.id}/prompts`);
    };
  }

  A.views.sets = { list, create, loadSample };
})(window.App);
