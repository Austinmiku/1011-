"use strict";
const assert=require("node:assert/strict");
require("./exam-paper.js");
require("./custom-questions.js");
const {sectionsOf}=global.GUARDIAN_EXAM;
const {fromExamSections,fromPdfText,fromRows,standardRows,bankFrom,cleanBank}=global.GUARDIAN_CUSTOM;

const paper=[
  "一、閱讀素養題",
  "【學校的老照片】",
  "⼩ 安看著校門口的老照片，發現屋頂多了",
  "一個時鐘。",
  "(B)1. 照片在哪裡拍攝？","①教室②校門③公園④車站",
  "2. (○) 屋頂多了時鐘。",
  "3. 以前沒有什麼？","(A)時鐘 (B)照片 (C)校門 (D)公園","答案：A",
  "二、題組題",
  "家鄉的河流",
  "一條小河由北向南流。",
  "（1）河水流向哪裡？","①南②北③東④西",
  "（2）請看下圖回答。","①南②北③東④西",
  "三、選擇題","(3)1. 這題不使用文章。","①南②北③東④西",
  "答案表","二、題組題","1. A 2. B"
].join("\n");
const sections=sectionsOf(paper);
assert.deepEqual(sections.map(s=>s.type),["閱讀素養題","題組題","選擇題","答案"]);
const all=fromExamSections(sections,sections);
assert.deepEqual(all.questions.map(q=>q.answerIndex),[1,0,0,0,2]);
assert.equal(all.questions[0].group.title,"學校的老照片");
assert.equal(all.questions[0].group.passage,"小安看著校門口的老照片，發現屋頂多了一個時鐘。");
assert.equal(all.questions[1].options.length,2);
assert.equal(all.questions[3].group.title,"家鄉的河流");
assert.notEqual(all.questions[3].group.id,all.questions[1].group.id);
assert.equal(all.questions[4].group,undefined);
assert.ok(all.skipped.some(s=>s.reason.includes("圖片")));
assert.equal(fromExamSections(sections.slice(0,1),sections).questions.length,3);
assert.deepEqual(fromPdfText(paper).questions,all.questions);
const nested=["一、題組題","1.請仔細閱讀以下文章，並回答問題。","今天是晴天。","(③)(1)天氣如何？","①下雨②下雪③晴天④陰天","2.下圖是甲地地圖。","(○)(1)地圖是彩色的。"].join("\n");
const parsed=fromPdfText(nested);
assert.equal(parsed.questions.length,1);
assert.equal(parsed.questions[0].group.passage,"今天是晴天。");
assert.equal(parsed.questions[0].answerIndex,2);
const restarted="【題組一】\n這是第一篇短文。\n1. 第一題？\n①甲②乙③丙④丁\n【題組二】\n這是第二篇短文。\n1. 第二題？\n①春②夏③秋④冬";
assert.equal(fromPdfText(restarted,"1. A").questions.length,0);
assert.deepEqual(fromPdfText(restarted,"題組一\n1. B\n題組二\n1. D").questions.map(q=>q.answerIndex),[1,3]);
// Multiple passages share a heading. A numbered list inside the second article is not a question.
const multi=sectionsOf([
  "六 、 閱讀素養 題 ：每題 3 分",
  "看見海岸 —— 走進潮間帶", "小安在海邊看到螃蟹。",
  "1 . ( ② ) 小安在哪裡？","①高山","②海邊","③學校","④市場",
  "綠色生活 —— 我們的日常", "小欣寫下兩件事：",
  "1. 節水：用洗菜水澆花。","\f","-4-","2. 節電：離開教室時關燈。",
  "1.( ④ ) 小欣如何節電？","①種花②洗菜③開窗④關燈",
  "加分題：共 5 分","1. 請寫下你的想法。"
].join("\n"));
assert.deepEqual(multi.map(s=>s.type),["閱讀素養題","閱讀素養題","加分題"]);
const pair=fromExamSections(multi.slice(0,2),multi);
assert.equal(pair.skipped.length,0);
assert.deepEqual(pair.questions.map(q=>q.answerIndex),[1,3]);
assert.deepEqual(pair.questions.map(q=>q.options[3]),["市場","關燈"]);
assert.notEqual(pair.questions[0].group.id,pair.questions[1].group.id);
assert.match(pair.questions[1].group.passage,/節水[\s\S]*節電/);
assert.doesNotMatch(pair.questions[1].group.passage,/-4-|螃蟹/);
assert.equal(fromExamSections([multi[1]],multi).questions[0].answerIndex,3);
const data=fromRows([{name:"題庫",rows:[
 ["題目","選項A","選項B","選項C","選項D","答案","題型","題組編號","文章標題","共用文章"],
 ["第一題","甲","乙","丙","丁","C","閱讀素養題","甲組","市場","市場有魚。"],
 ["第二題","","","","","×","閱讀素養題","甲組","",""],
 ["普通題","甲","乙","丙","丁","A","選擇題","","",""]
]}]);
assert.equal(data.questions.length,3);
assert.deepEqual(data.questions[0].group,data.questions[1].group);
assert.equal(data.questions[2].group,undefined);
assert.equal(data.questions[1].answerIndex,1);
const exportRows=standardRows(all.questions);
const restored=fromRows([{name:"題庫",rows:exportRows}]);
assert.deepEqual(restored.questions.map(q=>[q.group?.passage,q.group?.type,q.answerIndex,q.options.length]),all.questions.map(q=>[q.group?.passage,q.group?.type,q.answerIndex,q.options.length]));
const bank=cleanBank(JSON.parse(JSON.stringify(bankFrom(restored.questions,3))));
assert.equal(bank.questions[2].group.title,"學校的老照片");
assert.equal(cleanBank({...bank,questions:bank.questions.map(q=>({...q,group:{}}))}),null);
console.log("Passages, type selection, local answer keys, omitted images, spreadsheet and saved bank passed");
