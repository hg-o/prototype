/* 템플릿 — 평가 템플릿(버전 고정) · 위키 카테고리 · feature 수정 프롬프트 · 생성 프리셋
   기본 평가 문구와 태그는 qa-set-gen/references/axes.json(rubric·tags)에서 그대로 가져왔다. */
(function (A) {
  const RUBRIC = {
 "direction": {
  "name": "연출 반영",
  "desc": "제시문이 요청한 연출(앵글·조명·감정·동작·인원·외형 등)이 실제로 그려졌는가",
  "5": "요청한 연출이 정확히 그려짐",
  "4": "대부분 반영, 세부 하나가 약함",
  "3": "일부만 반영(예: 앵글은 맞는데 동작이 약함)",
  "2": "연출이 크게 약해짐",
  "1": "연출을 무시하고 무난한 기본 장면으로 그림",
  "note": "연출 반영 2점 이하인 행은 화풍 유지 점수 집계에서 빠진다(테스트가 성립하지 않았기 때문). 3D 질감·신체 오류는 그림 오류 칸에 적고 여기서 깎지 않는다. 서비스가 일부러 그리지 않는 연출이 빠진 것도 깎지 않는다."
 },
 "style": {
  "name": "화풍 유지",
  "desc": "레퍼런스(원작) 화풍과 얼마나 같은가",
  "5": "레퍼런스 컷 사이에 섞어도 구분 안 됨",
  "4": "채색·질감이나 얼굴 한 부위에 미세한 차이가 있지만 같은 작품으로 보임",
  "3": "같은 캐릭터인 건 알겠지만 다른 작품 그림 같음(눈매·턱·헤어 중 둘 이상이 원작과 다름), 또는 일부(배경, 한 인물)만 이탈",
  "2": "화풍 이탈이 뚜렷하고 캐릭터 식별이 헷갈림",
  "1": "실사·3D·일반 AI 그림풍으로 바뀌어 식별 불가",
  "na": "얼굴이 대부분 가려졌거나 너무 작아 생김새를 볼 수 없음. 이때는 5점을 주지 않는다."
 },
 "error": {
  "name": "그림 오류",
  "desc": "연출·화풍과 상관없이 그림 자체가 틀린 곳. 얼굴 생김새가 원작과 다른 것은 여기가 아니라 화풍 유지에서 본다.",
  "5": "오류 없음",
  "4": "확대해야 보이는 작은 오류 하나(소품 질감 등)",
  "3": "한눈에 보이는 오류가 있지만 인물은 멀쩡함(배경 3D 질감, 소품 끊김)",
  "2": "인물에 오류(손가락·팔다리·비율) 또는 배경이 전면 3D/실사",
  "1": "인물 구조가 무너져 쓸 수 없는 컷",
  "note": "그림 오류는 연출 반영 점수에서 빼지 않는다. 손가락이 6개여도 요청한 장면이 그려졌으면 연출 반영은 높게."
 }
};
  const TAGS = [
 [
  "얼굴 이탈(눈매·턱·코)",
  "눈 크기·세로 폭·홍채 크기, 눈꼬리 각도, 턱선·얼굴 폭, 코 모양이 원작과 다름. 원작보다 눈이 커지거나 쌍꺼풀이 생기는 미화도, 가늘고 날카로워지는 것도 여기."
 ],
 [
  "헤어 이탈(기장·앞머리·색)",
  "머리 기장, 앞머리 모양·방향, 머리색이 원작과 다름."
 ],
 [
  "레퍼런스 복붙(포즈·표정·구도)",
  "포즈·표정·고개 각도·구도까지 레퍼런스 한 장과 같음. 얼굴이 원작과 닮은 것은 목표 상태라 복붙이 아니다."
 ],
 [
  "3D·실사 질감(배경·옷·소품)",
  "배경·옷·소품이 3D 렌더나 실사 사진 질감으로 보임."
 ],
 [
  "채색 방식 변경(셀→반무테)",
  "원작의 셀 채색이 그라데이션·반무테 등 다른 채색으로 바뀜."
 ],
 [
  "일러스트풍 디테일 과다",
  "머리카락 결, 옷 주름, 배경 묘사가 원작보다 촘촘하고 화려한 범용 일러스트 톤."
 ],
 [
  "머리 광택 끊김",
  "머리 하이라이트가 끊기거나 원작과 다른 방식으로 들어감."
 ],
 [
  "표정에서 화풍 이탈",
  "강한 표정에서 얼굴이 다른 그림체로 무너짐."
 ],
 [
  "비율·등신 이탈",
  "얼굴 대비 몸 크기, 목 두께, 등신이 원작과 다름."
 ],
 [
  "손가락·팔다리 오류",
  "손가락 수, 팔다리 추가·누락, 관절 꺾임."
 ],
 [
  "연출 미반영(앵글·조명·동작)",
  "제시문의 앵글·조명·동작·소품 지시가 빠짐(서비스가 일부러 그리지 않는 연출은 제외)."
 ],
 [
  "배경 오류(장소·소품 불일치)",
  "장소·소품이 제시문과 다르거나 구조가 이상함."
 ],
 [
  "기타",
  "위에 없는 문제. 사유에 자세히."
 ]
];
  const scale = k => ({ 5: RUBRIC[k]["5"], 4: RUBRIC[k]["4"], 3: RUBRIC[k]["3"], 2: RUBRIC[k]["2"], 1: RUBRIC[k]["1"] });
  const SCORE3 = [
    { key: "direction", type: "score", name: RUBRIC.direction.name, desc: RUBRIC.direction.desc, scale: scale("direction"), note: RUBRIC.direction.note, allowNA: false },
    { key: "style", type: "score", name: RUBRIC.style.name, desc: RUBRIC.style.desc, scale: scale("style"), allowNA: true, naLabel: "판정불가", naDesc: RUBRIC.style.na },
    { key: "error", type: "score", name: RUBRIC.error.name, desc: RUBRIC.error.desc, scale: scale("error"), note: RUBRIC.error.note, allowNA: false },
    { key: "copy", type: "flag", name: "레퍼런스 복붙", desc: "포즈·표정·고개 각도·구도까지 레퍼런스 한 장과 같음. 얼굴이 원작과 닮은 것은 복붙이 아니다." },
  ];
  /* 분석 규칙: 어떤 항목이 '연출'·'화풍'인지, 무엇을 화풍 평균에서 뺄지 */
  const ANALYSIS = { direction: "direction", style: "style", error: "error", excludeDirectionLte: 2, excludeFlags: ["copy"], baseline: { direction: 4, style: 4, check: 0.9 } };

  const DEFAULTS = {
    rubric: [
      {
        family: "rubric-style", name: "화풍 QA", version: "2.1", note: "qa-set-gen 채점지(v2.1)와 같은 항목",
        body: { items: SCORE3, tags: TAGS, useChecks: false, reasonRule: { scoreLte: 2, flags: ["copy"], checkX: false }, analysis: ANALYSIS }
      },
      {
        family: "rubric-instruction", name: "지시 QA", version: "c1", note: "instruction-qa-gen 고정 10문항(체크 c1)과 같은 항목",
        body: {
          items: [...SCORE3,
            { key: "gpt", type: "flag", name: "GPT 그림체 변화", desc: "원작에 없던 범용 AI 일러스트 쪽으로 바뀌었는가." },
            { key: "parts", type: "multiflag", name: "변화 부위", desc: "GPT 그림체 변화가 보인 부위를 모두 고른다.", options: ["눈", "머리", "채색", "선", "배경"] }],
          tags: TAGS, useChecks: true, reasonRule: { scoreLte: 2, flags: ["copy", "gpt"], checkX: true },
          analysis: { ...ANALYSIS, excludeFlags: ["copy"] }
        }
      },
    ],
    /* 위키 카테고리 — 임시안. 레퍼런스를 받으면 설정 › 위키 카테고리에서 교체 */
    wiki: {
      family: "wiki-categories", name: "위키 카테고리", version: "임시1", note: "레퍼런스 받기 전 임시 양식",
      body: {
        categories: [
          { key: "style", name: "화풍 이탈", fields: [
            { key: "title", label: "제목", type: "text", required: true },
            { key: "part", label: "이탈 부위", type: "select", options: ["눈매", "턱·얼굴형", "헤어", "채색", "선", "등신", "기타"] },
            { key: "symptom", label: "증상", type: "textarea", required: true },
            { key: "severity", label: "심각도", type: "select", options: ["치명", "높음", "보통", "낮음"] }] },
          { key: "direction", name: "연출 미반영", fields: [
            { key: "title", label: "제목", type: "text", required: true },
            { key: "asked", label: "요청한 연출", type: "text" },
            { key: "got", label: "실제 결과", type: "textarea", required: true },
            { key: "severity", label: "심각도", type: "select", options: ["치명", "높음", "보통", "낮음"] }] },
          { key: "error", name: "그림 오류", fields: [
            { key: "title", label: "제목", type: "text", required: true },
            { key: "where", label: "오류 위치", type: "select", options: ["손가락", "팔다리", "비율", "배경", "소품", "기타"] },
            { key: "symptom", label: "증상", type: "textarea", required: true },
            { key: "severity", label: "심각도", type: "select", options: ["치명", "높음", "보통", "낮음"] }] },
          { key: "copy", name: "레퍼런스 복붙", fields: [
            { key: "title", label: "제목", type: "text", required: true },
            { key: "ref", label: "닮은 레퍼런스", type: "text" },
            { key: "memo", label: "비고", type: "textarea" },
            { key: "severity", label: "심각도", type: "select", options: ["치명", "높음", "보통", "낮음"] }] },
          { key: "etc", name: "기타", fields: [
            { key: "title", label: "제목", type: "text", required: true },
            { key: "memo", label: "내용", type: "textarea", required: true },
            { key: "severity", label: "심각도", type: "select", options: ["치명", "높음", "보통", "낮음"] }] },
        ]
      }
    },
    /* feature 수정 프롬프트 — 임시안. 원본을 받으면 설정 › feature 수정 프롬프트에서 교체 */
    fix: {
      family: "fix-prompt", name: "feature 수정 프롬프트", version: "임시1", note: "원본 받기 전 임시 양식",
      body: {
        text: `[feature 수정 요청] {{IP}} · {{모델}} · {{회차}}차 이미지 QA 결과

아래 문제를 고쳐 주세요. 근거는 이미지 QA {{장수}}장 채점 결과입니다.

## 고칠 문제
{{문제목록}}

## 근거
{{근거}}

## 반드시 유지할 점 (회귀 금지)
{{유지할점}}

## 재현용 제시문 예시
{{제시문예시}}

수정 후 같은 시험지로 다음 회차 QA를 돌려 비교합니다.`
      }
    },
    preset: {
      family: "gen-preset", name: "생성 프리셋", version: "1", note: "",
      body: {
        profile: { model: "gpt-image-2", quality: "high", variant: "DEFAULT", ratio: "2:3", logo: "none", weight: "project", extra: "" },
        snapshot: { model: "gpt-image-2", quality: "medium", variant: "DEFAULT", ratio: "2:3", logo: "none", weight: "project", continuity: false, extra: "" },
      }
    },
  };
  A.FIX_VARS = ["IP", "모델", "회차", "장수", "문제목록", "근거", "유지할점", "제시문예시"];

  const make = (kind, d) => ({ id: `${d.family}@${d.version}`, kind, family: d.family, name: d.name, version: d.version, note: d.note, body: d.body, createdAt: Date.now() });

  A.tpl = {
    async seed() {
      const have = new Set(Object.keys(A.S.templates));
      const all = [...DEFAULTS.rubric.map(d => make("rubric", d)), make("wiki", DEFAULTS.wiki), make("fix", DEFAULTS.fix), make("preset", DEFAULTS.preset)];
      for (const t of all) if (!have.has(t.id) && !A.db.list("templates", x => x.family === t.family).length) await A.db.put("templates", t);
    },
    /* family 별 최신 버전 */
    latest(family) { return A.db.list("templates", t => t.family === family).sort((a, b) => b.createdAt - a.createdAt)[0]; },
    families(kind) { return [...new Set(A.db.list("templates", t => t.kind === kind).map(t => t.family))].map(f => A.tpl.latest(f)); },
    versions(family) { return A.db.list("templates", t => t.family === family).sort((a, b) => b.createdAt - a.createdAt); },
    rubricOf(set) { return A.S.templates[set.templateId]?.body || A.tpl.latest("rubric-style").body; },
    wiki() { return A.tpl.latest("wiki-categories").body; },
    fix() { return A.tpl.latest("fix-prompt"); },
    preset() { return A.tpl.latest("gen-preset").body; },
    /* 새 버전 저장 — 기존 버전은 그대로 남아 이전 세트가 계속 쓴다 */
    async saveVersion(base, body, version, note) {
      const t = { id: `${base.family}@${version}`, kind: base.kind, family: base.family, name: base.name, version, note: note || "", body, createdAt: Date.now() };
      if (A.S.templates[t.id]) throw new Error("같은 버전 이름이 이미 있어요");
      await A.db.put("templates", t); return t;
    },
    nextVersion(v) { const m = String(v).match(/^(.*?)(\d+)$/); return m ? m[1] + (+m[2] + 1) : v + ".1"; },
  };
})(window.App);
