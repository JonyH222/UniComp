const fs = require("fs");
const OUT = "C:/Users/jonyho/.qwenworkcn/workspace/my86eubbcwq8jkus/outputs";
const f = fs.readdirSync(OUT).find((n) => n.includes("v0.md"));
const t = fs.readFileSync(OUT + "/" + f, "utf8");
console.log("== sections ==");
t.split("\n").filter((l) => l.startsWith("## ")).forEach((l) => console.log(l));
const rows = t
  .split("\n")
  .filter((l) => l.startsWith("|") && !l.startsWith("| 名称") && !l.includes("---"));
const cats = {};
const st = {};
let count = 0;
for (const r of rows) {
  const c = r.split("|").map((s) => s.trim());
  if (c.length >= 10) {
    count++;
    cats[c[2]] = (cats[c[2]] || 0) + 1;
    st[c[8]] = (st[c[8]] || 0) + 1;
  }
}
console.log("== col2(类别) values ==", cats);
console.log("== col8(层级) values ==", st, "rows:", count);
const d = fs.readFileSync("C:/Users/jonyho/Documents/UniComp-dev/unicomp/src/data/competitions.ts", "utf8");
console.log("== existing slugs ==");
console.log((d.match(/slug: "([^"]+)"/g) || []).map((s) => s.slice(7, -1)).join(","));
