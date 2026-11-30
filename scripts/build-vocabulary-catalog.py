#!/usr/bin/env python3
"""Compile a 100-topic vocabulary catalog from an ECDICT CSV export."""

import csv
import heapq
import json
import re
import sys
from pathlib import Path

from opencc import OpenCC

LEVELS = [
    ("foundation", "基礎", "A2", {"zk", "gk"}),
    ("intermediate", "中級", "B1", {"cet4"}),
    ("upper-intermediate", "中高級", "B2", {"cet6", "ielts", "toefl"}),
    ("advanced", "進階", "C1", {"gre", "ky"}),
]
KEYWORD_SETS = []

TOPICS = [
    ("toeic-business", "多益商務溝通", "business", "business company negotiate contract meeting report client market office"),
    ("office-management", "辦公室與管理", "business", "office manage manager staff organize schedule department administration"),
    ("finance-accounting", "財務與會計", "business", "finance account budget invoice expense revenue tax audit payment"),
    ("marketing-sales", "行銷與業務", "business", "marketing advertise advertising sale sales brand campaign promotion product"),
    ("human-resources", "人力資源與招聘", "business", "employee employer recruit recruitment candidate hire interview personnel salary"),
    ("supply-chain", "物流與供應鏈", "business", "supply supplier inventory stock warehouse shipment shipping freight delivery"),
    ("customer-service", "顧客服務", "business", "customer service client complaint support satisfaction assistance consumer"),
    ("banking-investment", "銀行與投資", "business", "bank banking invest investment stock share loan credit interest fund"),
    ("travel-tourism", "旅遊與觀光", "general", "travel tourism tourist trip journey vacation sightseeing destination guide"),
    ("airport-aviation", "機場與航空", "general", "airport airline airplane aircraft flight passenger luggage departure arrival"),
    ("transportation", "交通與運輸", "general", "transport transportation vehicle traffic railway train bus subway route"),
    ("hotel-hospitality", "飯店與接待", "business", "hotel hospitality reservation accommodation guest reception restaurant booking"),
    ("food-dining", "食物與餐飲", "general", "food meal restaurant dish menu cook cooking ingredient flavor delicious"),
    ("junior-core", "國中核心英文", "exam", "junior middle school basic elementary student learn simple vocabulary grammar classroom"),
    ("high-school-advanced", "高中進階英文", "exam", "high school secondary senior student college academic subject graduate literature science"),
    ("ielts-academic", "IELTS 學術字彙", "exam", "ielts academic essay research university education environment study writing lecture"),
    ("advanced-academic", "高難度學術英文", "exam", "advanced academic abstract sophisticated complex analysis research theoretical scientific articulate"),
    ("academic-writing", "學術閱讀與寫作", "exam", "academic article essay author literature argument paragraph writing citation"),
    ("science-research", "科學與研究", "exam", "science research researcher experiment laboratory evidence theory analysis"),
    ("medicine-health", "醫療與健康", "general", "health medical medicine hospital doctor patient disease treatment symptom"),
    ("fitness-sports", "運動與健身", "general", "sport sports exercise fitness athlete training competition match coach"),
    ("environment-climate", "環境與氣候", "exam", "environment environmental climate pollution conservation ecosystem emission global warming"),
    ("animals-plants", "動植物與生態", "general", "animal plant wildlife species habitat forest bird fish flower"),
    ("technology-computing", "科技與電腦", "exam", "technology computer software hardware digital device program processor"),
    ("internet-communication", "網路與通訊", "general", "internet network online website communication communicate message signal media"),
    ("government-politics", "政府與政治", "exam", "government political politics election policy parliament public authority citizen"),
    ("law-safety", "法律與安全", "exam", "law legal court judge crime criminal police safety security regulation"),
    ("society-economy", "社會與經濟", "exam", "society social economic economy community population poverty employment"),
    ("housing-cities", "居住與城市", "general", "city urban housing apartment building architecture neighborhood construction"),
    ("arts-culture", "藝術與文化", "general", "art artist culture cultural music painting sculpture literature performance"),
    ("media-entertainment", "媒體與娛樂", "general", "media movie film television radio broadcast entertainment actor audience"),
    ("feelings-personality", "情緒與個性", "general", "emotion feeling personality behavior attitude anxious happy angry confidence"),
    ("law-business", "商業法務與合約", "business", "contract agreement legal law clause term negotiation partner signature"),
    ("meetings-presentations", "會議與簡報", "business", "meeting conference presentation speaker audience discuss agenda proposal"),
    ("construction-engineering", "建築與工程", "exam", "engineering engineer construction structure building machine equipment design"),
    ("energy-electricity", "能源與電力", "exam", "energy electricity electric power fuel renewable solar battery electrical"),
    ("space-astronomy", "太空與天文", "exam", "space planet astronomy star lunar orbit satellite universe galaxy"),
    ("geography-geology", "地理與地質", "exam", "geography geological geology earth region mountain river soil mineral"),
    ("weather-disasters", "天氣與災害", "general", "weather storm rain temperature disaster earthquake flood drought emergency"),
    ("agriculture-gardening", "農業與園藝", "general", "agriculture farm farming crop harvest soil garden seed plant"),
    ("fashion-clothing", "時尚與服飾", "general", "fashion clothing clothes dress garment wear style fabric design"),
    ("shopping-consumer", "購物與消費", "general", "shopping purchase buy price sale consumer retail product store"),
    ("cooking-kitchen", "烹飪與廚房", "general", "cook cooking kitchen recipe bake boil fry ingredient prepare"),
    ("body-anatomy", "人體與生理", "general", "body human anatomy muscle bone organ blood brain skin"),
    ("mental-health", "心理與心理健康", "general", "mental psychology psychological stress anxiety depression mind emotion therapy"),
    ("sports-games", "球類與競賽", "general", "game sport match team player goal score tournament champion"),
    ("books-literature", "書籍與文學", "exam", "book literature novel poetry poem fiction writer author chapter"),
    ("music-performing-arts", "音樂與表演藝術", "general", "music musical song instrument concert performance dance singer"),
    ("visual-design", "視覺藝術與設計", "general", "design visual image photograph picture color artistic painting"),
    ("news-journalism", "新聞與媒體識讀", "exam", "news newspaper journalist journalism report press editor headline"),
    ("law-rights", "法律與公民權利", "exam", "law right rights justice court legal freedom citizen constitution"),
    ("public-services", "公共服務與社區", "general", "public service community volunteer organization local assistance"),
    ("crime-investigation", "犯罪與調查", "exam", "crime criminal investigation investigate police suspect evidence victim"),
    ("emergency-first-aid", "緊急應變與急救", "general", "emergency accident rescue aid first injury safety danger"),
    ("language-linguistics", "語言與語言學", "exam", "language linguistic grammar vocabulary word speech translation pronunciation"),
    ("communication-debate", "溝通與辯論", "general", "communication communicate conversation speak discuss debate argument opinion"),
    ("ethics-philosophy", "倫理與哲學", "exam", "ethics ethical philosophy moral principle value belief rational"),
    ("religion-beliefs", "宗教與信仰", "general", "religion religious belief spiritual church faith worship sacred"),
    ("history-heritage", "歷史與文化遺產", "exam", "history historical ancient century era tradition heritage civilization"),
    ("international-relations", "國際與外交", "exam", "international nation foreign diplomatic country global treaty conflict"),
    ("war-peace", "戰爭與和平", "exam", "war peace conflict military army soldier weapon violence"),
    ("economics-trade", "經濟與國際貿易", "exam", "economic economy trade export import market industry commerce"),
    ("entrepreneurship", "創業與創新", "business", "business entrepreneur entrepreneurship innovation startup company venture launch"),
    ("insurance-risk", "保險與風險管理", "business", "insurance risk policy claim coverage damage protect liability"),
    ("real-estate", "房地產與租屋", "business", "property real estate rent rental landlord tenant mortgage apartment"),
    ("automotive", "汽車與維修", "general", "car automobile vehicle engine tire repair mechanic driving"),
    ("maritime-ocean", "海洋與航運", "exam", "ocean sea marine maritime ship vessel port harbor coast"),
    ("animals-veterinary", "動物照護與獸醫", "general", "animal pet dog cat veterinary vet animal care feed"),
    ("plants-botany", "植物與植物學", "exam", "plant botanical botany flower tree leaf root seed growth"),
    ("ecology-conservation", "生態與保育", "exam", "ecology ecological conservation habitat biodiversity species wildlife preserve"),
    ("chemistry-materials", "化學與材料", "exam", "chemical chemistry material substance compound element reaction"),
    ("physics-mechanics", "物理與力學", "exam", "physics physical force motion energy mass gravity speed"),
    ("math-statistics", "數學與統計", "exam", "mathematics mathematical statistic statistics number calculate equation data"),
    ("biology-genetics", "生物與遺傳", "exam", "biology biological gene genetic cell organism species evolution"),
    ("medicine-pharmacy", "藥物與藥學", "exam", "medicine drug pharmacy pharmaceutical medication dose prescription pill"),
    ("public-health", "公共衛生與防疫", "exam", "public health disease prevention infection epidemic vaccine population"),
    ("nutrition-diet", "營養與飲食", "general", "nutrition diet nutrient vitamin protein calorie healthy food"),
    ("beauty-personal-care", "美容與個人照護", "general", "beauty personal care skin hair cosmetic hygiene appearance"),
    ("family-parenting", "親子與育兒", "general", "parent child baby infant childhood family raise care"),
    ("workplace-careers", "職場與職涯", "business", "work career job occupation profession employee employer skill"),
    ("interviews-resumes", "求職與面試", "business", "job interview resume applicant candidate hire application recruitment"),
    ("leadership-teamwork", "領導與團隊合作", "business", "leadership leader team teamwork cooperate manage motivate responsibility"),
    ("productivity-time", "效率與時間管理", "business", "time schedule deadline efficient productivity organize priority task"),
    ("quality-manufacturing", "品質與製造", "business", "quality manufacture production factory process product standard"),
    ("science-technology", "科學科技與創新", "exam", "scientific technology innovation invention discovery research development"),
    ("data-statistics", "資料與數據分析", "business", "data database analysis analyze statistic chart figure information"),
    ("software-development", "軟體與程式開發", "exam", "software program programming code application developer computer"),
    ("cybersecurity", "網路安全與隱私", "exam", "security cyber privacy protect data password network attack"),
    ("telecommunications", "電信與無線通訊", "exam", "communication telecommunications telephone wireless signal radio mobile"),
    ("photography", "攝影與影像", "general", "photography photograph camera image lens photograph exposure"),
    ("theater-film", "電影與劇場", "general", "film movie theater theatre drama actor director scene"),
    ("architecture-interior", "建築與室內設計", "general", "architecture architect building interior design structure room"),
    ("travel-culture", "跨文化與旅行", "general", "culture cultural travel foreign custom tradition visitor language"),
    ("social-issues", "社會議題與平權", "exam", "social society equality discrimination gender race rights issue"),
    ("education-policy", "教育制度與政策", "exam", "education school policy student teacher curriculum university"),
    ("research-methods", "研究方法與論文", "exam", "research method methodology experiment evidence data analysis"),
    ("academic-argument", "學術論證與批判思考", "exam", "argument claim evidence theory reason critical evaluate conclusion"),
    ("advanced-abstract", "高難度抽象字彙", "exam", "abstract concept principle theory significant relevant fundamental"),
    ("advanced-technology", "高難度科技字彙", "exam", "technology technical system process function complex mechanism"),
    ("advanced-society", "高難度社會科學字彙", "exam", "social society political economic institution structure"),
    ("advanced-nature", "高難度自然科學字彙", "exam", "scientific biological chemical physical environmental species"),
    ("advanced-business", "高難度商務字彙", "business", "business corporate financial commercial organization strategic"),
]
# The first 25 curated topics expand into four difficulty tiers each.
TOPICS = TOPICS[:25]
KEYWORD_SETS = [set(topic[3].split()) for topic in TOPICS]
TOPIC_TAGS = {
    "junior-core": {"zk"},
    "high-school-advanced": {"gk"},
    "ielts-academic": {"ielts"},
    "advanced-academic": {"gre", "ky", "toefl"},
}

POS_PREFIXES = [
    (re.compile(r"^(?:n|n\.|n\.)\s*", re.I), "名詞"),
    (re.compile(r"^(?:vt|vi|v)\.\s*", re.I), "動詞"),
    (re.compile(r"^(?:adj)\.\s*", re.I), "形容詞"),
    (re.compile(r"^(?:adv)\.\s*", re.I), "副詞"),
    (re.compile(r"^(?:prep)\.\s*", re.I), "介系詞"),
    (re.compile(r"^(?:conj)\.\s*", re.I), "連接詞"),
    (re.compile(r"^(?:pron)\.\s*", re.I), "代名詞"),
]


def parse_entry(row):
    word = row["word"].strip().strip("'").lower()
    if not re.fullmatch(r"[a-z][a-z'-]{1,23}", word):
        return None
    raw_translation = row["translation"].replace("\\n", "\n").strip()
    if not raw_translation:
        return None
    lines = [line.strip() for line in raw_translation.splitlines() if line.strip()]
    pos = "片語"
    for line in lines:
        for pattern, label in POS_PREFIXES:
            if pattern.match(line):
                pos = label
                break
        if pos != "片語":
            break
    meanings = []
    for line in lines:
        line = re.sub(r"\[[^\]]*\]", "", line)
        line = re.sub(r"^[A-Za-z.]+\s*", "", line)
        line = re.sub(r"\([^)]*\)", "", line)
        line = line.replace("；", ",").replace("，", ",")
        for meaning in line.split(","):
            meaning = meaning.strip(" ;；,。")
            if meaning and re.search(r"[\u3400-\u9fff]", meaning) and meaning not in meanings:
                meanings.append(meaning)
    if not meanings:
        return None
    tags = set(row["tag"].split())
    english = f"{word} {row['definition']}".lower()
    return {
        "front": word,
        "back": "；".join(meanings[:4]),
        "partOfSpeech": pos,
        "tags": tags,
        "frequency": int(row["frq"] or row["bnc"] or 0),
        "englishWords": set(re.findall(r"[a-z]+", english)),
        "chinese": raw_translation,
    }


def main():
    if len(sys.argv) != 3:
        raise SystemExit("usage: build-vocabulary-catalog.py ecdict.csv output.json")
    source, output = map(Path, sys.argv[1:])
    converter = OpenCC("s2twp")
    topics = []
    used = set()
    seen_words = set()
    candidate_heaps = [[] for _ in TOPICS]
    fallback_heap = []
    with source.open(encoding="utf-8-sig", newline="") as file:
        for row in csv.DictReader(file):
            entry = parse_entry(row)
            if not entry or entry["front"] in seen_words:
                continue
            seen_words.add(entry["front"])
            frequency = entry["frequency"] or 999999
            fallback_item = (-frequency, entry["front"], entry)
            if len(fallback_heap) < 10000:
                heapq.heappush(fallback_heap, fallback_item)
            elif fallback_item > fallback_heap[0]:
                heapq.heapreplace(fallback_heap, fallback_item)
            for index, topic in enumerate(TOPICS):
                hits = len(entry["englishWords"] & KEYWORD_SETS[index])
                topic_tag_hit = int(bool(entry["tags"] & TOPIC_TAGS.get(topic[0], set())))
                if not hits and not topic_tag_hit:
                    continue
                word_hit = int(entry["front"] in KEYWORD_SETS[index])
                item = (topic_tag_hit, word_hit, hits, -frequency, entry["front"], entry)
                heap = candidate_heaps[index]
                if len(heap) < 1500:
                    heapq.heappush(heap, item)
                elif item > heap[0]:
                    heapq.heapreplace(heap, item)
    frequency_order = [
        item[2] for item in sorted(fallback_heap, key=lambda item: (-item[0], item[1]))
    ]

    for topic_index, (topic_id, name, category, _) in enumerate(TOPICS):
        candidates = sorted(
            candidate_heaps[topic_index],
            key=lambda item: (-item[0], -item[1], -item[2], -item[3], item[4]),
        )
        candidate_entries = [item[5] for item in candidates]
        topic_words = set()
        for level_index, (level_id, level_name, difficulty, preferred_tags) in enumerate(LEVELS):
            cards = []
            preferred = [
                entry for entry in candidate_entries
                if entry_has_any_tag(entry, preferred_tags)
                and entry["front"] not in used
                and entry["front"] not in topic_words
            ]
            fallback = [
                entry for entry in candidate_entries
                if entry["front"] not in used and entry["front"] not in topic_words
            ]
            ordered = preferred + [entry for entry in fallback if entry not in preferred]
            if len(ordered) < 50:
                ordered += [
                    entry for entry in frequency_order
                    if entry["front"] not in used and entry["front"] not in topic_words
                    and entry not in ordered
                ]
            for entry in ordered[:50]:
                topic_words.add(entry["front"])
                used.add(entry["front"])
                meaning = converter.convert(entry["back"])
                if len(meaning) > 160:
                    meaning = meaning[:157] + "…"
                cards.append({
                    "front": entry["front"],
                    "back": meaning,
                    "partOfSpeech": entry["partOfSpeech"],
                    "difficulty": difficulty,
                    "category": category,
                })
                if len(cards) == 50:
                    break
            topics.append({
                "id": f"{topic_id}-{level_id}",
                "name": f"{name}｜{level_name}",
                "description": f"{name}主題精選 50 字；詞彙難度：{level_name}。",
                "difficulty": difficulty,
                "category": category,
                "cards": cards,
            })

    if len(topics) != 100 or any(len(topic["cards"]) != 50 for topic in topics):
        raise SystemExit("catalog generation failed: expected 100 topics with 50 cards each")
    all_words = [card["front"] for topic in topics for card in topic["cards"]]
    if len(set(all_words)) != len(all_words):
        raise SystemExit("catalog generation failed: duplicate words found")
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(topics, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Wrote {len(topics)} topics and {len(all_words)} unique words to {output}")


def entry_has_any_tag(entry, tags):
    return bool(entry["tags"] & tags)


if __name__ == "__main__":
    main()
