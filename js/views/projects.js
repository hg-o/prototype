/* Projects — 실제 IRS Projects(캐릭터 목록) 화면 모양. 썸네일은 단색/아이콘으로 대신한다.
   여기 캐릭터가 작품 번호로 QA Home의 IP와 이어진다 (A.proj.byTitle). #/projects · #/projects/add[/:작품번호] */
(function (A) {
  const { esc } = A;
  const TITLES = [["이직로그", 837659], ["해시태그는 첫사랑", 844730], ["작전명 순정", 793275], ["별정직 공무원", 826341], ["가비지타임", 703844], ["마스크걸", 486122],
    ["오늘의 한요일은 여자다", 837504], ["내 최애는 막차를 탄다", 834896], ["다정한 침입자", 840839], ["별이삼샵", 737628]];
  const K = { job: 837659, hash: 844730, op: 793275, gov: 826341, gt: 703844, mask: 486122, han: 837504, bias: 834896, kind: 840839, star: 737628 };
  /* [이름, 번호, 작품, 이미지 없음] — 실제 화면 순서 그대로 */
  const SEED = [
    ["조이 (남성)", 24, "job"], ["에스더 (남성)", 25, "job"], ["성신우 (여성)", 41, "hash", 1], ["백설 (여성)", 42, "hash"], ["연이솔 (남성)", 43, "hash"], ["성신비 (남성)", 44, "hash"],
    ["고은혁", 47, "op"], ["심수애", 48, "op"], ["한마루", 57, "gov"], ["강차나", 58, "gov"], ["선우이든", 59, "gov"], ["나찰", 60, "gov", 1],
    ["기상호", 61, "gt"], ["성준수", 62, "gt"], ["공태성", 63, "gt"], ["김다은", 64, "gt"], ["정희찬", 66, "gt"], ["진재유", 78, "gt"],
    ["이현성", 79, "gt"], ["Test", 81, "mask"], ["에스더", 87, "job"], ["강수원", 89, "job"], ["백설", 91, "hash"], ["조이", 92, "job"],
    ["백도화", 93, "op"], ["맥스", 94, "job"], ["연이솔", 95, "hash"], ["성신우", 96, "hash"], ["성신비", 97, "hash"], ["한요일", 98, "han"],
    ["김상현", 99, "han"], ["이루하", 100, "han"], ["한유연", 101, "han"], ["신해인", 123, "bias"], ["이여운", 124, "bias"], ["원신영", 125, "bias"],
    ["한아른", 126, "bias"], ["성현재", 127, "bias"], ["정이한", 128, "kind"], ["권미래", 132, "kind"], ["오유주", 133, "bias"], ["서유진", 137, "kind"],
    ["오현재", 138, "kind"], ["한치오", 139, "kind"], ["박동", 140, "star"], ["test", 141, "job", 1], ["test", 142, "gt", 1], ["설효림", 143, "star"],
    ["지수원", 145, "star"], ["김진경", 150, "star"], ["하이안", 151, "star"], ["김광운", 153, "star"], ["오인호", 154, "star"], ["test-full", 164, "gt", 1],
  ].map(([name, no, t, noimg]) => ({ name, no, titleId: K[t], noimg: !!noimg }));

  /* IP별 캐릭터 (작품 번호 → 이름). Projects 카드 중 같은 캐릭터의 중복·테스트 항목은 뺀 목록 */
  const IP_CHARS = {
    844730: ["성신우", "백설", "연이솔", "성신비"],
    793275: ["고은혁", "심수애", "백도화"],
    826341: ["한마루", "강차나", "선우이든", "나찰"],
    703844: ["기상호", "성준수", "공태성", "김다은", "정희찬", "진재유", "이현성"],
    837659: ["에스더", "강수원", "조이", "맥스"],
    837504: ["한요일", "김상현", "이루하", "한유연"],
    834896: ["신해인", "이여운", "원신영", "한아른", "성현재", "오유주"],
    840839: ["정이한", "권미래", "서유진", "오현재", "한치오"],
    737628: ["박동", "설효림", "지수원", "김진경", "하이안", "김광운", "오인호"],
  };

  /* Add Character로 넣은 캐릭터는 meta 저장소에 둔다 */
  const added = () => A.S.meta.projChars?.v || [];
  const chars = () => [...SEED, ...added()];
  const titleLabel = id => { const t = TITLES.find(x => x[1] === id); return t ? `${t[0]} (${t[1]})` : String(id); };
  A.proj = {
    titles: TITLES, chars, titleLabel,
    /* IP의 Character List: 정해 둔 목록(IP_CHARS) + Add Character로 넣은 캐릭터. 목록이 없는 작품은 등록된 캐릭터 전부 */
    byTitle: titleId => {
      const id = +titleId, names = IP_CHARS[id];
      if (!names) return chars().filter(c => c.titleId === id);
      return [...names.map(n => SEED.find(c => c.titleId === id && c.name === n) || { name: n, titleId: id }), ...added().filter(c => c.titleId === id)];
    },
    async add(name, titleId) {
      const c = { name, no: Math.max(...chars().map(x => x.no)) + 1, titleId: +titleId, noimg: true };
      await A.db.put("meta", { id: "projChars", v: [...added(), c] });
      return c;
    },
  };

  const ICON = {
    plus: `<svg viewBox="64 64 896 896" width="1em" height="1em" fill="currentColor" aria-hidden="true"><path d="M482 152h60q8 0 8 8v704q0 8-8 8h-60q-8 0-8-8V160q0-8 8-8z"/><path d="M192 474h672q8 0 8 8v60q0 8-8 8H160q-8 0-8-8v-60q0-8 8-8z"/></svg>`,
    paint: `<svg viewBox="64 64 896 896" width="1em" height="1em" fill="currentColor" aria-hidden="true"><path d="M766.4 744.3c43.7 0 79.4-36.2 79.4-80.5 0-53.5-79.4-140.8-79.4-140.8S687 610.300 687 663.800c0 44.300 35.700 80.500 79.400 80.500zm-377.100-44.100c7.100 7.100 18.600 7.100 25.600 0l256.100-256c7.100-7.100 7.100-18.600 0-25.600l-256-256c-.600-.600-1.300-1.200-2-1.700l-78.200-78.200a9.110 9.110 0 00-12.800 0l-48 48a9.110 9.110 0 000 12.800l67.200 67.200-207.800 207.900c-7.100 7.100-7.100 18.600 0 25.600l255.900 256zm12.900-448.600l178.900 178.900H223.400l178.800-178.900zM904 816H120c-4.400 0-8 3.600-8 8v80c0 4.400 3.600 8 8 8h784c4.400 0 8-3.600 8-8v-80c0-4.400-3.600-8-8-8z"/></svg>`,
    pic: `<svg viewBox="64 64 896 896" width="1em" height="1em" fill="currentColor" aria-hidden="true"><path d="M928 160H96c-17.7 0-32 14.3-32 32v640c0 17.7 14.3 32 32 32h832c17.700 0 32-14.300 32-32V192c0-17.700-14.300-32-32-32zm-40 632H136v-39.900l138.500-164.300 150.100 178L658.100 489 888 761.600V792zm0-129.800L664.200 396.800c-3.200-3.800-9-3.800-12.200 0L424.600 666.400l-144-170.700c-3.200-3.800-9-3.800-12.200 0L136 652.700V232h752v430.200zM304 456a88 88 0 100-176 88 88 0 000 176zm0-116c15.500 0 28 12.500 28 28s-12.500 28-28 28-28-12.500-28-28 12.500-28 28-28z"/></svg>`,
  };

  function render(sub = []) {
    A.V().innerHTML = `<div class="pj-bar"><button class="btn pri" id="pjAdd">${ICON.plus}Add Character</button><button class="btn" data-pj="개수 확인">개수 확인</button><button class="btn" data-pj="IP 화풍">${ICON.paint}IP 화풍</button></div>
    <div class="pj-grid">${chars().map(c => `<div class="pj-card">
      <div class="pj-im${c.noimg ? " none" : ""}"${c.noimg ? "" : ` style="background:hsl(${(c.no * 47) % 360} 34% 80%)"`}>${c.noimg ? ICON.pic : ""}<button class="pj-more" data-pj="캐릭터 메뉴" aria-label="더 보기"><i></i><i></i><i></i></button></div>
      <div class="pj-meta"><div class="pj-nm">${esc(c.name)} <span>#${c.no}</span></div><div class="pj-title">${esc(titleLabel(c.titleId))}</div><span class="pj-tag">개수 확인 필요</span></div></div>`).join("")}</div>`;
    A.$$("[data-pj]").forEach(b => b.onclick = () => A.toast(`'${b.dataset.pj}'는 IRS 기존 기능이에요 — 프로토타입에서는 화면만 보여 줘요`));
    A.$("#pjAdd").onclick = () => A.go("/projects/add");
    if (sub[0] === "add") addModal(sub[1]);
  }

  /* Add Character 창: 이름 + 작품. 여기서 넣은 캐릭터가 QA Home IP의 Character List에 나온다 */
  function addModal(titleId) {
    const d = { name: "", titleId: TITLES.some(t => t[1] === +titleId) ? +titleId : null };
    const ov = A.modal(`<div class="row" style="justify-content:space-between"><h2>Add Character</h2><button class="btn" id="pjClose">닫기</button></div>
      <p class="sub">캐릭터를 작품에 등록해요. 등록한 캐릭터는 QA Home에서 같은 작품 IP의 Character List에 나와요.</p>
      <div class="form" style="grid-template-columns:1fr">
        <div class="f"><label>Webtoon Title<i>*</i></label><select class="in" id="pjTitle"><option value="">선택</option>${TITLES.map(([n, id]) => `<option value="${id}" ${d.titleId === id ? "selected" : ""}>${esc(n)} (${id})</option>`).join("")}</select></div>
        <div class="f"><label>Character Name<i>*</i></label><input class="in" id="pjName" placeholder="예: 조이"></div>
        <div class="f"><div class="row"><button class="btn pri" id="pjSave" disabled>Create</button></div></div>
      </div>`);
    ov.firstElementChild.style.maxWidth = "520px";
    const close = () => { ov.remove(); A.go("/projects"); };
    ov.onclick = x => { if (x.target === ov) close(); };
    A.$("#pjClose", ov).onclick = close;
    const name = A.$("#pjName", ov), title = A.$("#pjTitle", ov), save = A.$("#pjSave", ov);
    const sync = () => { save.disabled = !(d.name.trim() && d.titleId); };
    name.oninput = () => { d.name = name.value; sync(); };
    title.onchange = () => { d.titleId = +title.value || null; sync(); };
    (d.titleId ? name : title).focus();
    const submit = async () => { if (save.disabled) return; const c = await A.proj.add(d.name.trim(), d.titleId); ov.remove(); A.toast(`${c.name} #${c.no}을(를) 추가했어요`); A.go("/projects"); };
    save.onclick = submit; name.onkeydown = e => { if (e.key === "Enter") submit(); };
  }

  A.views.projects = { render };
})(window.App);
