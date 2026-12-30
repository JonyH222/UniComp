// Phase B 验收夹具生成（仅本地，不进 Git）：
// 1) notice_cn.pdf       —— 含中文文本层的 PDF（本地提取路径）
// 2) notice_render.png   —— 通知渲染为位图（图片上传路径测试）
// 3) notice_scanned.pdf  —— 仅含图片无文本层的 PDF（扫描件 OCR 路径测试）
// 4) notice.docx         —— 最小合法 docx（Word 提取路径测试）
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { createCanvas } from "@napi-rs/canvas";
import JSZip from "jszip";

const OUT = process.argv[2] || "fixtures";
mkdirSync(OUT, { recursive: true });

const NOTICE = [
  "关于举办2026年第七届全国大学生数字创意设计大赛的通知",
  "各普通高等学校：",
  "为提升大学生数字创新与设计能力，经教育部高等教育司批准，中国设计工业协会主办第七届",
  "全国大学生数字创意设计大赛。本赛事为国家级B类学科竞赛。",
  "一、报名时间：2026年4月10日9:00至2026年5月20日17:00，逾期系统自动关闭，不予受理。",
  "二、参赛资格：全日制在校本科生、专科生及研究生均可报名，以团队形式参赛，每队2至5人，",
  "每名队员只能加入一个团队，指导教师不超过2人。",
  "三、提交材料：参赛作品源文件（PSD或AI格式）、800字以内设计说明书、团队成员学生证扫描件。",
  "四、奖项设置：设一等奖10名、二等奖30名、三等奖60名，颁发证书及奖金，",
  "另设优秀指导教师奖和最佳组织奖。",
  "中国设计工业协会",
  "2026年3月2日",
];

// —— 1) 文本层 PDF（复用 make-fixtures 的方式）——
async function makeTextPdf() {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const fontkit = (await import("@pdf-lib/fontkit")).default;
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const fontBytes = readFileSync("C:/Windows/Fonts/simhei.ttf");
  const font = await doc.embedFont(fontBytes, { subset: false });
  const page = doc.addPage([595, 842]);
  let y = 790;
  for (const line of NOTICE) {
    page.drawText(line, { x: 56, y, size: 15, font, color: rgb(0, 0, 0) });
    y -= 30;
  }
  writeFileSync(path.join(OUT, "notice_cn.pdf"), await doc.save());
  console.log("1) text pdf ok");
}

// —— 2) 位图渲染（模拟纸质通知拍照/截图）——
function makePng() {
  const canvas = createCanvas(900, 1200);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, 900, 1200);
  ctx.fillStyle = "#000000";
  ctx.font = "28px SimHei";
  let y = 70;
  for (const line of NOTICE) {
    // 简单自动换行
    let x = 50;
    for (const ch of line) {
      const w = ctx.measureText(ch).width;
      if (x + w > 850) { x = 50; y += 44; }
      ctx.fillText(ch, x, y);
      x += w;
    }
    y += 44;
  }
  writeFileSync(path.join(OUT, "notice_render.png"), canvas.toBuffer("image/png"));
  console.log("2) png ok");
  return path.join(OUT, "notice_render.png");
}

// —— 3) 扫描件 PDF（页面只有图片）——
async function makeScannedPdf(pngPath) {
  const { PDFDocument } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  const img = await doc.embedPng(readFileSync(pngPath));
  const page = doc.addPage([595, 842]);
  page.drawImage(img, { x: 20, y: 22, width: 555, height: 798 });
  writeFileSync(path.join(OUT, "notice_scanned.pdf"), await doc.save());
  console.log("3) scanned pdf ok");
}

// —— 4) 最小合法 .docx ——
async function makeDocx() {
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const body = NOTICE.map((p) => `<w:p><w:r><w:t xml:space="preserve">${esc(p)}</w:t></w:r></w:p>`).join("");
  const zip = new JSZip();
  zip.file("[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`);
  zip.file("_rels/.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`);
  zip.file("word/document.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:body>${body}<w:sectPr/></w:body></w:document>`);
  const buf = await zip.generateAsync({ type: "nodebuffer" });
  writeFileSync(path.join(OUT, "notice.docx"), buf);
  console.log("4) docx ok");
}

await makeTextPdf();
const png = makePng();
await makeScannedPdf(png);
await makeDocx();
console.log("fixtures ready in", OUT);
