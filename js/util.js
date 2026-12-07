/* 공통 유틸 — 참고 HTML(IRS_ImageQA_로컬작업도구.html)의 헬퍼를 그대로 옮김 */
window.App = window.App || {};
window.App.views = window.App.views || {};
(function (A) {
  const pad = n => String(n).padStart(2, "0");
  A.today = () => { const d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); };
  A.hhmm = t => { const d = new Date(t); return pad(d.getHours()) + ":" + pad(d.getMinutes()); };
  A.dt = t => t ? new Date(t).toLocaleString() : "–";
  A.esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  A.uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  A.typeName = t => t === "profile" ? "프로필" : "스냅샷";
  A.round1 = (v, d = 2) => v == null || isNaN(v) ? "–" : (Math.round(v * 10 ** d) / 10 ** d).toFixed(d);
  A.pct = v => v == null || isNaN(v) ? "–" : Math.round(v * 100) + "%";
  A.V = () => document.getElementById("view");
  A.$ = (s, r = document) => r.querySelector(s);
  A.$$ = (s, r = document) => [...r.querySelectorAll(s)];

  A.toast = t => { const n = document.querySelectorAll(".toast").length; const d = document.createElement("div"); d.className = "toast"; d.style.bottom = (24 + n * 48) + "px"; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 2600); };
  A.zoom = s => { const z = document.createElement("div"); z.className = "zoom"; z.innerHTML = `<img src="${s}" alt="">`; z.onclick = () => z.remove(); document.body.appendChild(z); };
  document.addEventListener("keydown", e => { if (e.key === "Escape") document.querySelectorAll(".zoom,.ov").forEach(n => n.remove()); });

  /* 모달: html 문자열을 받아 .ov/.modal로 띄우고 노드를 돌려줌 */
  A.modal = (html, { wide = false } = {}) => {
    const ov = document.createElement("div"); ov.className = "ov";
    ov.innerHTML = `<div class="modal${wide ? " wide" : ""}" role="dialog">${html}</div>`;
    ov.onclick = x => { if (x.target === ov) ov.remove(); };
    document.body.appendChild(ov);
    ov.querySelectorAll("[data-close]").forEach(b => b.onclick = () => ov.remove());
    return ov;
  };

  A.copy = async text => {
    try { await navigator.clipboard.writeText(text); A.toast("복사했어요"); }
    catch (e) { const t = document.createElement("textarea"); t.value = text; document.body.appendChild(t); t.select(); document.execCommand("copy"); t.remove(); A.toast("복사했어요"); }
  };
  A.download = (name, data, type = "text/plain") => {
    const blob = data instanceof Blob ? data : new Blob([data], { type });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  A.stamp = () => { const d = new Date(); return String(d.getFullYear()).slice(2) + pad(d.getMonth() + 1) + pad(d.getDate()) + "-" + pad(d.getHours()) + pad(d.getMinutes()); };
  A.pickFiles = ({ accept = "*", multiple = true, dir = false } = {}) => new Promise(res => {
    const i = document.createElement("input"); i.type = "file"; i.accept = accept; i.multiple = multiple;
    if (dir) { i.webkitdirectory = true; }
    i.onchange = () => res([...i.files]); i.click();
  });
  A.groupBy = (arr, fn) => arr.reduce((m, x) => { const k = fn(x); (m[k] ||= []).push(x); return m; }, {});
  A.multiChar = set => new Set(Object.values(A.S.prompts).filter(p => p.setId === set.id).map(p => p.character)).size > 1;
  A.avg = arr => { const v = arr.filter(x => typeof x === "number"); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
})(window.App);
