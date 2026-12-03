import type { State, Group } from "./domain";

export function exampleGroup(state: State, group: Group) {
  return !!state.profiles.find(
    (p) => p.id === (group.ownerId || group.members[0]),
  )?.sample;
}

/** Keep learning fixtures out of the operating product and its reputation data. */
export function workspaceView(state: State, examples = false): State {
  if (examples) return state;
  const arenas = state.arenas.filter((a) => !a.sample);
  const ids = new Set(arenas.map((a) => a.id));
  const profiles = state.profiles.filter((p) => !p.sample);
  const people = new Set(profiles.map((p) => p.id));
  const groups = state.groups.filter((g) => !exampleGroup(state, g));
  const groupIds = new Set(groups.map((g) => g.id));
  return {
    ...state,
    arenas,
    profiles,
    groups,
    predictions: state.predictions.filter(
      (p) => ids.has(p.arenaId) && people.has(p.userId),
    ),
    activity: state.activity.filter(
      (a) => people.has(a.userId) && (!a.arenaId || ids.has(a.arenaId)),
    ),
    battles: state.battles.filter(
      (b) =>
        ids.has(b.arenaId) && groupIds.has(b.groupA) && groupIds.has(b.groupB),
    ),
    leagues: state.leagues.filter((l) => groupIds.has(l.groupId)),
    oracleChallenges: state.oracleChallenges?.filter((c) => ids.has(c.arenaId)),
    researchReports: state.researchReports?.filter((r) => ids.has(r.arenaId)),
  };
}
