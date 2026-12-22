# تحدي المعرفة — Knowledge Challenge

An Arabic trivia game for two teams playing together around one screen. One person, the **host**, runs the game on a single device (phone, tablet, laptop or a TV-connected computer): they read each question aloud, reveal the answer and confirm which team got it right. The teams pick questions, use special powers and race for the highest score.

The game runs in the browser and can be installed like an app. It needs no account. Once a match is prepared, it keeps working without an internet connection.

## Contents

- [The game at a glance](#the-game-at-a-glance)
- [Starting a match](#starting-a-match)
- [The board and turns](#the-board-and-turns)
- [Playing a question](#playing-a-question)
- [Special powers](#special-powers)
- [Freeze bonus](#freeze-bonus)
- [Fixing a mistake](#fixing-a-mistake)
- [Ending a match](#ending-a-match)
- [The tiebreaker shootout](#the-tiebreaker-shootout)
- [Questions and categories](#questions-and-categories)
- [Saving, backups and other devices](#saving-backups-and-other-devices)
- [Offline play and updates](#offline-play-and-updates)
- [Managing the question bank](#managing-the-question-bank)
- [Running the project](#running-the-project)

## The game at a glance

| | |
| --- | --- |
| Players | Two teams, one host |
| Categories per match | 2, 4, 6, 8 or 10, chosen before the match |
| Questions per category | 6: one 200, one 400 and one 600 point question for each team |
| Answer time | 60 seconds for the answering team, then 15 seconds for the other team (can be turned off) |
| Special powers | 5 to choose from; each team drafts 3 before the match and can use each of them once |
| Freeze bonus | Answer 3 (or 4, 5 or 6) of the other team's questions correctly to freeze one of theirs; can be turned off |
| Tie at the end | A penalty-style shootout of 1–5 questions per team |

## Starting a match

Setup has three pages, filled in order. A step bar at the top shows where you are: ① Settings → ② Categories → ③ Powers. Tap an earlier step to go back; going back keeps everything already picked.

1. On the Home screen, press **New Game** (لعبة جديدة). If a saved match exists, the game asks first, because starting over deletes it. New to the game? **How to play** (كيف تلعب؟) on Home opens a short in-game guide to the rules.
2. **Page ①, settings (الإعدادات):** each team has its own card with its name and colour (the two teams always get different colours). Below them, choose how many categories to play (**2, 4, 6, 8 or 10**; 6 by default), whether to use the answer timer, the tiebreaker length (1–5 attempts per team) and the [freeze bonus](#freeze-bonus) (**3, 4, 5, 6** or **إيقاف**, off; 3 by default, and 6 is not available with 2 categories). Press **Next: choose categories** (التالي: اختيار التصنيفات).
3. **Page ②, categories (التصنيفات):** open a main category to see its subcategories, or search by name (results appear from three letters). Each subcategory shows how many unused questions it has left. Each team picks **half** of the categories: the team that starts the match picks all of its categories first, then the other team picks all of its own. A banner in the current team's colour stays at the top of the screen and shows whose turn it is and how many that team has picked. Each chosen category is marked with the colour of the team that picked it; removing one gives the turn back to that team. **Random** (اختيار عشوائي) fills the categories (press again to reshuffle) and **Clear** (إلغاء الاختيار) empties them; neither touches the powers. Once every category is chosen, press **Next: choose powers** (التالي: اختيار القوى).
4. **Page ③, powers (القوى الخاصة):** each team picks **3 of the 5** (see [Special powers](#special-powers)). The team that does *not* start the match picks all 3 of its powers first, then the other team picks its 3. Both teams may pick the same power. Tap a power in a team's tray to give it back; the turn then returns to that team. **Random** (اختيار عشوائي) and **Clear** (إلغاء الاختيار) work on the powers only.
5. Press **Create Game** (إنشاء اللعبة). It is enabled once both teams have their 3 powers. The game loads the questions and opens the board.

If you go back and choose more categories on page ①, finish the categories again on page ② before the powers page opens. Choosing fewer trims each team's own picks.

Starting a new game replaces any saved match. The game asks first, unless the match has already finished with a result. Either way, export a backup first if you want to keep the match (see [Saving, backups and other devices](#saving-backups-and-other-devices)).

## The board and turns

Every chosen category gives each team three questions: **200, 400 and 600 points**. Higher values are harder. In each row, both teams' questions have the same difficulty, so neither side gets an easier deal.

The teams take turns. On its turn, a team picks one of **its own** remaining questions. The match ends when every question on the board has been played.

## Playing a question

1. The team picks a question; the host presses **Show question** (عرض السؤال) and reads it out.
2. With the timer on, the choosing team has **60 seconds** to answer. If they don't get it, the other team gets **15 seconds** to try. Tap the timer (the ring or its number) to pause it at any time, and tap it again to resume.
3. The host presses **Show answer** (إظهار الإجابة). This can be done at any moment, for example as soon as a team answers. When time runs out the answer appears automatically, but nothing is scored yet.
4. The host chooses who answered correctly: one of the teams, or **Neither** (لا أحد), then presses **Confirm result** (تأكيد النتيجة).

Without powers, the team that answered correctly earns the question's points; a wrong answer costs nothing. Scores can go below zero when a power backfires.

## Special powers

There are **5 powers**. Before the match each team drafts **3** of them (see [Starting a match](#starting-a-match)), and a team can only use the powers it drafted. Each team can use each of its powers **once per match**, and only one power can be active on a question. A power can be cancelled until the question is shown; showing the question uses it up.

Matches saved before the draft existed keep the original three powers (Risk, Gift and Steal) for both teams.

| Power | When | What happens |
| --- | --- | --- |
| **Risk** (مخاطرة النقاط) | On your turn, before picking a question | Answer it correctly and you earn **double** the points. Get it wrong and you **lose** the question's value; if the other team answers it, they still earn the normal points. |
| **Gift** (الهدية المسمومة) | On your turn, on one of your **600** questions | The other team receives **200 points straight away**, whatever happens. If you then answer correctly, you earn **1,200**. If the other team answers it, they also earn the normal 600. |
| **Steal** (خطف السؤال) | On the **other** team's turn, after they pick a question and before it is shown | You answer **first**. Get it right and you earn the question's points. If you fail and the original team answers correctly, they earn the points **plus 200** (400, 600 or 800). If neither team gets it, nobody scores. |
| **Lock out** (إغلاق السؤال) | On your turn, before picking a question | Only your team can score this question: the other team gets **no 15-second chance** and cannot Steal it. Answer correctly and you earn the normal points; otherwise nobody scores. |
| **Two answers** (إجابتان) | On your turn, before picking a question | Your team may give **two answers**; the host counts it as correct if either one is right. Scoring is normal, and the other team still gets its usual 15-second chance. |

## Freeze bonus

The freeze bonus (مكافأة التجميد) rewards a team for answering the **other team's** questions. It is not a power: every team can earn it, and it takes no draft slot.

- Two kinds of answer count: a correct answer in the **15-second chance** on the other team's question, and a **successful Steal**. Answers on your own questions don't count.
- When a team reaches the number chosen in setup (3 by default), **one of the other team's remaining questions is frozen at random**. Which question is frozen is kept secret: nothing marks it on the board or while the question is asked. When its answer is shown (إظهار الإجابة), the screen turns icy and announces that the question was frozen, and by which team.
- On a frozen question, **its owner can't gain points**: a correct answer earns nothing (with Risk, Gift or Steal too). Losses still apply, so a failed Risk still costs points. The other team scores normally if it answers. Powers can still be used on it.
- Each team can earn the freeze **once per match**. If the other team has no questions left when the bonus is earned, it is lost.
- Under each team's score, a row of ❄️ slots fills with each correct answer the **other** team gives to this team's questions; when every slot is filled, one of this team's questions is frozen. The slots disappear once the frozen question has been played, or if the other team reached the number when this team had no questions left.
- [Fixing a mistake](#fixing-a-mistake) recalculates the bonus. If the corrected result no longer reaches the number, the freeze is removed; a correction that changes nothing keeps the same frozen question.
- Choose **إيقاف** in setup to play without it. Matches saved before the bonus existed play without it.

## Fixing a mistake

If the host confirms the wrong result, press **Undo last result** (تراجع عن آخر نتيجة) on the board, choose the right outcome and confirm. Scores are recalculated as if the right result had been chosen the first time. You can only fix the most recent question, and only until the next question is shown. While a power is selected on the board, cancel it first: the undo button is disabled until then. In the tiebreaker, **Undo last tiebreaker result** (تراجع عن آخر نتيجة فاصلة) fixes the last shootout attempt.

## Ending a match

- When every question has been played, the final result appears. If the scores are level, the [tiebreaker shootout](#the-tiebreaker-shootout) starts.
- **Home** (الرئيسية) leaves the match without losing it; continue it later from the Home screen, where the saved match shows the team names and how many questions have been played.
- **End game** (إنهاء اللعبة) stops the match early. A warning appears first; confirming deletes the match and returns Home without a result.

## The tiebreaker shootout

When the board is finished and both teams have the same score, a shootout decides the winner, like penalties in football:

- Each team gets the number of attempts chosen at setup (1–5), each with its own question. Shootout questions are harder than normal 600-point questions.
- The game randomly decides which team goes first, then the teams alternate.
- **Only the team whose turn it is may answer.** A correct answer is a goal; a wrong answer is a miss.
- With the timer on, each attempt has **60 seconds**, with no second chance for the other team.
- Powers can't be used, and the match points don't change.
- As soon as one team can no longer catch up, the winner is announced. If the teams are still level after all attempts, the match is a **draw**.
- The last shootout result can be corrected the same way as a normal question.
- **End as draw** (إنهاء بالتعادل) stops the shootout and shows a draw. The match stays saved: **Continue tiebreaker** (متابعة الجولة الفاصلة) on the result screen picks it up again, including a question that was open.

## Questions and categories

The question bank has **28 main categories** and **207 subcategories**: football and other sports, films and series, anime and cartoons, video games, history, geography, science, space, music, food, puzzles, technology, mythology, guess-from-emoji, charades-style categories and more. There are about **18,600 normal questions** (90 per subcategory) and **600 tiebreaker questions**.

- Questions are written in Arabic. Titles of films, series, songs and games stay in English inside «» quotes.
- Difficulty rises with the points: 200-point questions are ones most players know, 400-point questions about a third to a half would know, and 600-point questions only a few.
- **No repeats:** a question is marked as used when it is shown on screen, and new matches skip used questions. When a subcategory runs out at a point value, only that group starts over.
- The **Used questions** button (سجل الأسئلة المستخدمة) on Home lets you reset the history, or export it to a file and import it on another device.

## Saving, backups and other devices

- The match saves automatically after every step. If the page is refreshed or the device restarts, continue from **Continue saved game** (متابعة اللعبة المحفوظة) on Home. The timer stays paused until you resume.
- Saves are kept in **this browser on this device** only. Another browser, another device or a different web address has its own separate saves.
- **Export backup** (تصدير نسخة احتياطية) downloads a file with the current match and the used-question history. **Import backup** (استيراد نسخة احتياطية) on another device continues the same match there.
- To remove a saved match, start a **New game** (لعبة جديدة): it asks before replacing the saved match, and keeps your setup choices.
- Clearing the browser's site data deletes saves, so export a backup if the match matters.

**More than one tab:** only one tab can control the match at a time. Any other tab shows a read-only screen with an option to take control; the first tab saves and pauses before handing over.

## Offline play and updates

- After the game has been opened once, it starts without an internet connection, and a prepared match can be played offline. Loading new categories needs a connection.
- When a new version of the game is published, a message appears on the **Home screen only**, never during a question:
  - **Update now** (تحديث الآن) saves your match and reloads into the new version.
  - **Later** (لاحقًا) hides the message for that version on this device. The new version then loads by itself the next time the game is completely closed (all tabs, or the installed app swiped away) and opened again. A later release shows the message again.

## Managing the question bank

The project owner can replace the question files from inside the game at the address `#/admin` (for example `https://your-site/#/admin`). It needs a GitHub access token with permission to edit the repository. The token is kept only while the page is open. The panel checks the files before publishing and shows a warning before anything is replaced. Matches already in progress keep their questions; new questions appear in new matches after the site updates.

## Running the project

You need [Node.js](https://nodejs.org/) 24 or newer.

```powershell
npm ci
npm run dev
```

Open the address printed in the terminal. To try the real installable version, run `npm run build` and then `npm run preview`. The site is deployed by publishing the `dist/` folder created by `npm run build`.
