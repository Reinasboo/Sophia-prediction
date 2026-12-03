"use client";
import { useState } from "react";
import type { State, Profile } from "@/lib/domain";
import { leagueStandings } from "@/lib/domain";
import { Trophy, Plus, CalendarDays } from "lucide-react";
export function Leagues({
  state,
  user,
  act,
}: {
  state: State;
  user: Profile | null;
  act: (
    action: string,
    data: Record<string, unknown>,
    message?: string,
  ) => Promise<unknown>;
}) {
  const [creating, setCreating] = useState(false),
    [busy, setBusy] = useState(false);
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow accent">
            A STRONG RECORD TAKES MORE THAN ONE CALL
          </div>
          <h1>Make it a season.</h1>
          <p>
            Weekly circles, monthly leagues, and a reputation that grows with
            every resolved question.
          </p>
        </div>
        <button className="button" onClick={() => setCreating(!creating)}>
          <Plus size={15} />
          Start a season
        </button>
      </div>
      {creating && (
        <form
          className="panel inline-form"
          onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            setBusy(true);
            try {
              const result = await act(
                "league-create",
                {
                  name: f.get("name"),
                  groupId: f.get("groupId"),
                  arenaIds: f.getAll("arenas"),
                  starts: new Date().toISOString(),
                  ends: new Date(String(f.get("ends"))).toISOString(),
                  cadence: f.get("cadence"),
                },
                "Season created",
              );
              if (result) setCreating(false);
            } finally {
              setBusy(false);
            }
          }}
        >
          <h2>A recurring reason to think together.</h2>
          <div className="form-grid">
            <label className="field">
              Season name
              <input
                name="name"
                minLength={3}
                maxLength={80}
                placeholder="The December Conviction League"
                required
              />
            </label>
            <label className="field">
              Your collective
              <select name="groupId" required>
                <option value="">Select a collective</option>
                {state.groups
                  .filter((g) => g.members.includes(user?.id || ""))
                  .map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
              </select>
            </label>
            <label className="field">
              Season ends
              <input name="ends" type="datetime-local" required />
            </label>
            <label className="field">
              Competition format
              <select name="cadence">
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="one-off">One-off tournament</option>
              </select>
            </label>
          </div>
          <fieldset className="league-choices">
            <legend>The questions in this season</legend>
            {state.arenas.map((a) => (
              <label key={a.id}>
                <input name="arenas" type="checkbox" value={a.id} />
                <span>{a.title}</span>
              </label>
            ))}
          </fieldset>
          <button className="button" disabled={busy}>
            Start the competition
          </button>
          <p className="fine-print">
            Standings use original confidence forecasts. A participant must
            forecast every resolved season question to qualify for the final
            ranking.
          </p>
        </form>
      )}
      {!state.leagues.length && !creating && (
        <div className="empty">
          <Trophy size={38} />
          <h3>Your circle’s next tradition.</h3>
          <p>
            Create a group season, choose its questions, and compare forecasting
            quality across multiple rounds.
          </p>
          <button
            className="button secondary"
            onClick={() => setCreating(true)}
          >
            Create the first season
          </button>
        </div>
      )}
      {state.leagues.map((l) => {
        const group = state.groups.find((g) => g.id === l.groupId);
        return (
          <section className="panel" key={l.id}>
            <div className="section-heading">
              <div>
                <div className="eyebrow accent">
                  {l.cadence.toUpperCase()} COMPETITION · {group?.name}
                </div>
                <h2>{l.name}</h2>
              </div>
              <CalendarDays size={25} />
            </div>
            <p className="muted">
              {l.arenaIds.length} questions · {l.memberIds.length} members ·
              ends {new Date(l.ends).toLocaleDateString()}
            </p>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Forecaster</th>
                    <th>Mean Brier</th>
                    <th>Resolved coverage</th>
                    <th>Standing</th>
                  </tr>
                </thead>
                <tbody>
                  {leagueStandings(state, l).map((row) => (
                    <tr key={row.userId}>
                      <td>
                        {state.profiles.find((p) => p.id === row.userId)?.name}
                      </td>
                      <td>{row.score === null ? "—" : row.score.toFixed(4)}</td>
                      <td>
                        {row.n} / {row.available}
                      </td>
                      <td>
                        {row.eligible
                          ? "Qualified"
                          : row.available
                            ? "Provisional"
                            : "Awaiting results"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="fine-print">
              Lower Brier is better. Cadence records the reusable format; new
              seasons are started explicitly with their own selected questions.
            </p>
          </section>
        );
      })}
    </>
  );
}
