/* 내보내기·불러오기 — JSON(irs-image-qa/v2, 참고 HTML v1 확장), 채점 엑셀, 텍스트 문서 */
(function (A) {
  const FORMAT = "irs-image-qa/v2";
  const SET_STORES = ["prompts", "rounds", "images", "scores", "issues", "reports", "fixes"];

  async function exportJSON(setIds) {
    if (!A.S.me) { A.toast("오른쪽 위에서 작업자 이름을 먼저 넣어 주세요"); A.askName(); return; }
    const sets = (setIds || Object.keys(A.S.sets)).map(id => A.S.sets[id]).filter(Boolean);
    if (!sets.length) { A.toast("내보낼 세트가 없어요"); return; }
    const ids = new Set(sets.map(s => s.id));
    const out = { format: FORMAT, exportedAt: new Date().toISOString(), submitter: A.S.me, sets, templates: Object.values(A.S.templates) };
    SET_STORES.forEach(st => out[st] = A.db.list(st, x => ids.has(x.setId)));
    out.ips = Object.values(A.S.ips).filter(r => sets.some(s => A.q.ipKey(s) === r.name));
    const blobIds = new Set([...out.images.map(i => i.blobId), ...sets.flatMap(s => s.refs || []), ...out.ips.map(r => r.thumb)].filter(Boolean));
    out.blobs = [...blobIds].map(id => A.S.blobs[id]).filter(Boolean);
    const json = JSON.stringify(out);
    A.download(`IRS이미지QA_${A.S.me.replace(/[\\/:*?"<>|\s]+/g, "_")}_${A.stamp()}_${sets.length}세트.json`, json, "application/json");
    A.toast(`${sets.length}세트 내보냄 (${(json.length / 1048576).toFixed(1)}MB)`);
  }

  async function importJSON() {
    const files = await A.pickFiles({ accept: ".json,application/json" }); let n = 0, skip = 0;
    for (const f of files) {
      try {
        const j = JSON.parse(await f.text());
        if (j.format !== FORMAT) throw new Error(j.format === "irs-image-qa/v1" ? "예전 로컬 작업 도구(v1) 파일이에요 — 이 프로토타입은 v2만 읽어요" : "이 도구에서 내보낸 JSON이 아니에요");
        for (const t of j.templates || []) if (!A.S.templates[t.id]) await A.db.put("templates", t);
        await A.db.putMany("blobs", (j.blobs || []).filter(b => !A.S.blobs[b.id]));
        for (const r of j.ips || []) if (!A.S.ips[r.id] && !A.q.ipRec(r.name)) await A.db.put("ips", r);
        for (const s of j.sets) {
          if (A.S.sets[s.id]) { skip++; continue; }
          await A.db.put("sets", s);
          for (const st of SET_STORES) await A.db.putMany(st, (j[st] || []).filter(x => x.setId === s.id));
          n++;
        }
      } catch (e) { A.toast(f.name + ": " + e.message); }
    }
    if (files.length) { A.toast(`${n}세트 불러옴` + (skip ? `, 이미 있는 ${skip}세트는 건너뜀` : "")); A.render(); }
  }

  /* 채점 엑셀: 기존 시험지와 같은 열 순서 (qa-set-gen) / 지시 QA는 회차 줄을 펼친 표 */
  function exportXlsx(set, round) {
    const rub = A.tpl.rubricOf(set); const prompts = A.q.prompts(set.id); const P = Object.fromEntries(prompts.map(p => [p.id, p]));
    const imgs = A.q.images(round.id);
    const scoreItems = rub.items.filter(i => i.type === "score"), flags = rub.items.filter(i => i.type === "flag"), multi = rub.items.filter(i => i.type === "multiflag");
    const maxChecks = Math.max(0, ...prompts.map(p => p.checks?.length || 0));
    const head = ["ID", ...(A.multiChar(set) ? ["캐릭터"] : []), ...(set.repeat > 1 ? ["생성"] : []), "유형", "제시문", "확인할 지점", "판별 기준",
      ...scoreItems.map(i => `${i.name}\n(1~5)`), ...flags.map(i => `${i.name}(O)`), ...multi.flatMap(i => i.options.map(o => `${i.name}\n${o}(O)`)),
      "이슈 태그", "사유", "이미지 링크·파일명", ...Array.from({ length: maxChecks }, (_, k) => `체크 ${k + 1}`)];
    const rows = imgs.map(im => {
      const p = P[im.promptId], s = A.S.scores[im.id] || { values: {} }, v = s.values || {};
      return [p.qid, ...(A.multiChar(set) ? [p.character] : []), ...(set.repeat > 1 ? [im.rep] : []), A.typeName(p.type), p.body, p.checkPoint, p.criteria,
        ...scoreItems.map(i => v[i.key] === "na" ? (i.naLabel || "판정불가") : v[i.key] ?? ""), ...flags.map(i => v[i.key] ? "O" : ""), ...multi.flatMap(i => i.options.map(o => (v[i.key] || []).includes(o) ? "O" : "")),
        s.tag || "", s.reason || "", im.fileName || "", ...Array.from({ length: maxChecks }, (_, k) => s.checks?.[k] || "")];
    });
    const meta = [[`${A.S.templates[set.templateId]?.name || "이미지 QA"} 채점지 (${round.no}차)`], ["셋 ID", set.code || set.id, "IP", set.ip || ""], ["평가자", A.S.me || "", "이미지 모델·빌드", round.model || set.model || ""], ["평가일", A.today(), "채점 진행", `${imgs.filter(i => A.S.scores[i.id]).length} / ${imgs.length}`], [], []];
    const ws = XLSX.utils.aoa_to_sheet([...meta, head, ...rows]);
    ws["!cols"] = head.map(h => ({ wch: /제시문|확인할|판별|사유/.test(h) ? 40 : 12 }));
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "채점");
    XLSX.writeFile(wb, `QA셋_${set.code || set.ip || "set"}_${round.no}차_${A.S.me || "작업자"}.xlsx`);
  }

  A.exporter = { exportJSON, importJSON, exportXlsx };
})(window.App);
