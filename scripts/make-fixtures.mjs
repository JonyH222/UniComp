// 测试夹具生成（仅本地验收用，不进 Git）：中文文本层 PDF + 扫描版 PDF
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";

const OUT = process.argv[2];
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

async function makeTextPdf() {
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
  console.log("text pdf ok");
}

async function makeScannedPdf(pngPath) {
  const doc = await PDFDocument.create();
  const png = readFileSync(pngPath);
  const img = await doc.embedPng(png);
  const page = doc.addPage([595, 842]);
  page.drawImage(img, { x: 40, y: 242, width: 515, height: 515 });
  writeFileSync(path.join(OUT, "notice_scanned.pdf"), await doc.save());
  console.log("scanned pdf ok");
}

await makeTextPdf();
if (process.argv[3]) await makeScannedPdf(process.argv[3]);
