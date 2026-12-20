# Freeze bonus (مكافأة التجميد)

## Why

Teams should be rewarded for answering correctly on the **other team's** questions. This keeps both teams sharp on every turn, not only their own. The reward is an earned bonus, not a drafted power, so it takes no power slot.

## Decisions made by the user (2026-12-20)

1. Two kinds of answer count toward the bonus: a correct answer in the **15-second rebound** on the other team's question, and a **successful Steal**.
2. Each team can earn the bonus **once per match**.
3. When earned, **one of the other team's remaining questions is frozen, chosen fully at random**.
4. Powers are **not blocked** on a frozen question. A team that uses a power on its frozen question and gets 0 is part of the fun.
5. **The threshold is chosen by the host before the match**, on the settings page (page ① of the three-page setup, see `docs/superpowers/plans/2026-12-20-setup-pages.md`). The options are **3, 4, 5 or إيقاف (off)**, with 3 as the default. Off disables the bonus for that match.

## How it works

- Each team has a counter: the number of correct answers it has given on questions owned by the other team. This is any confirmed regular result whose outcome is the non-owner of the tile. Under Lock out that can't happen.
- When a team's counter reaches the match's threshold (`Session.freezeThreshold`), the result that brought it there freezes one random unplayed question of the other team. A frozen tile shows ❄️ on the board.
- **Scoring rule on a frozen question:** its **owner can't gain points**: any positive score change for the owner becomes 0. Losses still apply (a failed Risk still costs points). The other team scores normally, including the 200 Gift prepayment and rebound/Steal points.
- If the other team has no unplayed questions left when the bonus is earned, the bonus is lost.
- Once a team has earned its bonus, later correct answers don't earn another one.
- **Correcting a result** recalculates the bonus. If the corrected result no longer reaches the threshold, the freeze is removed. If it still reaches it, the same frozen question is kept: a no-change correction must never move the ❄️. If a correction newly reaches the threshold, a random question is frozen then.
- Tiebreakers are unaffected.

## UI

- **Settings page:** `مكافأة التجميد`, shown as number buttons `3 · 4 · 5 · إيقاف` in the same style as the tiebreaker limit, with a one-line description. The choice is saved with the setup preferences.
- **Scoreboard:** under each team, a small line `❄️ 1 من {threshold}`, hidden entirely when the bonus is off. Once earned, it reads `❄️ تم التجميد`, and if the bonus was lost, `❄️ لا أسئلة متبقية`.
- **Board:** a frozen tile shows `❄️` next to its value (text is kept for screen readers: `مجمّد`).
- **Board, right after it lands:** a notice: `❄️ {team} جمّد سؤال {category} · {points} لفريق {other}`.
- **Pre-question, question and scoring screens** for a frozen question show a notice: `❄️ سؤال مجمّد: لا يحصل {owner} على نقاط إن أجاب صحيحًا`.

## Constraints

- Saves stay `version: 1`. New optional fields: `Session.freezeThreshold?: 3 | 4 | 5` (missing means off, so matches saved before the bonus never start freezing mid-game), `Tile.frozen?: true` and `ScoreRecord.frozeQuestionId?: string`. The counter is derived from `history`, never stored, so it can't drift from the record. Old saves have no frozen tiles and count from whatever history they hold.
- The random choice goes through an injectable `random` function, so it can be tested.
- Validation:
  - At most one frozen tile per team.
  - A `frozeQuestionId` must name a frozen tile owned by the other team of the record's outcome.
- No new packages. The theme, RTL layout and Western digits stay as they are.

## Approaches considered

1. **Derive the counter from `history`, and store only the frozen mark and the record's `frozeQuestionId` (chosen).** There is one source of truth, and corrections recompute it naturally.
2. Store a counter per team. This duplicates history and could drift after corrections.
3. Block powers on frozen tiles. The user rejected this.

## My calls (correct me if wrong)

- The default threshold is **3** (`DEFAULT_FREEZE_THRESHOLD`), and the options are `FREEZE_THRESHOLD_OPTIONS = [3, 4, 5]` in the config.
- The other team keeps normal points on a frozen question, and its correct answers there count toward its own bonus.
- A frozen question that is selected but cancelled stays frozen. The freeze lasts until the question is played.

## Not in scope

- A "Freeze" drafted power. The bonus replaces that idea.
- Any change to the tiebreaker.

## Changed after build (user decisions, 2026-12-20)

The UI section above was revised once the bonus was playable:

- **The frozen question is secret.** The board shows no ❄️ on it, there is no "which question was frozen" notice, and the pre-question and question screens give no warning.
- **It is revealed after إظهار الإجابة.** The answer (scoring) screen frosts over and shows a banner: `سؤال مجمّد!` and `جمّده {team} — لا يحصل {owner} على أي نقاط من هذا السؤال.`
- **The scoreboard line** stays (`❄️ n من t`, then `تم التجميد` or `لا أسئلة متبقية`). It disappears once the frozen question has been played, whatever its result.
