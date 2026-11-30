"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Headphones, RotateCcw, Send, XCircle } from "lucide-react";
import { useAuth } from "@/lib/firebase/auth-context";
import { getFirebaseAuthErrorMessage } from "@/lib/firebase/auth";
import { listCards } from "@/lib/firestore/cards";
import { listDecks } from "@/lib/firestore/decks";
import { saveQuizSession, type QuizAnswerInput, type QuizMode } from "@/lib/firestore/quizzes";
import type { Deck, Flashcard } from "@/types/models";

const quizModes: { value: QuizMode; label: string; details: string }[] = [
  { value: "multiple-choice", label: "四選一", details: "看英文，選出正確中文" },
  { value: "spelling", label: "拼字測驗", details: "看中文，拼出英文單字" },
  { value: "sentence", label: "句子填空", details: "根據例句填入單字" },
  { value: "listening", label: "聽力測驗", details: "聽發音後拼出單字" },
];

function shuffle<T>(values: T[]) {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

export default function QuizPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [decks, setDecks] = useState<Deck[]>([]);
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [deckId, setDeckId] = useState("");
  const [mode, setMode] = useState<QuizMode>("multiple-choice");
  const [questionCount, setQuestionCount] = useState(10);
  const [questions, setQuestions] = useState<Flashcard[]>([]);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [answered, setAnswered] = useState(false);
  const [correct, setCorrect] = useState(false);
  const [answers, setAnswers] = useState<QuizAnswerInput[]>([]);
  const [startedAt, setStartedAt] = useState<Date | null>(null);
  const [questionStartedAt, setQuestionStartedAt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);
  const [reviewOnlyMissed, setReviewOnlyMissed] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, router, user]);

  useEffect(() => {
    let active = true;
    async function initialize() {
      if (!user) return;
      try {
        const foundDecks = (await listDecks(user.uid)).filter((deck) => !deck.deleting);
        const batches = await Promise.all(foundDecks.map((deck) => listCards(user.uid, deck.id)));
        if (active) {
          setDecks(foundDecks);
          setCards(batches.flat().filter((card) => !card.deleting));
        }
      } catch (error) {
        if (active) setMessage(getFirebaseAuthErrorMessage(error));
      }
    }
    void initialize();
    return () => { active = false; };
  }, [user]);

  const availableCards = useMemo(() => cards.filter((card) => !deckId || card.deckId === deckId), [cards, deckId]);
  const card = questions[index];
  const choices = useMemo(() => {
    if (!card || mode !== "multiple-choice") return [];
    const correctAnswer = card.meaningZh ?? card.back;
    return shuffle([
      correctAnswer,
      ...shuffle(availableCards.filter((item) => item.id !== card.id)
        .map((item) => item.meaningZh ?? item.back)).slice(0, Math.min(3, availableCards.length - 1)),
    ]);
  }, [availableCards, card, mode]);
  const score = answers.filter((item) => item.correct).length;
  const missedCards = answers.filter((item) => !item.correct)
    .map((item) => cards.find((candidate) => candidate.id === item.cardId))
    .filter((item): item is Flashcard => Boolean(item));

  function startQuiz(source = availableCards) {
    if (source.length === 0) {
      setMessage("這個字卡集還沒有可測驗的單字。");
      return;
    }
    setQuestions(shuffle(source).slice(0, Math.min(questionCount, source.length)));
    setIndex(0);
    setAnswer("");
    setAnswered(false);
    setCorrect(false);
    setAnswers([]);
    setStartedAt(new Date());
    setQuestionStartedAt(performance.now());
    setFinished(false);
    setReviewOnlyMissed(source !== availableCards);
    setMessage(null);
  }

  async function submitAnswer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || !card || answered) return;
    const expected = mode === "multiple-choice"
      ? card.meaningZh ?? card.back
      : card.front;
    const normalizedAnswer = answer.trim().toLocaleLowerCase("en-US");
    const isCorrect = mode === "multiple-choice"
      ? answer === expected
      : normalizedAnswer === expected.trim().toLocaleLowerCase("en-US");
    setCorrect(isCorrect);
    setAnswered(true);
    setAnswers((items) => [
      ...items,
      {
        cardId: card.id,
        correct: isCorrect,
        answer: answer.trim(),
        responseTimeMs: Math.max(0, Math.round(performance.now() - questionStartedAt)),
      },
    ]);
  }

  async function nextQuestion() {
    if (!user || !card || !startedAt) return;
    if (index + 1 < questions.length) {
      setIndex((current) => current + 1);
      setAnswer("");
      setAnswered(false);
      setCorrect(false);
      setQuestionStartedAt(performance.now());
      return;
    }
    setBusy(true);
    try {
      await saveQuizSession(user.uid, {
        mode,
        ...(deckId ? { deckId } : {}),
        total: questions.length,
        correct: answers.filter((item) => item.correct).length,
        startedAt,
        answers,
      });
      setFinished(true);
    } catch (error) {
      setMessage(getFirebaseAuthErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  function speakAnswer() {
    if (!card || !("speechSynthesis" in window)) {
      setMessage("此瀏覽器不支援語音播放。");
      return;
    }
    const utterance = new SpeechSynthesisUtterance(card.front);
    utterance.lang = "en-US";
    utterance.rate = Number(localStorage.getItem("lexiai:speechRate") ?? "1");
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  }

  if (loading || !user) return <main className="workspace-page">正在準備測驗…</main>;

  return (
    <main className="workspace-page">
      <header className="page-heading"><div><p className="eyebrow">PRACTICE & PLAY</p><h1>智慧測驗</h1><p className="muted-copy">換個方式練習，看看哪些單字已經記熟。</p></div></header>
      {message && <p className="notice" role="alert">{message}</p>}
      {!questions.length || finished ? (
        <section className="dashboard-card quiz-setup">
          {finished ? (
            <div className="quiz-results">
              <span className="success-orbit"><CheckCircle2 size={30} /></span>
              <p className="eyebrow">{reviewOnlyMissed ? "REVIEW MISSED WORDS" : "QUIZ COMPLETE"}</p>
              <h2>{score} / {questions.length} 題答對</h2>
              <p>正確率 {Math.round(score / questions.length * 100)}% · 已將測驗結果儲存到學習紀錄。</p>
              {missedCards.length > 0 && <button className="button" onClick={() => startQuiz(missedCards)} type="button"><RotateCcw size={17} /> 只複習錯題（{missedCards.length}）</button>}
              <button className="button button-secondary" onClick={() => { setFinished(false); setQuestions([]); }} type="button">設定新測驗</button>
            </div>
          ) : (
            <>
              <div><p className="eyebrow">CHOOSE YOUR CHALLENGE</p><h2>開始一場小測驗</h2></div>
              <label className="field">選擇字卡集<select onChange={(event) => setDeckId(event.target.value)} value={deckId}><option value="">所有字卡集</option>{decks.map((deck) => <option key={deck.id} value={deck.id}>{deck.name}</option>)}</select></label>
              <div className="quiz-mode-grid">
                {quizModes.map((item) => <button aria-pressed={mode === item.value} className={`quiz-mode-card${mode === item.value ? " active" : ""}`} key={item.value} onClick={() => setMode(item.value)} type="button"><strong>{item.label}</strong><span>{item.details}</span></button>)}
              </div>
              <label className="field">題數<select onChange={(event) => setQuestionCount(Number(event.target.value))} value={questionCount}><option value={5}>5 題</option><option value={10}>10 題</option><option value={20}>20 題</option><option value={30}>30 題</option></select></label>
              <button className="button" disabled={!availableCards.length} onClick={() => startQuiz()} type="button">開始測驗 · {Math.min(questionCount, availableCards.length)} 題</button>
              {!availableCards.length && <p className="muted-copy">先從字卡庫加入單字，就能開始測驗。</p>}
            </>
          )}
        </section>
      ) : card ? (
        <section className="quiz-question-card">
          <div className="quiz-progress"><span>第 {index + 1} 題，共 {questions.length} 題</span><strong>目前答對 {score} 題</strong></div>
          <div className="progress-track"><span style={{ width: `${(index + 1) / questions.length * 100}%` }} /></div>
          <p className="eyebrow">{quizModes.find((item) => item.value === mode)?.label}</p>
          <h2>
            {mode === "multiple-choice" || mode === "listening"
              ? mode === "listening" ? "聽發音，輸入你聽到的單字" : card.front
              : mode === "spelling" ? (card.meaningZh ?? card.back) : card.exampleEn ? card.exampleEn.replace(new RegExp(card.front.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"), "________") : `${card.meaningZh ?? card.back}（請輸入英文單字）`}
          </h2>
          {mode === "listening" && <button className="button button-secondary" onClick={speakAnswer} type="button"><Headphones size={17} /> 播放發音</button>}
          <form className="quiz-answer-form" onSubmit={(event) => void submitAnswer(event)}>
            {mode === "multiple-choice" ? (
              <div className="quiz-choice-grid">
                {choices.map((choice, choiceIndex) => <button aria-pressed={answer === choice} className={`quiz-choice${answer === choice ? " selected" : ""}`} disabled={answered} key={`${choice}-${choiceIndex}`} onClick={() => setAnswer(choice)} type="button"><span>{String.fromCharCode(65 + choiceIndex)}</span>{choice}</button>)}
              </div>
            ) : <label className="field">你的答案<input autoComplete="off" autoFocus={!answered} disabled={answered} onChange={(event) => setAnswer(event.target.value)} placeholder="輸入英文單字" value={answer} /></label>}
            {answered && <div className={`answer-feedback${correct ? " correct" : " incorrect"}`} role="status">{correct ? <CheckCircle2 size={19} /> : <XCircle size={19} />}<div><strong>{correct ? "答對了！" : `正確答案：${card.front}`}</strong><span>{card.meaningZh ?? card.back}{card.exampleEn ? ` · ${card.exampleEn}` : ""}</span></div></div>}
            {!answered ? <button className="button" disabled={!answer.trim()} type="submit"><Send size={17} /> 確認答案</button> : <button className="button" disabled={busy} onClick={() => void nextQuestion()} type="button">{busy ? "儲存中…" : index + 1 === questions.length ? "查看測驗結果" : "下一題"}</button>}
          </form>
        </section>
      ) : null}
    </main>
  );
}
