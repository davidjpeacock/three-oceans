/**
 * Open the browser print dialog for the current report.
 *
 * The browser owns the destination: a physical printer or a virtual
 * "Save as PDF" / "Print to file" option where the browser provides one. The
 * app does not generate a report file itself; JSON remains the durable save.
 */
export function printReport(): void {
  if (typeof window === "undefined") return;
  window.print();
}
