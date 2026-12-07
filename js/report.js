/* 보고서 — 문제점·좋은점 초안(규칙 기반), 마크다운·Confluence 마크업, feature 수정 프롬프트 채우기
   실제 서버에서는 초안 생성을 LLM 호출로 바꾼다(입력: 아래 analyze 결과 + 위키 이슈). */
(function (A) {
  const sev = s => s >= .2 ? "높음" : s >= .1 ? "보통" : "낮음";
  const SEV_ORDER = { 치명: 0, 높음: 1, 보통: 2, 낮음: 3, "–": 4 };
  const lv = a => a.level === "–" ? a.axis : `${a.axis} L${a.level}`;
  const IMPORTANT_TAGS = ["얼굴 이탈", "헤어 이탈", "3D·실사 질감", "손가락·팔다리 오류", "레퍼런스 복붙", "표정에서 화풍 이탈"];

  function problems(set, round, an, issues) {
    const items = [];
    an.tags.filter(t => !t.tag.startsWith("기타") && (t.n >= 2 || t.share >= .05)).slice(0, 5).forEach(t => {
      const where = an.axes.filter(a => a.images.some(id => t.images.includes(id))).map(a => ({ a, k: a.images.filter(id => t.images.includes(id)).length })).sort((x, y) => y.k - x.k)[0];
      items.push({ id: "tag:" + t.tag, title: t.tag, severity: sev(t.share), evidence: `${t.n}건 / 채점 ${an.scored}장 (${A.pct(t.share)})${where && where.k > 1 ? ` · ${lv(where.a)}에 ${where.k}건 몰림` : ""}`, images: t.images.slice(0, 3), source: "이슈 태그" });
    });
    an.axes.filter(a => a.axis !== "대조군" && a.styleN >= 2 && a.style != null && a.style < (an.baseline.style ?? 4)).sort((a, b) => a.style - b.style).slice(0, 4).forEach(a => {
      items.push({ id: "axis:" + a.axis + a.level, title: `${lv(a)} 조건에서 화풍 하락`, severity: a.style < 3 ? "높음" : "보통", evidence: `화풍 ${A.round1(a.style)} (${a.styleN}장) · 연출 ${A.round1(a.direction)}`, images: a.images.slice(0, 3), source: "축·레벨" });
    });
    an.checks.byCat.filter(c => c.rate < (an.baseline.check ?? .9)).slice(0, 4).forEach(c => {
      items.push({ id: "check:" + c.cat, title: `지시 미준수: [${c.cat}]`, severity: c.rate < .7 ? "높음" : "보통", evidence: `준수율 ${A.pct(c.rate)} (X ${c.X}건)`, images: [...new Set(c.images)].slice(0, 3), source: "체크" });
    });
    if (an.pass.direction === false) items.push({ id: "base:direction", title: "연출 반영 평균 기준 미달", severity: "보통", evidence: `평균 ${A.round1(an.byItem[A.tpl.rubricOf(set).analysis?.direction]?.avg)} < 기준 ${an.baseline.direction}`, images: [], source: "기준선" });
    if (an.pass.style === false) items.push({ id: "base:style", title: "화풍 유지 평균 기준 미달", severity: "높음", evidence: `정제 평균 ${A.round1(an.styleRefined)} < 기준 ${an.baseline.style} (제외: 연출≤2 ${an.excl.lowDir} · 복붙 ${an.excl.flag} · 판정불가 ${an.excl.na})`, images: [], source: "기준선" });
    Object.entries(A.groupBy(issues, i => i.categoryName)).forEach(([c, list]) => {
      items.push({ id: "wiki:" + c, title: `위키 이슈: ${c}`, severity: list.some(i => i.fields?.severity === "치명") ? "치명" : list.some(i => i.fields?.severity === "높음") ? "높음" : "보통", evidence: `${list.length}건 — ${list.slice(0, 2).map(i => i.fields?.title).filter(Boolean).join(" / ")}`, images: list.map(i => i.imageId).slice(0, 3), source: "위키 이슈" });
    });
    return items.sort((a, b) => SEV_ORDER[a.severity] - SEV_ORDER[b.severity]);
  }

  function goods(set, round, an, prev) {
    const items = [];
    const D = A.tpl.rubricOf(set).analysis?.direction;
    if (an.pass.style) items.push({ id: "base:style", title: "화풍 유지 기준 통과", evidence: `정제 평균 ${A.round1(an.styleRefined)} ≥ ${an.baseline.style}`, images: [], source: "기준선" });
    if (an.pass.direction) items.push({ id: "base:direction", title: "연출 반영 기준 통과", evidence: `평균 ${A.round1(an.byItem[D]?.avg)} ≥ ${an.baseline.direction}`, images: [], source: "기준선" });
    if (an.pass.check) items.push({ id: "base:check", title: "지시 준수율 기준 통과", evidence: `${A.pct(an.checks.rate)} ≥ ${A.pct(an.baseline.check)}`, images: [], source: "기준선" });
    an.axes.filter(a => a.axis !== "대조군" && a.styleN >= 2 && a.style >= 4.5 && (+a.level >= 4 || a.style >= 4.8)).sort((a, b) => b.style - a.style).slice(0, 4).forEach(a => {
      items.push({ id: "axis:" + a.axis + a.level, title: `${lv(a)}에서도 화풍 유지`, evidence: `화풍 ${A.round1(a.style)} (${a.styleN}장) · 연출 ${A.round1(a.direction)}`, images: a.images.slice(0, 3), source: "축·레벨" });
    });
    an.checks.byCat.filter(c => c.rate >= .98 && c.O >= 5).slice(0, 3).forEach(c => items.push({ id: "check:" + c.cat, title: `[${c.cat}] 지시를 잘 따름`, evidence: `준수율 ${A.pct(c.rate)} (${c.O}건)`, images: [], source: "체크" }));
    const zero = IMPORTANT_TAGS.filter(t => !an.tags.some(x => x.tag.startsWith(t)));
    if (zero.length && an.scored) items.push({ id: "tag:zero", title: "주요 문제가 안 나온 항목", evidence: zero.map(t => `${t} 0건`).join(", "), images: [], source: "이슈 태그" });
    if (prev) {
      const c = A.analysis.compare(prev, an);
      c.items.filter(x => x.d >= .2).forEach(x => items.push({ id: "up:" + x.key, title: `${x.name} 개선 (이전 회차 대비)`, evidence: `${A.round1(x.a)} → ${A.round1(x.b)} (+${A.round1(x.d)})`, images: [], source: "회차 비교" }));
      c.tags.filter(t => t.d < 0).slice(0, 3).forEach(t => items.push({ id: "down:" + t.tag, title: `'${t.tag}' 감소`, evidence: `${t.a}건 → ${t.b}건`, images: [], source: "회차 비교" }));
    }
    const best = A.q.images(round.id).filter(im => { const s = A.S.scores[im.id]; if (!s) return false; const v = s.values; return v.direction === 5 && v.style === 5 && v.error === 5 && !v.copy && !v.gpt; });
    if (best.length) items.push({ id: "best", title: "만점 컷", evidence: `연출·화풍·오류 모두 5점, 복붙 없음 ${best.length}장`, images: best.slice(0, 3).map(i => i.id), source: "대표 이미지" });
    return items;
  }

  const imgLabel = id => { const im = A.S.images[id]; const p = im && A.S.prompts[im.promptId]; return p ? `${p.character ? p.character + " " : ""}${p.qid}${im.rep > 1 ? "·" + im.rep : ""}${im.fileName ? " (" + im.fileName + ")" : ""}` : id; };

  function markdown(set, round, kind, items, an, prev) {
    const t = kind === "problem" ? "문제점" : "좋은점";
    const L = [];
    L.push(`# 이미지 QA ${t} 보고서 — ${set.ip || "IP 미기재"} ${set.characters?.join("·") || ""}`, "");
    L.push(`- 세트: ${set.code || set.name || set.id} · ${round.no}차 · 모델 ${round.model || set.model || "–"}`);
    L.push(`- 평가 템플릿: ${A.S.templates[set.templateId]?.name || ""} ${A.S.templates[set.templateId]?.version || ""} · 작성 ${A.S.me || "–"} · ${A.today()}`, "");
    L.push("## 요약", "");
    L.push("| 항목 | 값 |", "|---|---|");
    L.push(`| 채점 | ${an.scored} / ${an.total}장 (${A.pct(an.completion)}) |`);
    Object.values(an.byItem).forEach(b => L.push(`| ${b.name} 평균 | ${A.round1(b.avg)} |`));
    L.push(`| 화풍 정제 평균 | ${A.round1(an.styleRefined)} (제외 ${an.excl.lowDir + an.excl.flag + an.excl.na}장) |`);
    if (an.checks.rate != null) L.push(`| 체크 준수율 | ${A.pct(an.checks.rate)} |`);
    L.push("");
    L.push(`## ${t} 항목`, "");
    if (!items.length) L.push("(항목 없음)");
    items.forEach((it, i) => {
      L.push(`${i + 1}. **${it.title}**${it.severity ? ` [${it.severity}]` : ""} — ${it.evidence}`);
      if (it.images?.length) L.push(`   - 대표 이미지: ${it.images.map(imgLabel).join(", ")}`);
    });
    if (prev) {
      const c = A.analysis.compare(prev, an);
      L.push("", "## 이전 회차 대비", "", "| 항목 | 이전 | 이번 | 변화 |", "|---|---|---|---|");
      c.items.forEach(x => L.push(`| ${x.name} | ${A.round1(x.a)} | ${A.round1(x.b)} | ${x.d >= 0 ? "+" : ""}${A.round1(x.d)} |`));
      L.push(`| 화풍 정제 | ${A.round1(c.style.a)} | ${A.round1(c.style.b)} | ${c.style.d >= 0 ? "+" : ""}${A.round1(c.style.d)} |`);
    }
    if (kind === "problem" && an.warn.filter(w => w.level === "warn").length) L.push("", "## 정합성 메모", "", ...an.warn.filter(w => w.level === "warn").slice(0, 10).map(w => `- ${w.kind}: ${w.msg}`));
    if (kind === "problem") L.push("", "## 권장 조치", "", "- 상위 문제 항목을 feature 수정 프롬프트로 넘기고, 같은 시험지로 다음 회차를 돌려 비교한다.");
    return L.join("\n");
  }

  /* 마크다운 → Confluence 위키 마크업 (보고서에 쓰는 문법만) */
  function toConfluence(md) {
    const out = []; const lines = md.split("\n");
    for (let i = 0; i < lines.length; i++) {
      let l = lines[i];
      if (/^\|[-| ]+\|$/.test(l)) continue;
      if (/^\|/.test(l)) { const header = /^\|[-| ]+\|$/.test(lines[i + 1] || ""); const cells = l.split("|").slice(1, -1).map(s => s.trim()); out.push(header ? "||" + cells.join("||") + "||" : "|" + cells.join("|") + "|"); continue; }
      l = l.replace(/^### (.*)/, "h3. $1").replace(/^## (.*)/, "h2. $1").replace(/^# (.*)/, "h1. $1").replace(/^   - /, "** ").replace(/^- /, "* ").replace(/^\d+\. /, "# ").replace(/\*\*(.+?)\*\*/g, "*$1*");
      out.push(l);
    }
    return out.join("\n");
  }

  function build(set, round, kind) {
    const an = A.analysis.forRound(set, round.id);
    const prevRound = A.q.rounds(set.id).filter(r => r.no < round.no).slice(-1)[0];
    const prev = prevRound ? A.analysis.forRound(set, prevRound.id) : null;
    const issues = A.q.issues(i => i.setId === set.id && A.S.images[i.imageId]?.roundId === round.id);
    const items = kind === "problem" ? problems(set, round, an, issues) : goods(set, round, an, prev);
    return { items, body: markdown(set, round, kind, items, an, prev), an };
  }

  function fillFix(set, round, problemsSel, goodsSel, an) {
    const tpl = A.tpl.fix();
    const ex = [...new Set(problemsSel.flatMap(p => p.images || []))].slice(0, 3).map(id => { const im = A.S.images[id]; const p = im && A.S.prompts[im.promptId]; return p ? `- ${imgLabel(id)}\n${String(p.body).split("\n").map(s => "  " + s).join("\n")}` : ""; }).filter(Boolean);
    const vars = {
      IP: set.ip || "–", 모델: round.model || set.model || "–", 회차: round.no, 장수: an.scored,
      문제목록: problemsSel.length ? problemsSel.map((p, i) => `${i + 1}. [${p.severity || "–"}] ${p.title}`).join("\n") : "(선택 없음)",
      근거: problemsSel.length ? problemsSel.map(p => `- ${p.title}: ${p.evidence}`).join("\n") : "–",
      유지할점: goodsSel.length ? goodsSel.map(g => `- ${g.title}: ${g.evidence}`).join("\n") : "(선택 없음)",
      제시문예시: ex.join("\n\n") || "–",
    };
    return { text: tpl.body.text.replace(/\{\{(.+?)\}\}/g, (m, k) => vars[k.trim()] ?? m), templateId: tpl.id };
  }

  A.report = { build, toConfluence, fillFix, imgLabel };
})(window.App);
