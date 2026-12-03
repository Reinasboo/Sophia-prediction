import type { State, Battle } from "@/lib/domain";
import { groupForecast } from "@/lib/domain";
export function BattleScore({
  state,
  battle,
}: {
  state: State;
  battle: Battle;
}) {
  const ga = state.groups.find((g) => g.id === battle.groupA),
    gb = state.groups.find((g) => g.id === battle.groupB);
  const a = groupForecast(
      state,
      battle.arenaId,
      battle.membersA || ga?.members || [],
    ),
    b = groupForecast(
      state,
      battle.arenaId,
      battle.membersB || gb?.members || [],
    );
  return (
    <div className="battle-scoreboard">
      {[
        [ga?.name, a],
        [gb?.name, b],
      ].map(([name, record]) => {
        const r = record as typeof a;
        return (
          <div key={String(name)}>
            <h3>{String(name)}</h3>
            <div className="data-row">
              <span>Revealed group estimate</span>
              <strong>
                {r.consensus === null
                  ? "Sealed"
                  : `${Math.round(r.consensus * 100)}% YES`}
              </strong>
            </div>
            <div className="data-row">
              <span>Mean individual Brier</span>
              <strong>
                {r.brier === null ? "Awaiting outcome" : r.brier.toFixed(4)}
              </strong>
            </div>
            <div className="data-row">
              <span>Group consensus Brier</span>
              <strong>
                {r.consensusBrier === null
                  ? "Awaiting outcome"
                  : r.consensusBrier.toFixed(4)}
              </strong>
            </div>
            <small>{r.n} original forecasts · lower Brier is better</small>
          </div>
        );
      })}
      {a.brier !== null && b.brier !== null && (
        <p className="battle-winner">
          {a.brier === b.brier
            ? "A tie. Two equally strong forecasts."
            : `${a.brier < b.brier ? ga?.name : gb?.name} made the stronger original forecast.`}
        </p>
      )}
    </div>
  );
}
