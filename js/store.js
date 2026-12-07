/* 저장소 — IndexedDB, 실패하면 메모리 (참고 HTML의 openDB/tx/put/del/all 패턴)
   실제 서버에서는 이 파일이 Backend API 호출로 바뀐다. */
(function (A) {
  const STORES = ["sets", "prompts", "rounds", "images", "scores", "issues", "reports", "fixes", "templates", "blobs", "meta", "ips"];
  const S = A.S = { me: "", persist: true };
  STORES.forEach(s => S[s] = {});          // id → 객체 (메모리 캐시)
  let db = null;

  function openDB() {
    return new Promise(res => {
      try {
        const r = indexedDB.open("irs-image-qa-proto", 2);   // v2: ips(IP 썸네일) 추가
        r.onupgradeneeded = () => { const d = r.result; STORES.forEach(s => { if (!d.objectStoreNames.contains(s)) d.createObjectStore(s, { keyPath: "id" }); }); };
        r.onsuccess = () => res(r.result); r.onerror = () => res(null); r.onblocked = () => res(null);
      } catch (e) { res(null); }
    });
  }
  const tx = (store, mode, fn) => new Promise((res, rej) => {
    if (!db) return res(null);
    const t = db.transaction(store, mode); const s = t.objectStore(store); const out = fn(s);
    t.oncomplete = () => res(out && out.result !== undefined ? out.result : out); t.onerror = () => rej(t.error);
  });

  A.db = {
    async load() {
      db = await openDB();
      if (!db) { S.persist = false; return; }
      try {
        for (const s of STORES) for (const x of (await tx(s, "readonly", st => st.getAll())) || []) S[s][x.id] = x;
        S.me = S.meta.me?.v || "";
      } catch (e) { S.persist = false; }
    },
    async put(store, v) { S[store][v.id] = v; try { await tx(store, "readwrite", s => s.put(v)); } catch (e) { console.warn(e); } return v; },
    async putMany(store, list) {
      list.forEach(v => S[store][v.id] = v);
      if (!db) return;
      await new Promise((res, rej) => { const t = db.transaction(store, "readwrite"); const s = t.objectStore(store); list.forEach(v => s.put(v)); t.oncomplete = res; t.onerror = () => rej(t.error); });
    },
    async del(store, id) { delete S[store][id]; try { await tx(store, "readwrite", s => s.delete(id)); } catch (e) { console.warn(e); } },
    async delWhere(store, fn) { const ids = Object.values(S[store]).filter(fn).map(x => x.id); for (const id of ids) await A.db.del(store, id); },
    async clearAll() { for (const s of STORES) { S[s] = {}; if (db) await tx(s, "readwrite", st => st.clear()); } },
    list: (store, fn = () => true) => Object.values(S[store]).filter(fn),
  };

  /* ---- 조회 헬퍼 ---- */
  A.q = {
    set: id => S.sets[id],
    sets: () => A.db.list("sets").sort((a, b) => b.createdAt - a.createdAt),
    prompts: setId => A.db.list("prompts", p => p.setId === setId).sort((a, b) => a.order - b.order),
    rounds: setId => A.db.list("rounds", r => r.setId === setId).sort((a, b) => a.no - b.no),
    round: id => S.rounds[id],
    curRound: set => S.rounds[set.currentRoundId] || A.q.rounds(set.id).slice(-1)[0],
    images: roundId => A.db.list("images", i => i.roundId === roundId).sort((a, b) => a.order - b.order || a.rep - b.rep),
    score: imageId => S.scores[imageId],
    issues: (fn = () => true) => A.db.list("issues", fn).sort((a, b) => b.createdAt - a.createdAt),
    template: id => S.templates[id],
    /* IP = 세트의 상위 단위. 세트의 ip 이름으로 묶고, ips 저장소에는 썸네일·빈 IP만 둔다 */
    ipKey: set => (set.ip || "").trim(),
    ipRec: name => Object.values(S.ips).find(r => r.name === name),
    ips: () => {
      const m = new Map();
      const g = n => m.get(n) || m.set(n, { name: n, rec: null, sets: [], at: 0 }).get(n);
      Object.values(S.ips).forEach(r => { const x = g(r.name); x.rec = r; x.at = r.createdAt || 0; });
      A.q.sets().forEach(s => { const x = g(A.q.ipKey(s)); x.sets.push(s); x.at = Math.max(x.at, s.createdAt || 0); });
      return [...m.values()].sort((a, b) => !a.name - !b.name || b.at - a.at);   // IP 미지정은 맨 뒤
    },
    ip: name => A.q.ips().find(x => x.name === name),
  };
  A.ipLabel = name => name || "IP 미지정";
  A.ipPath = name => "/sets/ip/" + encodeURIComponent(name || "~");
  A.ipFromPath = part => !part || part === "~" ? "" : part;
})(window.App);
