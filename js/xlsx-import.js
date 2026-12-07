/* 엑셀 가져오기 — 형식 판별 → 정규화(parsed) → 세트에 적용(apply)
   지원: qa-set-gen 채점지 / instruction-qa-gen 지시 QA / 일반 표 / 텍스트 붙여넣기
   실제 서버에서는 Import 서비스가 같은 규칙으로 파싱한다. */
(function (A) {
  const norm = v => v == null ? "" : String(v).replace(/\s+/g, " ").trim();
  const head = v => norm(v).replace(/\(.*?\)/g, "").replace(/\s/g, "");          // "연출 반영\n(1~5)" → "연출반영"
  const aoa = ws => XLSX.utils.sheet_to_json(ws, { header: 1, defval: null, raw: false, blankrows: true });
  const typeOf = v => /커버|cover|프로필|profile/i.test(norm(v)) ? "profile" : "snapshot";
  const scoreVal = v => { const s = norm(v); if (!s) return null; if (/판정\s*불가|na/i.test(s)) return "na"; const n = parseInt(s, 10); return n >= 1 && n <= 5 ? n : null; };
  const isO = v => /^o$/i.test(norm(v));
  const ox = v => { const s = norm(v).toUpperCase(); return s === "O" ? "O" : s === "X" ? "X" : null; };
  const checkCat = t => (norm(t).match(/^\[([^\]]+)\]/) || [])[1] || "기타";

  function colMap(hdr) {
    const H = hdr.map(head), find = (...keys) => H.findIndex(h => keys.some(k => h.startsWith(k)));
    return {
      id: find("ID", "질문"), rep: find("생성"), type: find("유형"), body: find("제시문"), check: find("확인할지점"), crit: find("판별기준"),
      direction: find("연출반영"), style: find("화풍유지"), error: find("그림오류"), copy: find("레퍼런스복붙", "레퍼런스"),
      gpt: find("GPT그림체"), tag: find("이슈태그"), reason: find("사유"), file: find("이미지링크", "이미지파일명", "이미지"),
      parts: ["눈", "머리", "채색", "선", "배경"].map(p => [p, H.findIndex(h => h === "변화부위" + p || h.startsWith("변화부위" + p))]).filter(x => x[1] >= 0),
      checks: H.map((h, i) => /^체크\d+$/.test(h) ? i : -1).filter(i => i >= 0),
    };
  }
  function scoreFrom(r, c) {
    const v = {};
    if (c.direction >= 0) v.direction = scoreVal(r[c.direction]);
    if (c.style >= 0) v.style = scoreVal(r[c.style]);
    if (c.error >= 0) v.error = scoreVal(r[c.error]);
    if (c.copy >= 0) v.copy = isO(r[c.copy]);
    if (c.gpt >= 0) v.gpt = isO(r[c.gpt]);
    if (c.parts.length) v.parts = c.parts.filter(([, i]) => isO(r[i])).map(([p]) => p);
    const tag = c.tag >= 0 ? norm(r[c.tag]) : "", reason = c.reason >= 0 ? (r[c.reason] || "") : "";
    const checks = c.checks.map(i => ox(r[i]));
    const any = ["direction", "style", "error"].some(k => v[k] != null) || tag || checks.some(Boolean);
    return any ? { values: v, tag: tag || null, reason: String(reason), checks } : null;
  }
  /* 키-값 메타: 라벨 칸 오른쪽의 첫 값 */
  function kv(rows, labels) {
    const out = {};
    for (const r of rows) for (let i = 0; i < r.length; i++) {
      const k = norm(r[i]); if (!labels.includes(k)) continue;
      for (let j = i + 1; j < r.length; j++) if (norm(r[j])) { out[k] = norm(r[j]); break; }
    }
    return out;
  }

  /* ---------- qa-set-gen ---------- */
  function parseQaSetGen(wb) {
    const rows = aoa(wb.Sheets["채점"]);
    const hi = rows.findIndex(r => head(r[0]) === "ID" && head(r[1]) === "유형");
    const c = colMap(rows[hi]);
    const m = kv(rows.slice(0, hi), ["셋 ID", "IP", "평가자", "이미지 모델·빌드", "평가일", "채점 진행"]);
    const meta = { code: m["셋 ID"] || "", ipLine: m["IP"] || "", grader: m["평가자"] || "", model: m["이미지 모델·빌드"] || "", date: m["평가일"] || "", title: norm(rows[0]?.[0]), summary: norm(rows[0]?.[3]) };
    /* 숨김 탭 QA_MAP: 위쪽 키-값 + 아래 ID 표 */
    const hidden = {}; const map = {};
    if (wb.Sheets["QA_MAP"]) {
      const q = aoa(wb.Sheets["QA_MAP"]); const qi = q.findIndex(r => head(r[0]) === "ID");
      q.slice(0, qi < 0 ? q.length : qi).forEach(r => { if (norm(r[0])) hidden[norm(r[0])] = norm(r[1]); });
      if (qi >= 0) {
        const H = q[qi].map(norm);
        const axisCols = H.map((h, i) => i).filter(i => i >= 5 && H[i]);
        q.slice(qi + 1).forEach(r => {
          const id = norm(r[0]); if (!id) return;
          map[id] = { mode: norm(r[1]), target: norm(r[2]), cast: norm(r[4]), levels: Object.fromEntries(axisCols.map(i => [H[i], norm(r[i])])) };
        });
      }
    }
    const cast = (hidden["cast"] || "").split(",").map(s => s.replace(/\(.*?\)/, "").trim()).filter(Boolean);
    const prompts = [];
    rows.slice(hi + 1).forEach(r => {
      const qid = norm(r[c.id]); if (!qid || !/^[A-Za-z]*\d+/.test(qid)) return;
      const checkPoint = r[c.check] || "";
      const guard = /^※/.test(norm(checkPoint));
      const sc = scoreFrom(r, c);
      prompts.push({
        qid, type: typeOf(r[c.type]), character: cast[0] || "", body: r[c.body] || "", checkPoint, criteria: c.crit >= 0 ? (r[c.crit] || "") : "",
        guard, checks: [], hidden: map[qid] || null,
        results: (sc || (c.file >= 0 && norm(r[c.file]))) ? [{ rep: 1, fileName: c.file >= 0 ? norm(r[c.file]) : "", score: sc }] : [],
      });
    });
    return {
      format: "qa-set-gen", formatName: "qa-set-gen 화풍 QA", templateFamily: "rubric-style", repeat: 1,
      meta: { ...meta, ip: hidden["IP"] || meta.ipLine.split("·")[0].trim(), hidden }, characters: cast, prompts,
    };
  }

  /* ---------- instruction-qa-gen ---------- */
  function parseInstruction(wb, sheets) {
    const qm = {};
    if (wb.Sheets["QA_MAP"]) {
      const q = aoa(wb.Sheets["QA_MAP"]); const H = (q[0] || []).map(norm);
      const ix = k => H.indexOf(k);
      q.slice(1).forEach(r => { const ch = norm(r[ix("캐릭터")]), id = norm(r[ix("질문")]); if (ch && id) qm[ch + "|" + id] = { cond: norm(r[ix("조건")]), checkCodes: norm(r[ix("체크")]), world: norm(r[ix("세계관")]), type: norm(r[ix("유형")]) }; });
    }
    const prompts = []; const chars = []; const ips = []; let repeat = 1;
    for (const name of sheets) {
      const rows = aoa(wb.Sheets[name]);
      const hi = rows.findIndex(r => head(r[0]) === "질문" && head(r[1]) === "생성");
      const title = norm(rows[0]?.[0]).split("·").map(s => s.trim());
      const ch = title[0] || name; chars.push(ch); if (title[1] && !ips.includes(title[1])) ips.push(title[1]);
      const c = colMap(rows[hi]); let cur = null;
      rows.slice(hi + 1).forEach(r => {
        const qid = norm(r[c.id]); if (!qid) return;
        const rep = parseInt(norm(r[c.rep]), 10);
        if (!rep) {
          const h = qm[ch + "|" + qid];
          cur = {
            qid, type: h?.type ? typeOf(h.type) : (/^타이틀\s*:/.test(norm(r[c.body])) ? "profile" : "snapshot"), character: ch,
            body: r[c.body] || "", checkPoint: r[c.check] || "", criteria: "", guard: false,
            checks: c.checks.map(i => norm(r[i])).filter(Boolean).map(t => ({ text: t, cat: checkCat(t) })),
            hidden: h ? { mode: h.cond, target: h.cond, checkCodes: h.checkCodes, world: h.world, levels: {} } : null, results: [],
          };
          prompts.push(cur);
        } else if (cur && cur.qid === qid) {
          repeat = Math.max(repeat, rep);
          const sc = scoreFrom(r, c); if (sc) sc.checks = sc.checks.slice(0, cur.checks.length);
          cur.results.push({ rep, fileName: c.file >= 0 ? norm(r[c.file]) : "", score: sc });
        }
      });
    }
    return { format: "instruction-qa-gen", formatName: "instruction-qa-gen 지시 QA", templateFamily: "rubric-instruction", repeat, meta: { ip: ips.length > 1 ? `${ips[0]} 외 ${ips.length - 1}` : ips[0] || "", hidden: {} }, characters: chars, prompts };
  }

  /* ---------- 일반 표 (ID / 유형 / 제시문 열만 있으면) ---------- */
  function parseGeneric(wb) {
    for (const name of wb.SheetNames) {
      const rows = aoa(wb.Sheets[name]);
      const hi = rows.findIndex(r => r.some(v => head(v) === "ID") && r.some(v => head(v).startsWith("제시문")));
      if (hi < 0) continue;
      const H = rows[hi].map(head); const id = H.indexOf("ID"), ty = H.findIndex(h => h.startsWith("유형")), bd = H.findIndex(h => h.startsWith("제시문"));
      const ck = H.findIndex(h => h.startsWith("확인할지점")), cr = H.findIndex(h => h.startsWith("판별기준"));
      const prompts = rows.slice(hi + 1).filter(r => norm(r[id]) && norm(r[bd])).map(r => ({
        qid: norm(r[id]), type: typeOf(ty >= 0 ? r[ty] : ""), character: "", body: r[bd], checkPoint: ck >= 0 ? r[ck] || "" : "", criteria: cr >= 0 ? r[cr] || "" : "", guard: false, checks: [], hidden: null, results: [],
      }));
      return { format: "table", formatName: "일반 표", templateFamily: null, repeat: 1, meta: { hidden: {} }, characters: [], prompts };
    }
    throw new Error("문항 표를 찾지 못했어요. 'ID'와 '제시문' 열이 있는지 확인해 주세요.");
  }

  /* ---------- 텍스트 붙여넣기: "Q01 | 스냅샷 | 제시문" 또는 엑셀에서 복사한 탭 구분 ---------- */
  function parseText(text) {
    const lines = text.replace(/\r/g, "").split("\n"); const prompts = []; let cur = null;
    const re = /^\s*"?([A-Za-z]*\d+)\s*[|\t]\s*([^|\t]*?)\s*[|\t]\s*(.*)$/;
    for (const ln of lines) {
      const m = ln.match(re);
      if (m && /^(Q|q)?\d+$|^[A-Za-z]+\d+$/.test(m[1])) { cur = { qid: m[1], type: typeOf(m[2]), character: "", body: m[3], checkPoint: "", criteria: "", guard: false, checks: [], hidden: null, results: [] }; prompts.push(cur); }
      else if (cur) cur.body += "\n" + ln;
    }
    prompts.forEach(p => { p.body = p.body.replace(/^"|"$/g, "").replace(/""/g, '"').trim(); });
    if (!prompts.length) throw new Error("문항을 찾지 못했어요. 한 줄에 'Q01 | 스냅샷 | 제시문' 형식으로 넣어 주세요.");
    return { format: "paste", formatName: "직접 입력", templateFamily: null, repeat: 1, meta: { hidden: {} }, characters: [], prompts };
  }

  async function parseFile(file) {
    const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
    let parsed;
    if (wb.Sheets["채점"] && aoa(wb.Sheets["채점"]).some(r => head(r[0]) === "ID" && head(r[1]) === "유형")) parsed = parseQaSetGen(wb);
    else {
      const ins = wb.SheetNames.filter(n => aoa(wb.Sheets[n]).slice(0, 10).some(r => head(r[0]) === "질문" && head(r[1]) === "생성"));
      parsed = ins.length ? parseInstruction(wb, ins) : parseGeneric(wb);
    }
    parsed.fileName = file.name;
    return parsed;
  }

  /* 요약: 화면 배너용 */
  function summary(p) {
    const prof = p.prompts.filter(x => x.type === "profile").length;
    const scored = p.prompts.reduce((n, x) => n + x.results.filter(r => r.score).length, 0);
    const hasHidden = p.prompts.some(x => x.hidden);
    return { total: p.prompts.length, prof, snap: p.prompts.length - prof, scored, hasHidden, chars: p.characters, repeat: p.repeat };
  }

  /* ---------- 세트에 적용 ---------- */
  async function apply(set, parsed, { withScores = true } = {}) {
    const { db, q } = A;
    // 기존 문항·회차 정리
    const oldPrompts = q.prompts(set.id).map(p => p.id);
    for (const r of q.rounds(set.id)) { await db.delWhere("images", i => i.roundId === r.id); await db.delWhere("scores", s => s.roundId === r.id); await db.del("rounds", r.id); }
    for (const id of oldPrompts) await db.del("prompts", id);

    // 평가 템플릿 맞추기 (형식이 정해져 있으면)
    if (parsed.templateFamily && A.S.templates[set.templateId]?.family !== parsed.templateFamily) {
      const t = A.tpl.latest(parsed.templateFamily); if (t) { set.templateId = t.id; A.toast(`평가 템플릿을 '${t.name} ${t.version}'로 맞췄어요`); }
    }
    set.repeat = parsed.repeat || set.repeat || 1;
    set.source = { format: parsed.format, formatName: parsed.formatName, fileName: parsed.fileName || "", hidden: parsed.meta.hidden || {}, summary: parsed.meta.summary || "" };
    if (parsed.meta.code) set.code = parsed.meta.code;
    if (!set.ip && parsed.meta.ip) set.ip = parsed.meta.ip;
    if (parsed.characters?.length) set.characters = parsed.characters;
    if (!set.model && parsed.meta.model) set.model = parsed.meta.model;

    const preset = A.tpl.preset();
    const round = { id: A.uid(), setId: set.id, no: 1, model: parsed.meta.model || set.model, genSettings: JSON.parse(JSON.stringify(preset)), status: "ready", note: "", createdAt: Date.now() };
    const prompts = [], images = [], scores = [];
    parsed.prompts.forEach((p, i) => {
      const pid = A.uid();
      prompts.push({ id: pid, setId: set.id, order: i, qid: p.qid, type: p.type, character: p.character || set.characters?.[0] || "", body: p.body, checkPoint: p.checkPoint, criteria: p.criteria, guard: p.guard, checks: p.checks, hidden: p.hidden });
      (withScores ? p.results : []).forEach(r => {
        const iid = A.uid();
        images.push({ id: iid, setId: set.id, roundId: round.id, promptId: pid, order: i, rep: r.rep, status: "done", blobId: null, fileName: r.fileName, log: `가져온 결과 (${parsed.fileName || "엑셀"})`, updatedAt: Date.now() });
        if (r.score) scores.push({ id: iid, setId: set.id, roundId: round.id, ...r.score, grader: parsed.meta.grader || A.S.me || "", savedAt: Date.now(), imported: true });
      });
    });
    if (images.length) round.status = scores.length ? "reviewing" : "generated";
    set.currentRoundId = round.id;
    await db.put("rounds", round); await db.putMany("prompts", prompts); await db.putMany("images", images); await db.putMany("scores", scores);
    await db.put("sets", set);
    return { prompts: prompts.length, images: images.length, scores: scores.length };
  }

  A.importer = { parseFile, parseText, summary, apply, checkCat };
})(window.App);
