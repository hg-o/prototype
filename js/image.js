/* 이미지 — readFile/hashOf/prepare는 참고 HTML 그대로, placeholder는 목업 생성용 */
(function (A) {
  function readFile(f) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); }); }
  async function hashOf(b64) {
    try {
      const L = b64.length, part = L <= 2200000 ? b64 : b64.slice(0, 2000000);
      const bin = atob(part) + (L > 2200000 ? atob(b64.slice(L - 200000)) : "");
      const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      const h = await crypto.subtle.digest("SHA-256", u);
      return "img_" + [...new Uint8Array(h)].slice(0, 12).map(b => b.toString(16).padStart(2, "0")).join("") + "_" + b64.length.toString(36);
    } catch (e) { return "img_" + A.uid(); }
  }
  /* max: 긴 변 최대 픽셀. 결과 이미지는 1600으로 줄여 브라우저 저장 공간을 아낀다 */
  async function prepare(file, max = 1600) {
    let url = await readFile(file), mime = file.type || "image/png";
    const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    if (Math.max(im.width, im.height) > max || file.size > 4e6) {
      const s = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement("canvas");
      c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
      url = c.toDataURL("image/jpeg", .9); mime = "image/jpeg";
    }
    const data = url.split(",")[1];
    return { id: await hashOf(data), name: file.name || "image", mime, data };
  }
  A.img = {
    readFile, hashOf, prepare,
    src(blobId) { const m = A.S.blobs[blobId]; return m ? `data:${m.mime};base64,${m.data}` : ""; },
    /* 생성 결과 이미지 주소: 실제 파일 > placeholder */
    of(image) {
      if (!image) return "";
      if (image.blobId && A.S.blobs[image.blobId]) return A.img.src(image.blobId);
      const p = A.S.prompts[image.promptId];
      return A.img.placeholder(p, image);
    },
    placeholder(p, image) {
      const prof = p?.type === "profile";
      const [c1, c2] = prof ? ["#DCEFE3", "#9FD8B4"] : ["#E3E8F2", "#AEBBD6"];
      const st = image?.status;
      const label = st === "failed" ? "생성 실패" : st === "queued" ? "대기" : st === "running" ? "생성 중…" : (prof ? "PROFILE" : "SNAPSHOT");
      const fg = st === "failed" ? "#E5484D" : "#3A4250";
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800" viewBox="0 0 600 800">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs>
<rect width="600" height="800" fill="url(#g)"/>
<circle cx="300" cy="300" r="110" fill="#ffffff66"/><rect x="170" y="430" width="260" height="300" rx="120" fill="#ffffff55"/>
<text x="300" y="120" font-family="sans-serif" font-size="64" font-weight="700" text-anchor="middle" fill="${fg}">${A.esc(p?.qid || "")}${image?.rep > 1 || (image && A.S.sets[image.setId]?.repeat > 1) ? "·" + image.rep : ""}</text>
<text x="300" y="770" font-family="sans-serif" font-size="30" text-anchor="middle" fill="${fg}">${label}</text></svg>`;
      return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    },
  };
})(window.App);
