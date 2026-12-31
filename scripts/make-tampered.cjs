// 差异脚本自测：注入两种此前会漏报的变化，确认 v3 脚本能检测
const fs = require("fs");
const base = JSON.parse(fs.readFileSync("C:/Users/jonyho/Documents/UniComp-dev/unicomp/fixtures/eligibility-baseline.json", "utf8"));
const tampered = JSON.parse(JSON.stringify(base));
// 场景1：非首项赛事删除一个档案组（lanqiao-bei 删 p3）
delete tampered.lanqiao_beii; // noop guard
delete tampered["lanqiao-bei"]["p3_大三英语"];
// 场景2：新增整项赛事（含两个档案组的判读项）
tampered["fake-new-comp"] = {
  "p1_大二计算机": [{ id: "major", verdict: "pass" }, { id: "grade", verdict: "review" }],
  "p2_研究生自动化": [{ id: "major", verdict: "fail" }],
};
fs.writeFileSync("C:/Users/jonyho/Documents/UniComp-dev/unicomp/fixtures/eligibility-tampered.json", JSON.stringify(tampered), "utf8");
console.log("tampered fixture written");
