// Concept map for personal practice mode (concept and difficulty labels per question).
// Difficulty: 1 recall, 2 understand/compare, 3 apply/infer.
(function () {
  const map = {
  "version": 1,
  "concepts": [
    {
      "id": "5A-U1-C1",
      "unitKey": "5A-U1",
      "name": "臺灣位置與鄰國",
      "direction": "geo",
      "tip": "拿出地圖，找到北回歸線、綠島和鄰近國家，練習說出它們的方位。"
    },
    {
      "id": "5A-U1-C2",
      "unitKey": "5A-U1",
      "name": "海岸與地形分區",
      "direction": "geo",
      "tip": "比較東部、西部、南部的海岸與地形，試著用一句話說出各區特色。"
    },
    {
      "id": "5A-U1-C3",
      "unitKey": "5A-U1",
      "name": "板塊與地形形成",
      "direction": "geo",
      "tip": "複習板塊在哪裡相遇，再想想板塊推擠會造成哪些地形與地震。"
    },
    {
      "id": "5A-U1-C4",
      "unitKey": "5A-U1",
      "name": "史前遺址與生活",
      "direction": "history",
      "tip": "把八仙洞、十三行、漢本等遺址的位置和文物記下來，比較先民生活的不同。"
    },
    {
      "id": "5A-U2-C1",
      "unitKey": "5A-U2",
      "name": "社會規範與法律",
      "direction": "society",
      "tip": "想一想生活中的例子，分辨哪些是法律、倫理或風俗，它們的約束力有什麼不同。"
    },
    {
      "id": "5A-U2-C2",
      "unitKey": "5A-U2",
      "name": "宗教信仰與風俗",
      "direction": "society",
      "tip": "整理漢人、原住民和穆斯林常見的信仰與節慶，比較它們的差異。"
    },
    {
      "id": "5A-U2-C3",
      "unitKey": "5A-U2",
      "name": "漢人宗族與移民",
      "direction": "society",
      "tip": "畫一張家族或宗族關係圖，說明宗族組織有哪些功能。"
    },
    {
      "id": "5A-U2-C4",
      "unitKey": "5A-U2",
      "name": "平埔與原住民族",
      "direction": "society",
      "tip": "查地圖找出平埔族群與山地原住民族的分布地區，並記下各族的重要傳統。"
    },
    {
      "id": "5A-U3-C1",
      "unitKey": "5A-U3",
      "name": "海洋漁業資源",
      "direction": "geo",
      "tip": "了解臺灣周圍海流與漁業的關係，想想為什麼要適當捕撈。"
    },
    {
      "id": "5A-U3-C2",
      "unitKey": "5A-U3",
      "name": "礦業發展與轉型",
      "direction": "geo",
      "tip": "把臺灣各地的礦產和地名連在一起，看看產業停採後地方如何轉型。"
    },
    {
      "id": "5A-U3-C3",
      "unitKey": "5A-U3",
      "name": "林業糖業與畜牧",
      "direction": "geo",
      "tip": "用表格整理糖業、林業、畜牧業的優點與問題，再和同學比較。"
    },
    {
      "id": "5A-U3-C4",
      "unitKey": "5A-U3",
      "name": "資源保育與永續",
      "direction": "geo",
      "tip": "想想生活中哪些做法能保護土地與海洋，例如減少浪費、支持有機農業。"
    },
    {
      "id": "5A-U4-C1",
      "unitKey": "5A-U4",
      "name": "荷蘭人統治臺灣",
      "direction": "history",
      "tip": "畫一條荷蘭時期的時間線，記下統治方式和漢人、原住民的反應。"
    },
    {
      "id": "5A-U4-C2",
      "unitKey": "5A-U4",
      "name": "大航海與西班牙",
      "direction": "history",
      "tip": "在地圖上找出西班牙、荷蘭航行的路線，並記住淡水與三貂角的位置。"
    },
    {
      "id": "5A-U4-C3",
      "unitKey": "5A-U4",
      "name": "鄭氏政權與屯墾",
      "direction": "history",
      "tip": "依序整理鄭芝龍、鄭成功、鄭經的作為，比較他們在臺灣做了什麼。"
    },
    {
      "id": "5A-U4-C4",
      "unitKey": "5A-U4",
      "name": "貿易與傳教",
      "direction": "history",
      "tip": "想想不同國家來臺灣是為了什麼，例如買賣物品或傳播信仰。"
    },
    {
      "id": "5B-U1-C1",
      "unitKey": "5B-U1",
      "name": "渡海移民與原鄉",
      "direction": "history",
      "tip": "查一查移民主要來自哪裡，再想想渡海時會遇到哪些危險。"
    },
    {
      "id": "5B-U1-C2",
      "unitKey": "5B-U1",
      "name": "水利與開墾",
      "direction": "history",
      "tip": "畫出一條水圳從水源到農田的路線，說明為什麼開墾需要水。"
    },
    {
      "id": "5B-U1-C3",
      "unitKey": "5B-U1",
      "name": "港市與產業貿易",
      "direction": "history",
      "tip": "把一府、二鹿、三艋舺等城市和它們的特色產業配對，記下來。"
    },
    {
      "id": "5B-U1-C4",
      "unitKey": "5B-U1",
      "name": "族群界線與民變",
      "direction": "history",
      "tip": "整理番界、民變與族群衝突的起因，想想政府和居民各有什麼想法。"
    },
    {
      "id": "5B-U2-C1",
      "unitKey": "5B-U2",
      "name": "牡丹社與建省",
      "direction": "history",
      "tip": "列出牡丹社事件、清法戰爭和建省的先後順序，說明它們如何讓清廷重視臺灣。"
    },
    {
      "id": "5B-U2-C2",
      "unitKey": "5B-U2",
      "name": "開港與通商",
      "direction": "history",
      "tip": "想一想茶葉、樟腦這些商品怎麼運出去，再看看哪個港口最有名。"
    },
    {
      "id": "5B-U2-C3",
      "unitKey": "5B-U2",
      "name": "防務與城市建設",
      "direction": "history",
      "tip": "找出淡水、林爽文事件等與防禦有關的地方，說明城牆和砲臺為什麼要建。"
    },
    {
      "id": "5B-U2-C4",
      "unitKey": "5B-U2",
      "name": "西方人與在地文化",
      "direction": "history",
      "tip": "認識洋行、領事館和傳教士的工作，比較他們對臺灣帶來的改變。"
    },
    {
      "id": "5B-U3-C1",
      "unitKey": "5B-U3",
      "name": "水力與火力發電",
      "direction": "geo",
      "tip": "比較水力與火力發電的燃料、優點和缺點，試著畫成一張表。"
    },
    {
      "id": "5B-U3-C2",
      "unitKey": "5B-U3",
      "name": "再生能源與地熱",
      "direction": "geo",
      "tip": "想想陽光、地熱、水流等能源為什麼可以再生，各有什麼限制。"
    },
    {
      "id": "5B-U3-C3",
      "unitKey": "5B-U3",
      "name": "沼氣與核能爭議",
      "direction": "geo",
      "tip": "想一想核能和沼氣發電各有哪些風險，並說明為什麼要和居民溝通。"
    },
    {
      "id": "5B-U3-C4",
      "unitKey": "5B-U3",
      "name": "電力歷史與建設",
      "direction": "geo",
      "tip": "依時間排出臺灣電燈、火力廠和日月潭水力電廠出現的先後順序。"
    },
    {
      "id": "5B-U4-C1",
      "unitKey": "5B-U4",
      "name": "理性消費與需求",
      "direction": "society",
      "tip": "買東西前先問自己是不是真的需要，想想錢和環境的影響。"
    },
    {
      "id": "5B-U4-C2",
      "unitKey": "5B-U4",
      "name": "詐騙與消費權益",
      "direction": "society",
      "tip": "遇到可疑中獎或轉帳訊息，先停下來，用 165 或 1950 查證。"
    },
    {
      "id": "5B-U4-C3",
      "unitKey": "5B-U4",
      "name": "投資與風險",
      "direction": "society",
      "tip": "投資前先想清楚可能虧損多少，並分辨有形與無形的投資。"
    },
    {
      "id": "5B-U4-C4",
      "unitKey": "5B-U4",
      "name": "循環經濟與永續",
      "direction": "society",
      "tip": "想想家裡的物品如何共享、回收或再利用，減少丟棄。"
    }
  ],
  "tasks": {
    "5A-U1": [{ "concept": "5A-U1-C1", "difficulty": 1 }, { "concept": "5A-U1-C4", "difficulty": 2 }],
    "5A-U2": [{ "concept": "5A-U2-C4", "difficulty": 2 }, { "concept": "5A-U2-C1", "difficulty": 2 }],
    "5A-U3": [{ "concept": "5A-U3-C4", "difficulty": 2 }, { "concept": "5A-U3-C1", "difficulty": 3 }],
    "5A-U4": [{ "concept": "5A-U4-C1", "difficulty": 1 }, { "concept": "5A-U4-C2", "difficulty": 3 }],
    "5B-U1": [{ "concept": "5B-U1-C1", "difficulty": 2 }, { "concept": "5B-U1-C4", "difficulty": 2 }],
    "5B-U2": [{ "concept": "5B-U2-C2", "difficulty": 2 }, { "concept": "5B-U2-C3", "difficulty": 3 }],
    "5B-U3": [{ "concept": "5B-U3-C1", "difficulty": 2 }, { "concept": "5B-U3-C3", "difficulty": 3 }],
    "5B-U4": [{ "concept": "5B-U4-C1", "difficulty": 1 }, { "concept": "5B-U4-C4", "difficulty": 2 }]
  },
  "questions": {
    "5A-U1-Q01": {
      "concept": "5A-U1-C3",
      "difficulty": 1
    },
    "5A-U1-Q02": {
      "concept": "5A-U1-C3",
      "difficulty": 2
    },
    "5A-U1-Q03": {
      "concept": "5A-U1-C4",
      "difficulty": 2
    },
    "5A-U1-Q04": {
      "concept": "5A-U1-C2",
      "difficulty": 1
    },
    "5A-U1-Q05": {
      "concept": "5A-U1-C4",
      "difficulty": 2
    },
    "5A-U1-Q06": {
      "concept": "5A-U1-C1",
      "difficulty": 1
    },
    "5A-U1-Q07": {
      "concept": "5A-U1-C2",
      "difficulty": 1
    },
    "5A-U1-Q08": {
      "concept": "5A-U1-C4",
      "difficulty": 3
    },
    "5A-U1-Q09": {
      "concept": "5A-U1-C1",
      "difficulty": 2
    },
    "5A-U1-Q10": {
      "concept": "5A-U1-C1",
      "difficulty": 1
    },
    "5A-U1-Q11": {
      "concept": "5A-U1-C2",
      "difficulty": 2
    },
    "5A-U1-Q12": {
      "concept": "5A-U1-C2",
      "difficulty": 3
    },
    "5A-U1-Q13": {
      "concept": "5A-U1-C3",
      "difficulty": 3
    },
    "5A-U1-Q14": {
      "concept": "5A-U1-C4",
      "difficulty": 1
    },
    "5A-U1-Q15": {
      "concept": "5A-U1-C4",
      "difficulty": 2
    },
    "5A-U2-Q01": {
      "concept": "5A-U2-C1",
      "difficulty": 2
    },
    "5A-U2-Q02": {
      "concept": "5A-U2-C2",
      "difficulty": 1
    },
    "5A-U2-Q03": {
      "concept": "5A-U2-C3",
      "difficulty": 1
    },
    "5A-U2-Q04": {
      "concept": "5A-U2-C2",
      "difficulty": 2
    },
    "5A-U2-Q05": {
      "concept": "5A-U2-C4",
      "difficulty": 2
    },
    "5A-U2-Q06": {
      "concept": "5A-U2-C3",
      "difficulty": 2
    },
    "5A-U2-Q07": {
      "concept": "5A-U2-C1",
      "difficulty": 3
    },
    "5A-U2-Q08": {
      "concept": "5A-U2-C4",
      "difficulty": 1
    },
    "5A-U2-Q09": {
      "concept": "5A-U2-C3",
      "difficulty": 2
    },
    "5A-U2-Q10": {
      "concept": "5A-U2-C1",
      "difficulty": 2
    },
    "5A-U2-Q11": {
      "concept": "5A-U2-C4",
      "difficulty": 1
    },
    "5A-U2-Q12": {
      "concept": "5A-U2-C4",
      "difficulty": 2
    },
    "5A-U2-Q13": {
      "concept": "5A-U2-C1",
      "difficulty": 1
    },
    "5A-U2-Q14": {
      "concept": "5A-U2-C2",
      "difficulty": 1
    },
    "5A-U2-Q15": {
      "concept": "5A-U2-C2",
      "difficulty": 3
    },
    "5A-U3-Q01": {
      "concept": "5A-U3-C4",
      "difficulty": 2
    },
    "5A-U3-Q02": {
      "concept": "5A-U3-C1",
      "difficulty": 1
    },
    "5A-U3-Q03": {
      "concept": "5A-U3-C2",
      "difficulty": 1
    },
    "5A-U3-Q04": {
      "concept": "5A-U3-C3",
      "difficulty": 2
    },
    "5A-U3-Q05": {
      "concept": "5A-U3-C2",
      "difficulty": 1
    },
    "5A-U3-Q06": {
      "concept": "5A-U3-C1",
      "difficulty": 2
    },
    "5A-U3-Q07": {
      "concept": "5A-U3-C2",
      "difficulty": 2
    },
    "5A-U3-Q08": {
      "concept": "5A-U3-C1",
      "difficulty": 2
    },
    "5A-U3-Q09": {
      "concept": "5A-U3-C4",
      "difficulty": 3
    },
    "5A-U3-Q10": {
      "concept": "5A-U3-C3",
      "difficulty": 1
    },
    "5A-U3-Q11": {
      "concept": "5A-U3-C2",
      "difficulty": 2
    },
    "5A-U3-Q12": {
      "concept": "5A-U3-C4",
      "difficulty": 2
    },
    "5A-U3-Q13": {
      "concept": "5A-U3-C4",
      "difficulty": 3
    },
    "5A-U3-Q14": {
      "concept": "5A-U3-C3",
      "difficulty": 2
    },
    "5A-U3-Q15": {
      "concept": "5A-U3-C1",
      "difficulty": 1
    },
    "5A-U4-Q01": {
      "concept": "5A-U4-C3",
      "difficulty": 1
    },
    "5A-U4-Q02": {
      "concept": "5A-U4-C1",
      "difficulty": 1
    },
    "5A-U4-Q03": {
      "concept": "5A-U4-C2",
      "difficulty": 1
    },
    "5A-U4-Q04": {
      "concept": "5A-U4-C4",
      "difficulty": 2
    },
    "5A-U4-Q05": {
      "concept": "5A-U4-C1",
      "difficulty": 2
    },
    "5A-U4-Q06": {
      "concept": "5A-U4-C1",
      "difficulty": 1
    },
    "5A-U4-Q07": {
      "concept": "5A-U4-C3",
      "difficulty": 2
    },
    "5A-U4-Q08": {
      "concept": "5A-U4-C2",
      "difficulty": 2
    },
    "5A-U4-Q09": {
      "concept": "5A-U4-C1",
      "difficulty": 2
    },
    "5A-U4-Q10": {
      "concept": "5A-U4-C4",
      "difficulty": 1
    },
    "5A-U4-Q11": {
      "concept": "5A-U4-C3",
      "difficulty": 2
    },
    "5A-U4-Q12": {
      "concept": "5A-U4-C4",
      "difficulty": 2
    },
    "5A-U4-Q13": {
      "concept": "5A-U4-C3",
      "difficulty": 2
    },
    "5A-U4-Q14": {
      "concept": "5A-U4-C3",
      "difficulty": 3
    },
    "5A-U4-Q15": {
      "concept": "5A-U4-C2",
      "difficulty": 1
    },
    "5B-U1-Q01": {
      "concept": "5B-U1-C1",
      "difficulty": 1
    },
    "5B-U1-Q02": {
      "concept": "5B-U1-C1",
      "difficulty": 1
    },
    "5B-U1-Q03": {
      "concept": "5B-U1-C2",
      "difficulty": 1
    },
    "5B-U1-Q04": {
      "concept": "5B-U1-C4",
      "difficulty": 2
    },
    "5B-U1-Q05": {
      "concept": "5B-U1-C4",
      "difficulty": 2
    },
    "5B-U1-Q06": {
      "concept": "5B-U1-C3",
      "difficulty": 2
    },
    "5B-U1-Q07": {
      "concept": "5B-U1-C1",
      "difficulty": 3
    },
    "5B-U1-Q08": {
      "concept": "5B-U1-C3",
      "difficulty": 1
    },
    "5B-U1-Q09": {
      "concept": "5B-U1-C1",
      "difficulty": 3
    },
    "5B-U1-Q10": {
      "concept": "5B-U1-C2",
      "difficulty": 2
    },
    "5B-U1-Q11": {
      "concept": "5B-U1-C2",
      "difficulty": 3
    },
    "5B-U1-Q12": {
      "concept": "5B-U1-C3",
      "difficulty": 2
    },
    "5B-U1-Q13": {
      "concept": "5B-U1-C3",
      "difficulty": 2
    },
    "5B-U1-Q14": {
      "concept": "5B-U1-C4",
      "difficulty": 1
    },
    "5B-U1-Q15": {
      "concept": "5B-U1-C2",
      "difficulty": 2
    },
    "5B-U2-Q01": {
      "concept": "5B-U2-C1",
      "difficulty": 1
    },
    "5B-U2-Q02": {
      "concept": "5B-U2-C1",
      "difficulty": 1
    },
    "5B-U2-Q03": {
      "concept": "5B-U2-C1",
      "difficulty": 2
    },
    "5B-U2-Q04": {
      "concept": "5B-U2-C4",
      "difficulty": 2
    },
    "5B-U2-Q05": {
      "concept": "5B-U2-C3",
      "difficulty": 2
    },
    "5B-U2-Q06": {
      "concept": "5B-U2-C2",
      "difficulty": 2
    },
    "5B-U2-Q07": {
      "concept": "5B-U2-C1",
      "difficulty": 2
    },
    "5B-U2-Q08": {
      "concept": "5B-U2-C2",
      "difficulty": 3
    },
    "5B-U2-Q09": {
      "concept": "5B-U2-C2",
      "difficulty": 1
    },
    "5B-U2-Q10": {
      "concept": "5B-U2-C1",
      "difficulty": 1
    },
    "5B-U2-Q11": {
      "concept": "5B-U2-C4",
      "difficulty": 1
    },
    "5B-U2-Q12": {
      "concept": "5B-U2-C4",
      "difficulty": 2
    },
    "5B-U2-Q13": {
      "concept": "5B-U2-C2",
      "difficulty": 2
    },
    "5B-U2-Q14": {
      "concept": "5B-U2-C3",
      "difficulty": 1
    },
    "5B-U2-Q15": {
      "concept": "5B-U2-C3",
      "difficulty": 1
    },
    "5B-U3-Q01": {
      "concept": "5B-U3-C1",
      "difficulty": 2
    },
    "5B-U3-Q02": {
      "concept": "5B-U3-C1",
      "difficulty": 1
    },
    "5B-U3-Q03": {
      "concept": "5B-U3-C3",
      "difficulty": 2
    },
    "5B-U3-Q04": {
      "concept": "5B-U3-C1",
      "difficulty": 1
    },
    "5B-U3-Q05": {
      "concept": "5B-U3-C1",
      "difficulty": 3
    },
    "5B-U3-Q06": {
      "concept": "5B-U3-C3",
      "difficulty": 2
    },
    "5B-U3-Q07": {
      "concept": "5B-U3-C4",
      "difficulty": 1
    },
    "5B-U3-Q08": {
      "concept": "5B-U3-C2",
      "difficulty": 2
    },
    "5B-U3-Q09": {
      "concept": "5B-U3-C3",
      "difficulty": 1
    },
    "5B-U3-Q10": {
      "concept": "5B-U3-C2",
      "difficulty": 1
    },
    "5B-U3-Q11": {
      "concept": "5B-U3-C2",
      "difficulty": 3
    },
    "5B-U3-Q12": {
      "concept": "5B-U3-C2",
      "difficulty": 2
    },
    "5B-U3-Q13": {
      "concept": "5B-U3-C4",
      "difficulty": 2
    },
    "5B-U3-Q14": {
      "concept": "5B-U3-C4",
      "difficulty": 3
    },
    "5B-U3-Q15": {
      "concept": "5B-U3-C4",
      "difficulty": 2
    },
    "5B-U4-Q01": {
      "concept": "5B-U4-C4",
      "difficulty": 2
    },
    "5B-U4-Q02": {
      "concept": "5B-U4-C2",
      "difficulty": 1
    },
    "5B-U4-Q03": {
      "concept": "5B-U4-C2",
      "difficulty": 1
    },
    "5B-U4-Q04": {
      "concept": "5B-U4-C3",
      "difficulty": 1
    },
    "5B-U4-Q05": {
      "concept": "5B-U4-C2",
      "difficulty": 2
    },
    "5B-U4-Q06": {
      "concept": "5B-U4-C1",
      "difficulty": 2
    },
    "5B-U4-Q07": {
      "concept": "5B-U4-C3",
      "difficulty": 2
    },
    "5B-U4-Q08": {
      "concept": "5B-U4-C1",
      "difficulty": 2
    },
    "5B-U4-Q09": {
      "concept": "5B-U4-C3",
      "difficulty": 3
    },
    "5B-U4-Q10": {
      "concept": "5B-U4-C4",
      "difficulty": 2
    },
    "5B-U4-Q11": {
      "concept": "5B-U4-C1",
      "difficulty": 1
    },
    "5B-U4-Q12": {
      "concept": "5B-U4-C4",
      "difficulty": 3
    },
    "5B-U4-Q13": {
      "concept": "5B-U4-C2",
      "difficulty": 3
    },
    "5B-U4-Q14": {
      "concept": "5B-U4-C1",
      "difficulty": 2
    },
    "5B-U4-Q15": {
      "concept": "5B-U4-C4",
      "difficulty": 1
    }
  }
};
  if (typeof window !== "undefined") window.GUARDIAN_CONCEPT_MAP = map;
  if (typeof module !== "undefined" && module.exports) module.exports = map;
})();
