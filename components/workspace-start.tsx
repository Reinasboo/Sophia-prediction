"use client";
import {
  ArrowUpRight,
  Check,
  LockKeyhole,
  Users,
  Target,
  ArrowRight,
} from "lucide-react";
import type { State, Profile } from "@/lib/domain";

export function WorkspaceStart({
  state,
  user,
  create,
  explore,
  open,
}: {
  state: State;
  user: Profile | null;
  create: () => void;
  explore: () => void;
  open: (id: string) => void;
}) {
  const rooms = state.arenas.filter(
    (a) => !a.sample && a.members.includes(user?.id || ""),
  );
  const originals = state.predictions.filter((p) => p.userId === user?.id);
  const tasks = rooms
    .flatMap((a) => {
      const prediction = originals.find((p) => p.arenaId === a.id);
      if (
        a.stage === "COMMITMENT_OPEN" &&
        !prediction &&
        Date.parse(a.commitDeadline) > Date.now()
      )
        return [
          {
            arena: a,
            label: "Your forecast is open",
            deadline: a.commitDeadline,
            action: "Make your call",
          },
        ];
      if (
        a.stage === "COMMITMENT_OPEN" &&
        a.creatorId === user?.id &&
        Date.parse(a.commitDeadline) <= Date.now()
      )
        return [
          {
            arena: a,
            label: "Commitment window closed",
            deadline: a.commitDeadline,
            action: "Review the room",
          },
        ];
      if (
        !a.resolution &&
        a.creatorId === user?.id &&
        Date.parse(a.deadline) <= Date.now()
      )
        return [
          {
            arena: a,
            label: "Resolution needs attention",
            deadline: a.deadline,
            action: "Review outcome",
          },
        ];
      if (
        a.sophia?.status === "OPEN" &&
        Date.parse(a.sophia.deadline) > Date.now() &&
        !a.sophia.predictions.some((p) => p.userId === user?.id)
      )
        return [
          {
            arena: a,
            label: "A consequence to forecast",
            deadline: a.sophia.deadline,
            action: "Open Sophia round",
          },
        ];
      return [];
    })
    .sort((a, b) => Date.parse(a.deadline) - Date.parse(b.deadline))
    .slice(0, 3);
  if (rooms.length)
    return (
      <section className="workspace-brief" aria-label="Your workspace">
        <div className="workspace-brief-heading">
          <div>
            <span className="eyebrow">YOUR FORECASTING DESK</span>
            <h2>{tasks.length ? "Your next moves." : "You’re up to date."}</h2>
          </div>
          <span>
            {rooms.length} {rooms.length === 1 ? "arena" : "arenas"} ·{" "}
            {originals.length} original forecasts
          </span>
        </div>
        {tasks.length ? (
          <div className="workspace-tasks">
            {tasks.map((t) => (
              <button key={t.arena.id} onClick={() => open(t.arena.id)}>
                <span className="task-label">{t.label}</span>
                <strong>{t.arena.title}</strong>
                <span className="task-action">
                  {t.action}
                  <ArrowUpRight size={16} />
                </span>
              </button>
            ))}
          </div>
        ) : (
          <p className="muted">
            Your existing rooms are ready in My arenas. Start a new question
            whenever your circle has something worth forecasting.
          </p>
        )}
      </section>
    );
  return (
    <section className="workspace-welcome" aria-label="Get started with Sophia">
      <div className="workspace-welcome-story">
        <div className="eyebrow">
          {user
            ? `YOUR WORKSPACE IS READY`
            : "THINK INDEPENDENTLY. LEARN TOGETHER."}
        </div>
        <h2>
          {user ? (
            "Make your first call count."
          ) : (
            <>
              A sharper perspective
              <br />
              starts with a question.
            </>
          )}
        </h2>
        <p>
          Create a question, invite your circle, and seal your forecasts before
          seeing anyone else’s. Build a record of what you believed—and what
          actually happened.
        </p>
        <div className="workspace-welcome-actions">
          <button className="button" onClick={create}>
            Start your first arena
            <ArrowUpRight size={17} />
          </button>
          <button className="text-link" onClick={explore}>
            Explore examples
            <ArrowRight size={15} />
          </button>
        </div>
        <div className="workspace-assurance">
          <Check size={14} />
          No wallet required<span>·</span>Non-cash points<span>·</span>Private
          by default
        </div>
      </div>
      <div className="workspace-method">
        <span className="eyebrow">FROM QUESTION TO CONVICTION</span>
        {[
          {
            icon: Users,
            title: "Bring a question",
            body: "Define an outcome and a source everyone can verify.",
          },
          {
            icon: LockKeyhole,
            title: "Keep your own perspective",
            body: "Independent forecasts stay sealed until the room reveals.",
          },
          {
            icon: Target,
            title: "Let the outcome teach you",
            body: "Review your original thinking against the result.",
          },
        ].map((step, i) => (
          <div className="workspace-method-step" key={step.title}>
            <span className="method-number">0{i + 1}</span>
            <step.icon size={21} />
            <div>
              <h3>{step.title}</h3>
              <p>{step.body}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
