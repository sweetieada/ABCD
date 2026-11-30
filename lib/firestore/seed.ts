import {
  collection,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { getFirestoreDb } from "@/lib/firebase/client";

const starterDeckId = "toeic-business-intermediate";
const seedVersion = 1;

const toeicCards = [
  { word: "Negotiate", partOfSpeech: "verb", phonetic: "/nɪˈɡoʊʃieɪt/", meaningZh: "協商；談判", exampleEn: "We need to negotiate the terms of the new contract.", exampleZh: "我們需要協商新合約的條款。", synonyms: ["bargain", "discuss"] },
  { word: "Revenue", partOfSpeech: "noun", phonetic: "/ˈrevənuː/", meaningZh: "營收；收入", exampleEn: "The company reported a 12% increase in annual revenue.", exampleZh: "公司報告年度營收增加了 12%。", synonyms: ["income", "earnings"] },
  { word: "Deadline", partOfSpeech: "noun", phonetic: "/ˈdedlaɪn/", meaningZh: "截止期限", exampleEn: "Please submit the final report before the deadline.", exampleZh: "請在截止期限前提交最終報告。", synonyms: ["due date", "cutoff"] },
  { word: "Implement", partOfSpeech: "verb", phonetic: "/ˈɪmplɪment/", meaningZh: "實施；執行", exampleEn: "The team will implement the new policy next month.", exampleZh: "團隊將於下個月實施新政策。", synonyms: ["execute", "apply"] },
  { word: "Proposal", partOfSpeech: "noun", phonetic: "/prəˈpoʊzəl/", meaningZh: "提案；建議書", exampleEn: "The director reviewed our proposal this morning.", exampleZh: "主管今天早上審閱了我們的提案。", synonyms: ["suggestion", "plan"] },
  { word: "Invoice", partOfSpeech: "noun", phonetic: "/ˈɪnvɔɪs/", meaningZh: "發票；請款單", exampleEn: "The supplier sent an invoice for the equipment.", exampleZh: "供應商寄來設備的請款單。", synonyms: ["bill", "statement"] },
  { word: "Budget", partOfSpeech: "noun", phonetic: "/ˈbʌdʒɪt/", meaningZh: "預算", exampleEn: "The marketing department must stay within its budget.", exampleZh: "行銷部門必須控制在預算內。", synonyms: ["funds", "allowance"] },
  { word: "Strategy", partOfSpeech: "noun", phonetic: "/ˈstrætədʒi/", meaningZh: "策略", exampleEn: "Our strategy focuses on improving customer service.", exampleZh: "我們的策略著重於改善客戶服務。", synonyms: ["plan", "approach"] },
  { word: "Recruit", partOfSpeech: "verb", phonetic: "/rɪˈkruːt/", meaningZh: "招募；聘用", exampleEn: "The firm plans to recruit three new analysts.", exampleZh: "公司計畫招募三位新的分析師。", synonyms: ["hire", "employ"] },
  { word: "Candidate", partOfSpeech: "noun", phonetic: "/ˈkændɪdeɪt/", meaningZh: "應徵者；候選人", exampleEn: "Each candidate will meet with the hiring manager.", exampleZh: "每位應徵者都會與招募主管面談。", synonyms: ["applicant", "contender"] },
  { word: "Inventory", partOfSpeech: "noun", phonetic: "/ˈɪnvəntɔːri/", meaningZh: "庫存；存貨", exampleEn: "We check our inventory at the end of each month.", exampleZh: "我們會在每個月底盤點庫存。", synonyms: ["stock", "supplies"] },
  { word: "Supplier", partOfSpeech: "noun", phonetic: "/səˈplaɪər/", meaningZh: "供應商", exampleEn: "We selected a local supplier for office furniture.", exampleZh: "我們選定一家本地辦公家具供應商。", synonyms: ["vendor", "provider"] },
  { word: "Contract", partOfSpeech: "noun", phonetic: "/ˈkɑːntrækt/", meaningZh: "合約；契約", exampleEn: "Both parties signed the contract on Friday.", exampleZh: "雙方在星期五簽署了合約。", synonyms: ["agreement", "deal"] },
  { word: "Expense", partOfSpeech: "noun", phonetic: "/ɪkˈspens/", meaningZh: "費用；支出", exampleEn: "Please record each travel expense in the system.", exampleZh: "請在系統中記錄每筆差旅支出。", synonyms: ["cost", "expenditure"] },
  { word: "Promotion", partOfSpeech: "noun", phonetic: "/prəˈmoʊʃən/", meaningZh: "升遷；促銷活動", exampleEn: "She received a promotion after leading the project.", exampleZh: "她帶領專案後獲得升遷。", synonyms: ["advancement", "campaign"] },
  { word: "Efficient", partOfSpeech: "adjective", phonetic: "/ɪˈfɪʃənt/", meaningZh: "有效率的", exampleEn: "The new process is more efficient than the old one.", exampleZh: "新流程比舊流程更有效率。", synonyms: ["productive", "effective"] },
  { word: "Purchase", partOfSpeech: "verb", phonetic: "/ˈpɜːrtʃəs/", meaningZh: "購買；採購", exampleEn: "The department will purchase new computers.", exampleZh: "部門將採購新電腦。", synonyms: ["buy", "acquire"] },
  { word: "Confirm", partOfSpeech: "verb", phonetic: "/kənˈfɜːrm/", meaningZh: "確認", exampleEn: "Please confirm your attendance by Wednesday.", exampleZh: "請在星期三前確認是否出席。", synonyms: ["verify", "validate"] },
  { word: "Department", partOfSpeech: "noun", phonetic: "/dɪˈpɑːrtmənt/", meaningZh: "部門", exampleEn: "The finance department prepares the quarterly report.", exampleZh: "財務部門負責準備季度報告。", synonyms: ["division", "unit"] },
  { word: "Allocate", partOfSpeech: "verb", phonetic: "/ˈæləkeɪt/", meaningZh: "分配；配置", exampleEn: "The manager will allocate tasks to each team member.", exampleZh: "經理會將任務分配給每位團隊成員。", synonyms: ["assign", "distribute"] },
] as const;

export async function ensureToeicStarterDeck(uid: string) {
  const database = getFirestoreDb();
  const deckRef = doc(database, "users", uid, "decks", starterDeckId);
  const existingDeck = await getDoc(deckRef);
  if (!existingDeck.exists()) {
    await setDoc(deckRef, {
      name: "TOEIC 商業英文 — 中級",
      description: "20 個常見商業英文單字，附詞性、例句與中文翻譯。",
      category: "business",
      seedVersion,
      deleting: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } else if (existingDeck.data().seedVersion === seedVersion) {
    return;
  }

  const cardsRef = collection(deckRef, "cards");
  const existingCards = await getDocs(cardsRef);
  const savedWords = new Set(
    existingCards.docs.map((card) => card.data().front.toLocaleLowerCase("en-US")),
  );
  const missingCards = toeicCards.filter(
    ({ word }) => !savedWords.has(word.toLocaleLowerCase("en-US")),
  );
  if (missingCards.length > 0) {
    const batch = writeBatch(database);
    for (const card of missingCards) {
      const cardRef = doc(cardsRef, card.word.toLowerCase());
      const now = Timestamp.now();
      batch.set(cardRef, {
        deckId: starterDeckId,
        front: card.word,
        back: card.meaningZh,
        meaningZh: card.meaningZh,
        partOfSpeech: card.partOfSpeech,
        exampleEn: card.exampleEn,
        exampleZh: card.exampleZh,
        synonyms: [...card.synonyms],
        difficulty: "B1",
        category: "business",
        favorite: false,
        fsrs: {
          due: now,
          stability: 0,
          difficulty: 0,
          elapsedDays: 0,
          scheduledDays: 0,
          learningSteps: 0,
          repetitions: 0,
          lapses: 0,
          state: 0,
        },
        easeFactor: 2.5,
        intervalDays: 0,
        repetitions: 0,
        dueAt: serverTimestamp(),
        deleting: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  }

  if (existingDeck.exists() && existingDeck.data().seedVersion !== seedVersion) {
    await updateDoc(deckRef, { seedVersion, updatedAt: serverTimestamp() });
  }
}
