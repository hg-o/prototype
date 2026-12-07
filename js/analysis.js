/* 분석 — 순수 함수. 실제 서버의 Analysis 서비스로 그대로 옮길 수 있게 저장소에 의존하지 않는다.
   규칙(qa-set-gen "결과 읽기"): 연출 2점 이하·판정불가·복붙 O 행은 화풍 평균에서 뺀다. 축·레벨은 타깃(★) 축만 본다. */
(function (A) {
  const FACE_TAGS = ["얼굴 이탈", "헤어 이탈", "표정에서 화풍 이탈", "채색 방식 변경", "일러스트풍 디테일 과다"];
  const num = v => typeof v === "number" ? v : null;
  const avg = A.avg;

  function analyze({ prompts, images, scores, rubric }) {
    const R = rubric.analysis || {}; const items = rubric.items;
    const scoreItems = items.filter(i => i.type === "score"), flagItems = items.filter(i => i.type === "flag"), multi = items.filter(i => i.type === "multiflag");
    const P = Object.fromEntries(prompts.map(p => [p.id, p]));
    const rows = images.map(im => ({ im, p: P[im.promptId], s: scores[im.id] || null })).filter(r => r.p);
    const isScored = r => r.s && scoreItems.every(i => r.s.values?.[i.key] != null);
    const done = rows.filter(isScored);
    const D = R.direction, ST = R.style;
    const styleOk = r => {
      const v = r.s.values;
      if (D && num(v[D]) != null && v[D] <= (R.excludeDirectionLte ?? 2)) return "lowDir";
      if ((R.excludeFlags || []).some(f => v[f])) return "flag";
      if (v[ST] === "na") return "na";
      return "ok";
    };
    const excl = { lowDir: 0, flag: 0, na: 0 };
    const refined = done.filter(r => { const k = styleOk(r); if (k !== "ok") excl[k]++; return k === "ok"; });

    /* 항목별 평균·분포 */
    const byItem = {};
    scoreItems.forEach(i => {
      const vals = done.map(r => r.s.values[i.key]);
      const hist = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, na: 0 }; vals.forEach(v => { if (v === "na") hist.na++; else if (v) hist[v]++; });
      byItem[i.key] = { name: i.name, avg: avg(vals.map(num)), hist };
    });
    const styleRefined = ST ? avg(refined.map(r => num(r.s.values[ST]))) : null;
    const flags = Object.fromEntries(flagItems.map(i => [i.key, { name: i.name, n: done.filter(r => r.s.values[i.key]).length }]));
    const multis = Object.fromEntries(multi.map(i => [i.key, { name: i.name, counts: Object.fromEntries(i.options.map(o => [o, done.filter(r => (r.s.values[i.key] || []).includes(o)).length])) }]));

    /* 이슈 태그 */
    const tagCount = {}; done.forEach(r => { if (r.s.tag) tagCount[r.s.tag] = (tagCount[r.s.tag] || 0) + 1; });
    const tags = Object.entries(tagCount).sort((a, b) => b[1] - a[1]).map(([tag, n]) => ({ tag, n, share: n / (done.length || 1), images: done.filter(r => r.s.tag === tag).map(r => r.im.id) }));

    /* 체크 O/X */
    let O = 0, X = 0; const cat = {};
    done.forEach(r => (r.s.checks || []).forEach((v, i) => {
      if (!v) return; const c = r.p.checks?.[i]?.cat || "기타"; cat[c] ||= { O: 0, X: 0, images: [] };
      if (v === "O") { O++; cat[c].O++; } else { X++; cat[c].X++; cat[c].images.push(r.im.id); }
    }));
    const checks = { O, X, rate: O + X ? O / (O + X) : null, byCat: Object.entries(cat).map(([k, v]) => ({ cat: k, ...v, rate: v.O / (v.O + v.X) })).sort((a, b) => a.rate - b.rate) };

    /* 축·레벨 (숨김 정보) */
    const axisMap = {};
    done.forEach(r => {
      const h = r.p.hidden; if (!h) return;
      let keys = [];
      if (h.levels && Object.keys(h.levels).length) {
        const t = h.mode === "대조군" ? ["대조군"] : String(h.target || "").split("+").map(s => s.trim()).filter(Boolean);
        keys = t.map(ax => ax === "대조군" ? "대조군|–" : `${ax}|${h.levels[ax] ?? "?"}`);
      } else if (h.cond) keys = [`조건|${h.cond}`];
      keys.forEach(k => { (axisMap[k] ||= []).push(r); });
    });
    const axes = Object.entries(axisMap).map(([k, rs]) => {
      const [axis, level] = k.split("|"); const ok = rs.filter(r => styleOk(r) === "ok");
      return { axis, level, n: rs.length, direction: D ? avg(rs.map(r => num(r.s.values[D]))) : null, style: avg(ok.map(r => num(r.s.values[ST]))), styleN: ok.length, error: R.error ? avg(rs.map(r => num(r.s.values[R.error]))) : null, images: rs.map(r => r.im.id) };
    }).sort((a, b) => a.axis.localeCompare(b.axis) || String(a.level).localeCompare(String(b.level), undefined, { numeric: true }));

    /* 캐릭터별 */
    const chars = Object.entries(A.groupBy(done, r => r.p.character || "–")).map(([ch, rs]) => {
      const ok = rs.filter(r => styleOk(r) === "ok"); let o = 0, x = 0; rs.forEach(r => (r.s.checks || []).forEach(v => { if (v === "O") o++; else if (v === "X") x++; }));
      return { ch, n: rs.length, direction: D ? avg(rs.map(r => num(r.s.values[D]))) : null, style: avg(ok.map(r => num(r.s.values[ST]))), error: R.error ? avg(rs.map(r => num(r.s.values[R.error]))) : null, check: o + x ? o / (o + x) : null };
    }).sort((a, b) => (a.style ?? 9) - (b.style ?? 9));

    /* 정합성 경고 */
    const rule = rubric.reasonRule || {}; const warn = [];
    const needsReason = s => scoreItems.some(i => num(s.values[i.key]) != null && s.values[i.key] <= (rule.scoreLte ?? 2)) || (rule.flags || []).some(f => s.values[f]) || (rule.checkX && (s.checks || []).includes("X"));
    const multiCh = new Set(prompts.map(p => p.character)).size > 1;
    const rid = r => `${multiCh && r.p.character ? r.p.character + " " : ""}${r.p.qid}${r.im.rep > 1 ? "·" + r.im.rep : ""}`;
    rows.filter(r => !isScored(r) && r.im.status === "done").forEach(r => warn.push({ kind: "미채점", level: "info", image: r.im.id, msg: `${rid(r)} 아직 채점 안 됨` }));
    done.forEach(r => {
      const v = r.s.values, id = rid(r);
      if (needsReason(r.s) && !String(r.s.reason || "").trim()) warn.push({ kind: "사유 누락", level: "warn", image: r.im.id, msg: `${id} 사유가 필요한데 비어 있음` });
      if (ST && v[ST] === 5 && r.s.tag && FACE_TAGS.some(t => r.s.tag.startsWith(t))) warn.push({ kind: "점수·태그 불일치", level: "warn", image: r.im.id, msg: `${id} 화풍 5점인데 태그가 '${r.s.tag}'` });
      if (!r.s.tag && scoreItems.some(i => num(v[i.key]) != null && v[i.key] <= 3)) warn.push({ kind: "태그 누락", level: "warn", image: r.im.id, msg: `${id} 3점 이하가 있는데 이슈 태그가 없음` });
      if (v.copy && r.s.tag && !r.s.tag.startsWith("레퍼런스 복붙")) warn.push({ kind: "점수·태그 불일치", level: "info", image: r.im.id, msg: `${id} 복붙 O인데 태그는 '${r.s.tag}'` });
      if (r.p.guard && D && num(v[D]) != null && v[D] <= 2) warn.push({ kind: "가드 행 감점", level: "info", image: r.im.id, msg: `${id} 가드 행(비허용 연출)인데 연출 ${v[D]}점 — 그 연출이 빠진 건 깎지 않아요` });
    });
    const files = A.groupBy(rows.filter(r => r.im.fileName), r => r.im.fileName);
    Object.entries(files).forEach(([f, rs]) => { if (rs.length > 1) warn.push({ kind: "중복 이미지", level: "warn", image: rs[1].im.id, msg: `${f} 파일이 ${rs.length}개 행에 쓰임` }); });

    /* 자동 코멘트 */
    const base = R.baseline || {}; const comments = [];
    if (tags.length) comments.push(`가장 많은 문제: ${tags.slice(0, 3).map(t => `${t.tag} ${t.n}건(${A.pct(t.share)})`).join(", ")}`);
    const weakAxis = axes.filter(a => a.styleN >= 2 && a.axis !== "대조군").sort((a, b) => a.style - b.style)[0];
    if (weakAxis) comments.push(`화풍이 가장 약한 조건: ${weakAxis.axis} ${weakAxis.level === "–" ? "" : "L" + weakAxis.level} (화풍 ${A.round1(weakAxis.style)}, ${weakAxis.styleN}장)`);
    if (chars.length > 1) comments.push(`화풍이 가장 낮은 캐릭터: ${chars[0].ch} (${A.round1(chars[0].style)})`);
    const pass = {
      direction: D && byItem[D]?.avg != null ? byItem[D].avg >= (base.direction ?? 4) : null,
      style: styleRefined != null ? styleRefined >= (base.style ?? 4) : null,
      check: checks.rate != null ? checks.rate >= (base.check ?? .9) : null,
    };
    return { total: rows.length, scored: done.length, completion: rows.length ? done.length / rows.length : 0, byItem, styleRefined, refinedN: refined.length, excl, flags, multis, tags, checks, axes, chars, warn, comments, pass, baseline: base, guardN: done.filter(r => r.p.guard).length };
  }

  function compare(a, b) {      // a = 이전 회차, b = 이번 회차
    const keys = Object.keys(b.byItem);
    const tagSet = new Set([...a.tags.map(t => t.tag), ...b.tags.map(t => t.tag)]);
    const tn = (r, t) => r.tags.find(x => x.tag === t)?.n || 0;
    return {
      items: keys.map(k => ({ key: k, name: b.byItem[k].name, a: a.byItem[k]?.avg, b: b.byItem[k].avg, d: (b.byItem[k].avg ?? 0) - (a.byItem[k]?.avg ?? 0) })),
      style: { a: a.styleRefined, b: b.styleRefined, d: (b.styleRefined ?? 0) - (a.styleRefined ?? 0) },
      check: { a: a.checks.rate, b: b.checks.rate },
      tags: [...tagSet].map(t => ({ tag: t, a: tn(a, t), b: tn(b, t), d: tn(b, t) - tn(a, t) })).sort((x, y) => x.d - y.d),
    };
  }

  /* 저장소에서 꺼내 분석 */
  function forRound(set, roundId) {
    const images = A.q.images(roundId);
    return analyze({ prompts: A.q.prompts(set.id), images, scores: A.S.scores, rubric: A.tpl.rubricOf(set) });
  }
  A.analysis = { analyze, compare, forRound, FACE_TAGS };
})(window.App);
