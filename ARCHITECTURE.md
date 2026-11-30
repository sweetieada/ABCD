# LexiAI — Architecture

LexiAI is a Traditional Chinese vocabulary-learning application built with the
Next.js App Router, React, strict TypeScript, Firebase Authentication, and
Cloud Firestore. The topic catalog is a fixed dataset and does not use AI.

## Product surfaces

| Route | Responsibility |
|---|---|
| `/dashboard` | Review totals, daily goal, streak, seven-day activity, recommendations, recent decks, and quick flashcard cycling |
| `/cards` | Deck/card library, search and filters, favorites, and CRUD |
| `/study` | Card flip, speech, keyboard navigation, FSRS ratings, and session summary |
| `/generate` | Search and preview 100 fixed vocabulary topics, then import selected cards into a personal deck |
| `/quiz` | Multiple-choice, spelling, sentence-completion, and listening quizzes; saved answers and retry of missed words |
| `/analytics` | Review and quiz trends, familiarity, deck progress, and missed words |
| `/profile` | Unique cards reviewed today, this week, this month, and this year |
| `/settings` | Display name, daily goals, new-word goal, speech rate, and theme |

## Application structure

```text
app/                  Routes and API Route Handlers
components/           Shared app shell and navigation
lib/firebase/         Browser Firebase initialization and authentication
lib/firestore/        Validated Firestore operations and seed data
lib/reviews/          Pure review-period/statistics helpers
lib/srs/              Pure FSRS integration
types/                Domain models
tests/                Vitest unit and Firestore Rules tests
e2e/                  Emulator-backed Playwright journeys
```

UI copy is Traditional Chinese (`zh-TW`). Interactive route components own
presentation and form state; Firestore access and scheduling logic live in
`lib/`.

## Firestore data and access

All private data is rooted at the authenticated UID:

```text
users/{uid}
  displayName, createdAt, updatedAt
  vocabularyCatalog/{topicId}
    topic metadata and 50 fixed vocabulary cards
  decks/{deckId}
    name, description, category, deleting, createdAt, updatedAt
    cards/{cardId}
      front, back, vocabulary fields, fsrs, dueAt, createdAt, updatedAt
      reviews/{reviewId}
        grade, rating, reviewedAt, scheduledAt
  settings/preferences
  quizSessions/{sessionId}
    answers/{answerId}
```

`firestore.rules` defaults to deny and checks UID ownership, allowed fields,
field ranges, and server timestamps. The topic catalog is copied into each
user's private namespace; no public/shared catalog or cross-account reads are
enabled. Reviews and quiz answers are immutable.
Deck/card deletion uses a deletion marker and bounded batches so child records
are removed safely. No public deck sharing is enabled.

Profile photos are stored at `users/{uid}/profile/avatar` in Cloud Storage.
`storage.rules` limits access to the authenticated owner and accepts non-empty
JPEG, PNG, or WebP images up to 5 MB. Firebase Storage must be enabled for the
target project.

The TOEIC intermediate starter deck is created on first authenticated
dashboard visit. It has a stable document ID and version; existing seed data
is not overwritten.

## Spaced repetition and metrics

`lib/srs/fsrs.ts` wraps `ts-fsrs`; it does not implement a custom memory
formula. Ratings map to FSRS `Again`, `Hard`, and `Good`. Card scheduling
state is stored in each card's `fsrs` field, while every accepted review is
appended to the card's immutable `reviews` subcollection. A Firestore
transaction uses a caller-generated review ID to make repeated submissions
idempotent.

Dashboard and analytics definitions:

- Due cards have `dueAt <= now`.
- Mastered cards have FSRS stability (or legacy interval) of at least 21 days.
- Profile counts distinct cards with a review event in each local-calendar
  period.
- Quiz accuracy is correct answers divided by all recorded answers.
- Learning streaks use consecutive local calendar days with at least one
  review event.

## Environment and deployment

Copy `.env.example` to `.env.local` for local work. Firebase Web App values
are public client configuration; never put service-account credentials in
client configuration. Enable the required sign-in providers and add
local/deployed domains in Firebase Authentication.

Set Firebase Web App variables in Vercel. Deploy only after confirming the
target Firebase project:

```bash
firebase deploy --only firestore:rules,firestore:indexes --project <project-id>
```

Firebase Emulator tests use the demo project and do not access the production
database. Emulator commands require Java; Playwright also requires Chromium.

## Known gaps

- Account deletion is not implemented. Securely deleting Firebase Auth users
  and all owned Firestore data requires a configured server-side Firebase
  Admin identity; no such credential is included.
- Firestore reads for some dashboards load review subcollections per card;
  larger libraries may need denormalized activity summaries.
