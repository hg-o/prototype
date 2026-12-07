/* S1 QA Home(IP 목록) → IP별 세트 목록 · S2 새 세트 — 참고 HTML의 '작업 목록'(카드 그리드)·'새로 등록'(폼) 구조 */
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

  /* ---------- S1 QA Home: IP 썸네일 ---------- */
  function ipStats(g) {
    let total = 0, scored = 0, auto = null;
    for (const s of g.sets) { const r = A.q.curRound(s); const imgs = r ? A.q.images(r.id) : []; total += imgs.length; scored += imgs.filter(i => A.S.scores[i.id]).length; auto ||= imgs.find(i => i.blobId && A.S.blobs[i.blobId]); }
    const src = g.rec?.thumb && A.S.blobs[g.rec.thumb] ? A.img.src(g.rec.thumb) : auto ? A.img.of(auto) : "";
    return { total, scored, src };
  }
  function home() {
    const ips = A.q.ips();
    A.V().innerHTML = `<h1>QA Home</h1><p class="sub">IP를 고르면 그 IP의 QA 세트가 나와요. 세트에 적힌 IP 이름이 같으면 한 IP로 묶여요.</p>
    <div class="bar"><button class="btn pri" id="newIp">+ 새 IP</button><button class="btn" id="sample">샘플 세트 불러오기</button></div>
    ${ips.length ? `<div class="grid">${ips.map((g, i) => {
      const c = ipStats(g); const prog = c.total ? c.scored / c.total : 0;
      return `<button class="card ipc" data-i="${i}"><div class="im">${c.src ? `<img src="${c.src}" alt="">` : `<div class="noimg">썸네일 없음</div>`}<span class="badge">세트 ${g.sets.length}</span></div>
        <div class="meta"><span class="nm">${esc(A.ipLabel(g.name))}</span>
        ${ipChips(g.rec) ? `<span class="row">${ipChips(g.rec)}</span>` : ""}
        ${ipChars(g).length ? `<span class="row names">${nameChips(ipChars(g), 8)}</span>` : ""}
        <span class="when"><span>세트 ${g.sets.length}개</span><span>채점 ${c.scored}/${c.total}</span></span>
        <div class="prog"><span style="width:${Math.round(prog * 100)}%"></span></div></div></button>`;
    }).join("")}</div>`
        : `<div class="empty"><b>아직 IP가 없어요</b>새 IP를 만들거나, 샘플 세트를 불러와 바로 둘러볼 수 있어요.</div>`}`;
    A.$$(".card").forEach(c => c.onclick = () => A.go(A.ipPath(ips[+c.dataset.i].name)));
    A.$("#newIp").onclick = () => ipModal(null);
    A.$("#sample").onclick = sampleModal;
  }

  /* 새 IP: Webtoon Title · Target · Genre · Age를 모두 골라야 Create가 켜진다. IP 편집: 이름·분류·썸네일 */
  const TITLES = [["별정직 공무원", 826341], ["해시태그는 첫사랑", 844730], ["가비지타임", 703844], ["이직로그", 837659], ["작전명 순정", 793275], ["다정한 침입자", 840839], ["내 최애는 막차를 탄다", 834896]];
  const TARGETS = ["여성향", "남성향", "전체"], GENRES = ["로맨스", "로맨스판타지", "현대판타지", "현대", "아이돌", "스릴러", "모험", "판타지", "이세계", "기타"], AGES = ["미성년", "기본"];
  /* IP의 캐릭터 = Projects에서 같은 작품 번호에 등록된 캐릭터. 작품을 모르는 예전 IP는 세트에 적힌 캐릭터로 대신한다 */
  const ipTitleId = g => g.rec?.titleId || (TITLES.find(t => t[0] === g.name) || [])[1] || null;
  const ipChars = g => { const id = ipTitleId(g); return id ? A.proj.byTitle(id).map(c => c.name) : [...new Set(g.sets.flatMap(s => s.characters || []))]; };
  const nameChips = (names, max = 99) => names.slice(0, max).map(n => `<span class="chip">${esc(n)}</span>`).join("") + (names.length > max ? `<span class="chip g">+${names.length - max}</span>` : "");
  const ipChips = rec => rec ? [rec.target, rec.genre, rec.age].filter(Boolean).map(x => `<span class="chip">${esc(x)}</span>`).join("") : "";
  function ipModal(g) {
    const r = g?.rec;
    const d = { name: g?.name || "", titleId: (g && ipTitleId(g)) || null, target: r?.target || "", genre: r?.genre || "", age: r?.age || "", thumb: r?.thumb ? A.S.blobs[r.thumb] || null : null };
    const seg = (id, opts, cur) => `<div class="seg" id="${id}">${opts.map(o => `<button data-v="${esc(o)}" class="${cur === o ? "on" : ""}">${esc(o)}</button>`).join("")}</div>`;
    const ov = A.modal(`<div class="row" style="justify-content:space-between"><h2>${g ? "IP 편집" : "새 IP"}</h2><button class="btn" data-close>닫기</button></div>
      <p class="sub">${g ? "이름을 바꾸면 이 IP의 세트도 모두 새 이름으로 바뀌어요." : "네 가지를 모두 고르면 Create 버튼이 켜져요."}</p>
      <div class="form" style="grid-template-columns:1fr">
        ${g ? `<div class="f"><label>IP 이름<i>*</i></label><input class="in" id="ipName" value="${esc(d.name)}" placeholder="예: 가비지타임"></div>`
        : `<div class="f"><label>Webtoon Title<i>*</i></label><select class="in" id="ipTitle"><option value="">선택</option>${TITLES.map(([n, id]) => { const used = !!A.q.ipRec(n); return `<option value="${id}" ${used ? "disabled" : ""}>${esc(n)} (${id})${used ? " — 이미 있음" : ""}</option>`; }).join("")}</select></div>`}
        <div class="f"${g && !d.titleId ? " hidden" : ""}><label>Character List</label><div class="clist" id="ipChars"></div><span class="hint">캐릭터를 추가하려면 Projects에서 Add Character를 해야 해요.</span></div>
        <div class="f"><label>Target${g ? "" : "<i>*</i>"}</label>${seg("ipTarget", TARGETS, d.target)}</div>
        <div class="f"><label>Genre${g ? "" : "<i>*</i>"}</label><select class="in" id="ipGenre"><option value="">선택</option>${GENRES.map(x => `<option ${d.genre === x ? "selected" : ""}>${esc(x)}</option>`).join("")}</select></div>
        <div class="f"><label>Age${g ? "" : "<i>*</i>"}</label>${seg("ipAge", AGES, d.age)}</div>
        <div class="f"><label>썸네일 <span class="hint" style="font-weight:400">선택</span></label><div class="drop" id="ipDrop"><span class="msg">이미지를 끌어다 놓거나 <button class="btn" data-pick>파일 선택</button> · 이 칸을 누른 뒤 Ctrl+V로 붙여넣기</span><div class="thumbs" id="ipThumb"></div></div><span class="hint">비워 두면 이 IP 세트의 첫 결과 이미지를 썸네일로 써요.</span></div>
        <div class="f"><div class="row"><button class="btn pri" id="ipSave">${g ? "저장" : "Create"}</button>${r ? `<button class="btn" id="ipDel" ${g.sets.length ? "disabled" : ""}>IP 삭제</button>` : ""}<span class="saved" id="ipStat"></span></div>
          ${r && g.sets.length ? `<span class="hint">세트가 남아 있는 IP는 지울 수 없어요. 세트를 먼저 지워 주세요.</span>` : ""}</div>
      </div>`);
    ov.firstElementChild.style.maxWidth = "560px";
    const saveBtn = A.$("#ipSave", ov);
    /* Character List: 고른 작품에 Projects에서 등록된 캐릭터. 맨 아래 +는 Projects의 Add Character 창으로 간다 */
    const drawChars = () => {
      const box = A.$("#ipChars", ov);
      if (!d.titleId) { box.innerHTML = `<span class="hint">Webtoon Title을 고르면 Projects에 등록된 캐릭터가 나와요.</span>`; return; }
      const names = A.proj.byTitle(d.titleId).map(c => c.name);
      box.innerHTML = `${names.length ? `<div class="row names">${nameChips(names)}</div>` : `<span class="hint">이 작품에 등록된 캐릭터가 없어요.</span>`}<button class="add" id="ipAddChar" title="Projects에서 Add Character" aria-label="캐릭터 추가">+</button>`;
      A.$("#ipAddChar", ov).onclick = () => { ov.remove(); A.go("/projects/add/" + d.titleId); };
    };
    drawChars();
    const ready = () => g ? !!d.name.trim() : !!(d.titleId && d.target && d.genre && d.age);
    const sync = () => { saveBtn.disabled = !ready(); };
    const name = A.$("#ipName", ov), title = A.$("#ipTitle", ov);
    if (name) { name.focus(); name.oninput = () => { d.name = name.value; sync(); }; }
    if (title) { title.focus(); title.onchange = () => { const t = TITLES.find(x => String(x[1]) === title.value); d.titleId = t ? t[1] : null; d.name = t ? t[0] : ""; drawChars(); sync(); }; }
    const bindSeg = (id, k) => A.$$(`#${id} button`, ov).forEach(b => b.onclick = () => { d[k] = b.dataset.v; A.$$(`#${id} button`, ov).forEach(x => x.classList.toggle("on", x === b)); sync(); });
    bindSeg("ipTarget", "target"); bindSeg("ipAge", "age");
    A.$("#ipGenre", ov).onchange = e => { d.genre = e.target.value; sync(); };
    sync();
    const draw = () => { const t = A.$("#ipThumb", ov); t.innerHTML = d.thumb ? `<div class="thumb"><img src="data:${d.thumb.mime};base64,${d.thumb.data}" alt=""><button class="x" aria-label="삭제">×</button></div>` : ""; const x = A.$(".x", t); if (x) x.onclick = () => { d.thumb = null; draw(); }; };
    draw();
    const add = async files => { const f = [...files].find(x => x.type.startsWith("image/")); if (!f) return; try { d.thumb = await A.img.prepare(f, 800); draw(); } catch (e) { A.toast("이미지를 읽지 못했어요: " + f.name); } };
    const z = A.$("#ipDrop", ov); z.tabIndex = 0;
    z.ondragover = e => { e.preventDefault(); z.classList.add("over"); }; z.ondragleave = () => z.classList.remove("over");
    z.ondrop = e => { e.preventDefault(); z.classList.remove("over"); add(e.dataTransfer.files); };
    z.onpaste = e => { const fs = [...e.clipboardData.items].filter(i => i.kind === "file").map(i => i.getAsFile()); if (fs.length) { e.preventDefault(); add(fs); } };
    A.$("[data-pick]", ov).onclick = async e => { e.preventDefault(); add(await A.pickFiles({ accept: "image/*", multiple: false })); };
    const err = t => { const st = A.$("#ipStat", ov); st.textContent = t; st.style.color = "var(--warn)"; };
    const save = async () => {
      if (!ready()) return;
      const n = d.name.trim();
      /* 새 IP: 같은 이름의 세트 묶음만 있으면 그 묶음에 정보를 붙인다. 편집: 다른 IP와 이름이 겹치면 막는다 */
      if (g ? n !== g.name && A.q.ip(n) : A.q.ipRec(n)) return err("이미 있는 IP 이름이에요");
      if (d.thumb) await A.db.put("blobs", d.thumb);
      const rec = r || { id: A.uid(), createdAt: Date.now() };
      Object.assign(rec, { name: n, titleId: d.titleId, target: d.target, genre: d.genre, age: d.age, thumb: d.thumb?.id || null });
      await A.db.put("ips", rec);
      if (g && g.name !== n) for (const x of g.sets) { x.ip = n; await A.db.put("sets", x); }
      ov.remove(); A.toast(g ? "IP를 저장했어요" : "IP를 만들었어요"); A.go(A.ipPath(n));
    };
    saveBtn.onclick = save; if (name) name.onkeydown = e => { if (e.key === "Enter") save(); };
    const del = A.$("#ipDel", ov); if (del) del.onclick = async () => { if (!confirm(`'${g.name}' IP를 지울까요?`)) return; await A.db.del("ips", r.id); ov.remove(); A.toast("삭제됨"); A.go("/sets"); };
  }

  /* ---------- IP별 세트 목록 ---------- */
  function ip(name) {
    const g = A.q.ip(name); if (!g) { A.go("/sets"); return; }
    const sets = g.sets;
    const shown = sets.filter(s => filter === "all" || STATUS_GROUP[A.q.curRound(s)?.status || "ready"] === filter);
    A.V().innerHTML = `<h1>${esc(A.ipLabel(name))}</h1>${ipChips(g.rec) ? `<div class="row" style="margin:-4px 0 8px">${g.rec.titleId ? `<span class="chip">${g.rec.titleId}</span>` : ""}${ipChips(g.rec)}</div>` : ""}<p class="sub">시험지(엑셀)마다 세트를 하나 만들어요. 세트 안에서 프롬프트 → 생성 → 채점 → 분석 → 보고서 순서로 진행해요.</p>
    <div class="bar"><button class="btn" id="back">‹ QA Home</button><button class="btn pri" id="new">+ 새 세트</button><button class="btn" id="editIp">${name ? "IP 편집" : "IP 이름 지정"}</button><span style="flex:1"></span>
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
        : `<div class="empty"><b>${sets.length ? "이 상태의 세트가 없어요" : "이 IP에는 아직 세트가 없어요"}</b>새 세트를 만들어 시작해 보세요.</div>`}`;
    A.$$(".card").forEach(c => c.onclick = () => A.go(`/sets/${c.dataset.id}/${defaultStep(A.S.sets[c.dataset.id])}`));
    A.$$("#flt button").forEach(b => b.onclick = () => { filter = b.dataset.f; ip(name); });
    A.$("#back").onclick = () => A.go("/sets");
    A.$("#new").onclick = () => { draft = newDraft(name); A.go("/sets/new"); };
    A.$("#editIp").onclick = () => ipModal(g);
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
  const newDraft = (ip = "") => ({ ip, from: ip, characters: "", model: "gpt-image-2", quality: "medium", templateFamily: "rubric-style", repeat: 1, refs: [] });
  function create() {
    const d = draft ??= newDraft();
    const rubrics = A.tpl.families("rubric");
    const ips = A.q.ips().map(g => g.name).filter(Boolean), chars = [...new Set(A.q.sets().flatMap(s => s.characters || []))];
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
    A.$("#fcancel").onclick = () => { draft = null; A.go(d.from ? A.ipPath(d.from) : "/sets"); };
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

  A.views.sets = { home, ip, create, loadSample };
})(window.App);
