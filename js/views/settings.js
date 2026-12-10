/* S9·S10 설정 — 평가 템플릿 · 위키 카테고리 · feature 수정 프롬프트 · 생성 프리셋
   모든 템플릿은 저장할 때 새 버전으로 쌓인다. 세트는 만들 때의 평가 템플릿 버전을 계속 쓴다. */
(function (A) {
  const { esc } = A;
  const TABS = [["rubric", "평가 템플릿"], ["wiki", "위키 카테고리"], ["fix", "feature 수정 프롬프트"], ["preset", "생성 프리셋"]];
  const TYPES = [["score", "점수 1~5"], ["flag", "O 체크"], ["multiflag", "O 여러 개"]];
  let sel = null, draft = null;   // 평가 템플릿 편집 상태
  const clone = o => JSON.parse(JSON.stringify(o));

  function render(tab) {
    A.V().innerHTML = `<h1>설정</h1><p class="sub">평가 항목·위키 양식·수정 프롬프트는 자주 바뀌어서 코드가 아니라 템플릿으로 관리해요. 저장하면 새 버전이 생기고, 이전 버전은 그대로 남아요.</p>
      <div class="tabs">${TABS.map(([k, n]) => `<button class="tab${k === tab ? " on" : ""}" data-t="${k}">${n}</button>`).join("")}</div><div id="sv"></div>`;
    A.$$("[data-t]").forEach(b => b.onclick = () => { draft = null; A.go("/settings/" + b.dataset.t); });
    ({ rubric, wiki, fix, preset })[tab]?.(A.$("#sv"));
  }
  const versionList = fam => `<div class="vlist">${A.tpl.versions(fam).map((t, i) => `<div><b>${esc(t.version)}</b>${i === 0 ? ` <span class="chip g">최신</span>` : ""} <small class="hint">${A.dt(t.createdAt)}</small>${t.note ? `<br><small>${esc(t.note)}</small>` : ""}</div>`).join("")}</div>`;
  const saveBar = (base) => `<div class="row savebar"><label>새 버전 이름 <input class="in" id="ver" value="${esc(A.tpl.nextVersion(base.version))}" style="width:120px"></label><input class="in" id="vnote" placeholder="무엇을 바꿨는지 (선택)" style="flex:1;min-width:200px"><button class="btn pri" id="vsave">새 버전으로 저장</button></div>`;
  async function doSave(base, body) {
    try { const t = await A.tpl.saveVersion(base, body, A.$("#ver").value.trim(), A.$("#vnote").value.trim()); A.toast(`${t.name} ${t.version} 저장됨`); draft = null; return t; }
    catch (e) { A.toast(e.message); return null; }
  }

  /* ---------- 평가 템플릿 ---------- */
  function rubric(box) {
    const fams = A.tpl.families("rubric");
    sel = sel && fams.some(f => f.family === sel) ? sel : fams[0].family;
    const base = A.tpl.latest(sel);
    draft = draft && draft._fam === sel ? draft : { _fam: sel, name: base.name, ...clone(base.body) };
    const usage = A.q.sets().filter(s => A.S.templates[s.templateId]?.family === sel);
    const byVer = A.groupBy(usage, s => A.S.templates[s.templateId].version);
    box.innerHTML = `<div class="ev" style="grid-template-columns:240px minmax(0,1fr)">
      <div><div class="plist">${fams.map(f => `<button class="pi${f.family === sel ? " on" : ""}" data-f="${f.family}"><span class="t">${esc(f.name)}</span><span class="d">최신 ${esc(f.version)} · 항목 ${f.body.items.length} · 태그 ${f.body.tags.length}</span></button>`).join("")}</div>
        <button class="btn" id="dup" style="margin-top:10px;width:100%">이 템플릿 복제해서 새로 만들기</button>
        <h4 style="margin:18px 0 6px">버전</h4>${versionList(sel)}
        <h4 style="margin:18px 0 6px">쓰는 세트</h4><div class="saved">${usage.length ? Object.entries(byVer).map(([v, l]) => `${esc(v)}: ${l.length}개`).join("<br>") : "없음"}</div></div>
      <div>
        <h3 class="sec" style="margin-top:0">평가 항목 <small>채점 화면에 이 순서로 나와요</small></h3>
        <div id="items">${draft.items.map((it, i) => itemEditor(it, i, draft.items.length)).join("")}</div>
        <button class="btn" id="addItem">+ 항목 추가</button>
        <div class="two" style="grid-template-columns:1fr 1fr;margin-top:22px">
          <div><h3 class="sec" style="margin-top:0">이슈 태그 <small>한 줄에 하나 · "이름 | 설명"</small></h3><textarea class="in log" id="tags" style="min-height:260px">${esc(draft.tags.map(([n, d]) => `${n} | ${d}`).join("\n"))}</textarea></div>
          <div><h3 class="sec" style="margin-top:0">규칙</h3>
            <div class="form" style="grid-template-columns:1fr;gap:10px">
              <label class="row"><input type="checkbox" id="useChecks" ${draft.useChecks ? "checked" : ""}> 지시 체크(O/X) 쓰기 <span class="hint">문항에 체크 문항이 있을 때 채점 화면에 나와요</span></label>
              <div class="f"><label>사유 필수: 점수가 이 값 이하일 때</label><input class="in" type="number" min="1" max="5" id="rLte" value="${draft.reasonRule?.scoreLte ?? 2}" style="width:90px"></div>
              <div class="f"><label>사유 필수: 이 O 항목이 체크됐을 때 (key, 쉼표)</label><input class="in" id="rFlags" value="${esc((draft.reasonRule?.flags || []).join(", "))}"></div>
              <label class="row"><input type="checkbox" id="rX" ${draft.reasonRule?.checkX ? "checked" : ""}> 체크에 X가 있으면 사유 필수</label>
              <div class="f"><label>분석: 연출 / 화풍 / 오류 항목 key</label><div class="row"><input class="in" id="aD" value="${esc(draft.analysis?.direction || "")}" style="width:110px"><input class="in" id="aS" value="${esc(draft.analysis?.style || "")}" style="width:110px"><input class="in" id="aE" value="${esc(draft.analysis?.error || "")}" style="width:110px"></div></div>
              <div class="f"><label>화풍 평균에서 뺄 행: 연출 이하 점수 · O 항목(key, 쉼표)</label><div class="row"><input class="in" type="number" id="aLte" value="${draft.analysis?.excludeDirectionLte ?? 2}" style="width:90px"><input class="in" id="aFl" value="${esc((draft.analysis?.excludeFlags || []).join(", "))}"></div></div>
              <div class="f"><label>기준선: 연출 · 화풍 · 체크 준수율</label><div class="row"><input class="in" type="number" step=".1" id="bD" value="${draft.analysis?.baseline?.direction ?? 4}" style="width:90px"><input class="in" type="number" step=".1" id="bS" value="${draft.analysis?.baseline?.style ?? 4}" style="width:90px"><input class="in" type="number" step=".01" id="bC" value="${draft.analysis?.baseline?.check ?? .9}" style="width:90px"></div></div>
            </div></div></div>
        ${saveBar(base)}
      </div></div>`;
    A.$$("[data-f]").forEach(b => b.onclick = () => { sel = b.dataset.f; draft = null; rubric(box); });
    const sync = () => {   // 화면 → draft
      A.$$(".itemed").forEach((el, i) => {
        const it = draft.items[i]; const g = k => A.$(`[data-k="${k}"]`, el);
        it.key = g("key").value.trim(); it.name = g("name").value.trim(); it.desc = g("desc").value; it.type = g("type").value;
        if (it.type === "score") { it.allowNA = g("allowNA").checked; it.naLabel = g("naLabel").value || "판정불가"; it.scale = Object.fromEntries([5, 4, 3, 2, 1].map(n => [n, A.$(`[data-scale="${n}"]`, el).value])); }
        if (it.type === "multiflag") it.options = g("options").value.split(",").map(s => s.trim()).filter(Boolean);
      });
      draft.tags = A.$("#tags").value.split("\n").map(l => l.trim()).filter(Boolean).map(l => { const [n, ...d] = l.split("|"); return [n.trim(), d.join("|").trim()]; });
      draft.useChecks = A.$("#useChecks").checked;
      draft.reasonRule = { scoreLte: +A.$("#rLte").value, flags: A.$("#rFlags").value.split(",").map(s => s.trim()).filter(Boolean), checkX: A.$("#rX").checked };
      draft.analysis = { direction: A.$("#aD").value.trim(), style: A.$("#aS").value.trim(), error: A.$("#aE").value.trim(), excludeDirectionLte: +A.$("#aLte").value, excludeFlags: A.$("#aFl").value.split(",").map(s => s.trim()).filter(Boolean), baseline: { direction: +A.$("#bD").value, style: +A.$("#bS").value, check: +A.$("#bC").value } };
    };
    A.$$(".itemed [data-k='type']").forEach((s, i) => s.onchange = () => { sync(); rubric(box); });
    A.$$("[data-mv]").forEach(b => b.onclick = () => { sync(); const [i, d] = b.dataset.mv.split(",").map(Number); const it = draft.items.splice(i, 1)[0]; draft.items.splice(i + d, 0, it); rubric(box); });
    A.$$("[data-rm]").forEach(b => b.onclick = () => { sync(); draft.items.splice(+b.dataset.rm, 1); rubric(box); });
    A.$("#addItem").onclick = () => { sync(); draft.items.push({ key: "item" + (draft.items.length + 1), type: "score", name: "새 항목", desc: "", scale: { 5: "", 4: "", 3: "", 2: "", 1: "" }, allowNA: false }); rubric(box); };
    A.$("#dup").onclick = async () => {
      const name = prompt("새 템플릿 이름", base.name + " 사본"); if (!name) return;
      const fam = "rubric-" + A.uid(); const t = { id: fam + "@1", kind: "rubric", family: fam, name, version: "1", note: `${base.name} ${base.version}에서 복제`, body: clone(base.body), createdAt: Date.now() };
      await A.db.put("templates", t); sel = fam; draft = null; rubric(box);
    };
    A.$("#vsave").onclick = async () => {
      sync();
      const keys = draft.items.map(i => i.key); if (keys.some(k => !k) || new Set(keys).size !== keys.length) { A.toast("항목 key가 비었거나 겹쳐요"); return; }
      const { _fam, name, ...body } = draft; if (await doSave(base, body)) rubric(box);
    };
  }
  function itemEditor(it, i, n) {
    return `<div class="itemed ritem"><div class="row">
      <select class="in" data-k="type" style="width:120px">${TYPES.map(([k, l]) => `<option value="${k}" ${it.type === k ? "selected" : ""}>${l}</option>`).join("")}</select>
      <input class="in" data-k="name" value="${esc(it.name)}" placeholder="이름" style="width:160px"><input class="in" data-k="key" value="${esc(it.key)}" placeholder="key" style="width:110px" title="데이터 키 (점수 저장·분석에 쓰여요)">
      <span style="flex:1"></span><button class="btn sm" data-mv="${i},-1" ${i === 0 ? "disabled" : ""}>↑</button><button class="btn sm" data-mv="${i},1" ${i === n - 1 ? "disabled" : ""}>↓</button><button class="btn sm danger" data-rm="${i}">삭제</button></div>
      <input class="in" data-k="desc" value="${esc(it.desc || "")}" placeholder="설명 (채점 화면 도움말)" style="margin-top:8px">
      ${it.type === "score" ? `<details style="margin-top:8px"><summary class="hint">점수별 기준 문구 · 판정불가</summary><div class="form" style="grid-template-columns:40px 1fr;gap:6px 10px;margin-top:8px">${[5, 4, 3, 2, 1].map(k => `<b>${k}점</b><input class="in" data-scale="${k}" value="${esc(it.scale?.[k] || "")}">`).join("")}
        <span></span><label class="row"><input type="checkbox" data-k="allowNA" ${it.allowNA ? "checked" : ""}> 판정불가 허용 · 이름 <input class="in" data-k="naLabel" value="${esc(it.naLabel || "판정불가")}" style="width:110px"></label></div></details>` : `<input type="hidden" data-k="allowNA"><input type="hidden" data-k="naLabel">`}
      ${it.type === "multiflag" ? `<input class="in" data-k="options" value="${esc((it.options || []).join(", "))}" placeholder="선택지 (쉼표)" style="margin-top:8px">` : `<input type="hidden" data-k="options">`}</div>`;
  }

  /* ---------- 위키 카테고리 ---------- */
  function wiki(box) {
    const base = A.tpl.latest("wiki-categories");
    draft = draft && draft._w ? draft : { _w: 1, ...clone(base.body) };
    box.innerHTML = `<div class="banner">지금은 <b>임시 양식</b>이에요. 위키 레퍼런스(카테고리·표 양식)를 받으면 여기서 바꾸면 돼요. 바꾼 양식은 다음에 만드는 이슈부터 적용돼요.</div>
      <div class="ev" style="grid-template-columns:minmax(0,1fr) 220px"><div>
      ${draft.categories.map((c, ci) => `<div class="ritem"><div class="row"><input class="in" data-cn="${ci}" value="${esc(c.name)}" style="width:200px"><small class="hint">key ${esc(c.key)}</small><span style="flex:1"></span><button class="btn sm danger" data-cdel="${ci}">카테고리 삭제</button></div>
        <table class="tb" style="margin:10px 0 6px"><thead><tr><th>필드 이름</th><th style="width:120px">형식</th><th>선택지 (쉼표)</th><th style="width:60px">필수</th><th style="width:40px"></th></tr></thead><tbody>
        ${c.fields.map((f, fi) => `<tr><td><input class="in" data-fl="${ci},${fi}" value="${esc(f.label)}"></td><td><select class="in" data-ft="${ci},${fi}">${[["text", "한 줄"], ["textarea", "여러 줄"], ["select", "선택"]].map(([k, l]) => `<option value="${k}" ${f.type === k ? "selected" : ""}>${l}</option>`).join("")}</select></td>
          <td><input class="in" data-fo="${ci},${fi}" value="${esc((f.options || []).join(", "))}" ${f.type === "select" ? "" : "disabled"}></td><td><input type="checkbox" data-fr="${ci},${fi}" ${f.required ? "checked" : ""}></td><td><button class="btn sm" data-fdel="${ci},${fi}">×</button></td></tr>`).join("")}</tbody></table>
        <button class="btn sm" data-fadd="${ci}">+ 필드</button></div>`).join("")}
      <button class="btn" id="cadd">+ 카테고리</button>${saveBar(base)}</div>
      <div><h4 style="margin:0 0 6px">버전</h4>${versionList("wiki-categories")}<p class="note" style="margin-top:14px">세트·문항·이미지·점수·작성자·날짜는 모든 카테고리에 자동으로 들어가요.</p></div></div>`;
    const sync = () => {
      A.$$("[data-cn]").forEach(i => draft.categories[+i.dataset.cn].name = i.value);
      const at = (s, fn) => A.$$(s).forEach(el => { const [c, f] = Object.values(el.dataset)[0].split(",").map(Number); fn(draft.categories[c].fields[f], el); });
      at("[data-fl]", (f, el) => f.label = el.value); at("[data-ft]", (f, el) => f.type = el.value);
      at("[data-fo]", (f, el) => f.options = el.value.split(",").map(s => s.trim()).filter(Boolean)); at("[data-fr]", (f, el) => f.required = el.checked);
    };
    A.$$("[data-ft]").forEach(s => s.onchange = () => { sync(); wiki(box); });
    A.$$("[data-fadd]").forEach(b => b.onclick = () => { sync(); const c = draft.categories[+b.dataset.fadd]; c.fields.push({ key: "f" + A.uid().slice(-4), label: "새 필드", type: "text" }); wiki(box); });
    A.$$("[data-fdel]").forEach(b => b.onclick = () => { sync(); const [c, f] = b.dataset.fdel.split(",").map(Number); draft.categories[c].fields.splice(f, 1); wiki(box); });
    A.$$("[data-cdel]").forEach(b => b.onclick = () => { sync(); if (draft.categories.length > 1) draft.categories.splice(+b.dataset.cdel, 1); wiki(box); });
    A.$("#cadd").onclick = () => { sync(); draft.categories.push({ key: "c" + A.uid().slice(-4), name: "새 카테고리", fields: [{ key: "title", label: "제목", type: "text", required: true }, { key: "memo", label: "내용", type: "textarea" }, { key: "severity", label: "심각도", type: "select", options: ["치명", "높음", "보통", "낮음"] }] }); wiki(box); };
    A.$("#vsave").onclick = async () => { sync(); const { _w, ...body } = draft; if (await doSave(base, body)) wiki(box); };
  }

  /* ---------- feature 수정 프롬프트 ---------- */
  function fix(box) {
    const base = A.tpl.latest("fix-prompt");
    const sample = { IP: "가비지타임", 모델: "gpt-image-2", 회차: 1, 장수: 46, 문제목록: "1. [높음] 얼굴 이탈(눈매·턱·코)\n2. [보통] 동세 L4 조건에서 화풍 하락", 근거: "- 얼굴 이탈: 9건 / 46장 (20%)\n- 동세 L4: 화풍 3.2 (5장)", 유지할점: "- 화풍 유지 기준 통과: 4.3 ≥ 4", 제시문예시: "- Q02\n  【2027년 10월 7일 / 목요일 / 오후 9시 / 학교 앞 카페 / ☕】 …" };
    box.innerHTML = `<div class="banner">지금은 <b>임시 양식</b>이에요. 기존 feature 수정 프롬프트 원본을 받으면 아래에 붙여넣고 변수 자리만 <code>{{이름}}</code>으로 바꿔 주세요.</div>
      <div class="two" style="grid-template-columns:minmax(0,1fr) minmax(0,1fr)">
        <div><h3 class="sec" style="margin-top:0">템플릿</h3><div class="tags">${A.FIX_VARS.map(v => `<button class="tg" data-var="${v}">{{${v}}}</button>`).join("")}</div>
          <textarea class="in log" id="ft" style="min-height:420px">${esc(base.body.text)}</textarea>${saveBar(base)}
          <h4 style="margin:18px 0 6px">버전</h4>${versionList("fix-prompt")}</div>
        <div><h3 class="sec" style="margin-top:0">미리보기 <small>예시 값으로 채움</small></h3><pre class="box mono" id="fp" style="max-height:640px"></pre></div></div>`;
    const ta = A.$("#ft"); const pv = () => A.$("#fp").textContent = ta.value.replace(/\{\{(.+?)\}\}/g, (m, k) => sample[k.trim()] ?? m); pv();
    ta.oninput = pv;
    A.$$("[data-var]").forEach(b => b.onclick = () => { const s = ta.selectionStart; ta.value = ta.value.slice(0, s) + `{{${b.dataset.var}}}` + ta.value.slice(ta.selectionEnd); ta.focus(); pv(); });
    A.$("#vsave").onclick = async () => { if (await doSave(base, { text: ta.value })) fix(box); };
  }

  /* ---------- 생성 프리셋 ---------- */
  function preset(box) {
    const base = A.tpl.latest("gen-preset"); const b = clone(base.body);
    const O = A.GEN_OPT; const DEFS = { model: "gpt-image-2", quality: k0 => k0 === "profile" ? "high" : "medium", variant: "DEFAULT", ratio: "2:3", logo: "none", weight: "project" };
    const val = (k, f) => b[k][f] ?? (typeof DEFS[f] === "function" ? DEFS[f](k) : DEFS[f]);
    const sl = (k, f, lb) => `<div class="f"><label>${lb}</label><select class="in" data-k="${f}">${O[f].map(([v, l]) => `<option value="${v}" ${v === val(k, f) ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></div>`;
    const pane = (k, n) => `<div class="ch" data-p="${k}"><h4>${n}</h4><div class="form" style="grid-template-columns:1fr 1fr;gap:10px">
      ${sl(k, "model", "이미지 생성 모델")}${sl(k, "quality", "이미지 품질 (gpt 전용)")}${sl(k, "variant", "Prompt Variant")}${sl(k, "ratio", "출력 비율")}${sl(k, "logo", "로고")}${sl(k, "weight", "Retrieval 가중치")}
      ${k === "snapshot" ? `<div class="f full"><label><input type="checkbox" data-k="continuity" ${b[k].continuity ? "checked" : ""}> Snapshot Continuity 모드 <span class="hint">(QA에서는 끄는 걸 권해요)</span></label></div>` : ""}
      <div class="f full"><label>추가 지시</label><textarea class="in" data-k="extra">${esc(b[k].extra || "")}</textarea></div></div></div>`;
    box.innerHTML = `<p class="note" style="margin:0 0 14px">새 세트·새 회차를 만들 때 ② 이미지 생성 화면에 들어가는 기본값이에요. 선택지는 IRS Snapshot Gen 화면과 같아요.</p>
      <div class="two" style="grid-template-columns:1fr 1fr">${pane("profile", "프로필")}${pane("snapshot", "스냅샷")}</div>${saveBar(base)}<h4 style="margin:18px 0 6px">버전</h4>${versionList("gen-preset")}`;
    A.$("#vsave").onclick = async () => { A.$$("[data-p]").forEach(p => A.$$("[data-k]", p).forEach(i => b[p.dataset.p][i.dataset.k] = i.type === "checkbox" ? i.checked : i.type === "number" ? +i.value : i.value)); delete b.profile.refs; delete b.snapshot.refs; if (await doSave(base, b)) preset(box); };
  }

  A.views.settings = { render };
})(window.App);
