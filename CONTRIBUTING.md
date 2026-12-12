Issues and pull requests are welcome.

1. Fork the repository and create a branch: `git checkout -b feature/your-feature`
2. Make your changes and run `pnpm build` to confirm the project compiles.
3. Commit with a clear message and open a pull request describing the change.

When adding questions, follow the helper constructors in `public/data.js` (`mc`, `tf`, `sa`) and `public/data-extra.js` (`dd`), and keep each question's `topic` name consistent so statistics aggregate correctly.

### Data model: subjects and exams

* **Subjects** are declared once in `SUBJECTS` (`public/data.js`): `Math`, `Physics`, `Chemistry`, `Biology`, `English`. Declaration order is the display order everywhere (subject cards, question-bank chips, exam filter, statistics).
* **Questions** always carry their own `subject` and `topic` (`grade` is optional for future standardized-test questions), so the *per-topic analysis* works even for an exam that mixes several subjects.
* **Exams** carry an `examCategory`: `"subject"` (per-subject THPT exams, the only category shown today) or `"standardized"` (reserved for ĐGNL / TSA / HSA, hidden for now). Visibility is controlled by `EXAM_CATEGORIES[...].visible` in `public/data.js`. Standardized exams may set `subject: "Mixed"` and `standardizedType: "DGNL" | "TSA" | "HSA"`.
* A per-subject exam must contain only questions of its own subject.
* **Exam sections are dynamic.** Part numbers (PHẦN I, II, III, …) are generated from the question types present in the exam, in the order multiple choice → true/false → short answer → drag & drop. A type with no questions produces no section, and the remaining parts are numbered consecutively.

### Shared passages (Reading / Cloze)

* Store each passage once in `passageBank` (see `public/data-passages.js`): `{ passageId, kind: "reading" | "cloze", title?, instruction?, passageContent }`. Give every related question `passageId`; cloze questions also get `blank: k` for the `{{k}}` blank they fill, and `questionText` can use `{{n}}` (replaced by the question number shown in the exam: "Choose the best answer for blank {{n}}").
* Questions that share a passage are always kept adjacent inside their section. Live battles skip them (a passage cannot be shown there).
* `explain` (English data): `{ translation, grammar, vocab[] }` renders as three blocks in review and practice: **Đáp án đúng → Dịch nghĩa → Giải thích ngữ pháp / từ vựng**. `explanation` is generated as a flat string for the AI tutor and exports. Questions without `explain` keep the single "Giải thích" paragraph.
* Light inline markup is allowed in question text, options, passages and explanations: `<u>…</u>`, `<b>…</b>`, `<i>…</i>` (closing tag required), e.g. `b<u>oo</u>k` for pronunciation items.

### Writing math content

* Wrap formulas in `$...$` (inline) or `$$...$$` (own line); `\( ... \)` and `\[ ... \]` also work. `public/math.js` renders them everywhere, so no per-screen code is needed. If KaTeX cannot load (offline), the raw LaTeX stays readable.
* In JavaScript data files use `String.raw` to avoid doubling backslashes (see `public/data-math.js`: ``L`Tính $\int_0^1 x\,dx$` ``).
* A literal dollar sign in content is read as a formula delimiter; avoid `$` for currency in math questions.
* **Short answer numbers:** store `correctAnswer` as a plain number (`"-4"`, `"0.4"`). Students may type `-4`, `−4`, `0,4`, `0.4`, `.4`, `+7`; values are compared numerically. Non-numeric answers (words) are compared after trimming spaces, lower-casing and removing accents.
