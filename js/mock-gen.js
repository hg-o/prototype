/* 목업 생성 큐 — 실제 서버에서는 작업 큐 + 생성 워커가 맡는다.
   동시 3건, 600~1500ms 지연, 약 5% 실패. 결과 폴더를 연결하면 파일명(Q01_*.png)으로 매칭한 이미지를 쓴다. */
(function (A) {
  const CONC = 3, FAIL = 0.05;
  const G = A.gen = { running: false, roundId: null, listeners: new Set(), folder: {} /* roundId → {key: [blobId…]} */ };
  const emit = () => G.listeners.forEach(f => { try { f(); } catch (e) { console.warn(e); } });
  G.on = f => { G.listeners.add(f); return () => G.listeners.delete(f); };

  /* 문항 × 반복 수만큼 이미지 칸을 만든다(이미 있으면 둔다) */
  G.ensureSlots = async (set, round) => {
    const have = new Set(A.q.images(round.id).map(i => i.promptId + "|" + i.rep));
    const add = [];
    A.q.prompts(set.id).forEach(p => { for (let r = 1; r <= (set.repeat || 1); r++) if (!have.has(p.id + "|" + r)) add.push({ id: A.uid(), setId: set.id, roundId: round.id, promptId: p.id, order: p.order, rep: r, status: "idle", blobId: null, fileName: "", log: "", updatedAt: Date.now() }); });
    await A.db.putMany("images", add); return add.length;
  };

  G.queue = async (images) => { for (const i of images) { i.status = "queued"; i.updatedAt = Date.now(); } await A.db.putMany("images", images); };

  G.start = async (set, round) => {
    if (G.running) return;
    G.running = true; G.roundId = round.id; round.status = "generating"; await A.db.put("rounds", round); emit();
    const work = async () => {
      while (G.running) {
        const next = A.q.images(round.id).find(i => i.status === "queued");
        if (!next) return;
        next.status = "running"; await A.db.put("images", next); emit();
        const t0 = Date.now(); await new Promise(r => setTimeout(r, 600 + Math.random() * 900));
        if (!G.running) { next.status = "queued"; await A.db.put("images", next); return; }
        const p = A.S.prompts[next.promptId]; const cfg = A.genCfg ? A.genCfg(round, p.type) : (round.genSettings?.[p.type] || {});
        const key = G.keyOf(p, next.rep); const fromFolder = G.folder[round.id]?.[key];
        const fail = !fromFolder && Math.random() < FAIL;
        next.status = fail ? "failed" : "done";
        if (fromFolder) { next.blobId = fromFolder.blobId; next.fileName = fromFolder.name; }
        next.model = cfg.model || round.model || set.model;
        next.log = [`[${new Date().toLocaleTimeString()}] model=${next.model} type=${p.type} quality=${cfg.quality} variant=${cfg.variant} ratio=${cfg.ratio} logo=${cfg.logo} weight=${cfg.weight}${p.type === "snapshot" ? " continuity=" + !!cfg.continuity : ""} refs=${set.refs?.length || 0}`,
          `prompt: ${String(p.body).slice(0, 80).replace(/\n/g, " ")}…`, cfg.extra ? `extra: ${cfg.extra}` : "",
          fail ? "result: FAILED (mock) — 타임아웃" : `result: ok (mock${fromFolder ? ", 폴더 이미지 " + fromFolder.name : ""}) ${((Date.now() - t0) / 1000).toFixed(1)}s`].filter(Boolean).join("\n");
        next.updatedAt = Date.now(); await A.db.put("images", next); emit();
      }
    };
    await Promise.all(Array.from({ length: CONC }, work));
    const all = A.q.images(round.id);
    if (G.running && !all.some(i => i.status === "queued" || i.status === "running")) { round.status = !all.some(i => i.status === "done") ? "ready" : all.some(i => A.S.scores[i.id]) ? "reviewing" : "generated"; await A.db.put("rounds", round); }
    G.running = false; emit();
  };
  G.stop = () => { G.running = false; emit(); };

  /* 파일명에서 문항 키: 캐릭터(있으면)|Q01|반복 */
  G.keyOf = (p, rep) => [p.character || "", p.qid.trim().toUpperCase(), rep].join("|");

  /* 결과 이미지 폴더 연결: 파일명 Q01_7420.png / 조이_Q01_2.png 처럼 문항 ID가 들어 있으면 매칭 */
  G.connectFolder = async (set, round, files) => {
    files = files.filter(f => f.type.startsWith("image/")).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    const prompts = A.q.prompts(set.id); const map = {}; let used = 0;
    const byQ = A.groupBy(files, f => (f.name.match(/(?:^|[_\-\s])(Q\d+)/i) || [])[1]?.toUpperCase() || "");
    for (const p of prompts) {
      let list = byQ[p.qid.trim().toUpperCase()] || [];
      if (p.character && prompts.some(x => x.character && x.character !== p.character)) list = list.filter(f => f.name.includes(p.character));
      for (let r = 1; r <= (set.repeat || 1) && r <= list.length; r++) {
        const f = list[r - 1]; const im = await A.img.prepare(f); await A.db.put("blobs", im);
        map[G.keyOf(p, r)] = { blobId: im.id, name: f.name }; used++;
      }
    }
    G.folder[round.id] = map;
    /* 이미 완료된 칸에도 바로 반영 */
    const imgs = A.q.images(round.id); const upd = [];
    for (const i of imgs) { const m = map[G.keyOf(A.S.prompts[i.promptId], i.rep)]; if (m && (i.status === "done" || i.status === "failed")) { i.blobId = m.blobId; i.fileName = m.name; i.status = "done"; upd.push(i); } }
    await A.db.putMany("images", upd); emit();
    return { files: files.length, matched: used, applied: upd.length };
  };
})(window.App);
