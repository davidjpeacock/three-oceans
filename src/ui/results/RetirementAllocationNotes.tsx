import { useFormatters, useMessages } from "../i18n/context";
import type { ScenarioView } from "./buildView";
import { retirementAllocationNotes } from "./allocationNotes";
import styles from "./RetirementAllocationNotes.module.css";

export function RetirementAllocationNotes({
  view,
}: {
  readonly view: ScenarioView;
}) {
  const messages = useMessages();
  const format = useFormatters();
  const notes = retirementAllocationNotes(
    view.scenario,
    view.drawdownAccounts,
  );
  if (notes.length === 0) return null;

  const copy = messages.results.retirementAllocation;
  return (
    <section
      className={`${styles.notes} print-keep`}
      aria-labelledby="allocation-notes-heading"
    >
      <h3 id="allocation-notes-heading" className={styles.title}>
        {copy.title}
      </h3>
      <ul className={styles.list}>
        {notes.map((note) => {
          const moved = note.movedVehicle
            ? `${format.percent(note.share)} ${note.movedVehicle}`
            : copy.atReturn(
                format.percent(note.share),
                format.percent(note.movedReturn),
              );
          const remaining = note.remainingVehicle
            ? `${format.percent(1 - note.share)} ${note.remainingVehicle}`
            : copy.atReturn(
                format.percent(1 - note.share),
                format.percent(note.remainingReturn),
              );
          return (
            <li key={note.key}>
              {copy.line(
                note.name,
                format.year(note.entryYear),
                moved,
                remaining,
                format.percent(note.blended),
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
