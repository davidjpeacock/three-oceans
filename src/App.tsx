import styles from "./App.module.css";

export function App() {
  return (
    <main className={styles.shell}>
      <header className={styles.header}>
        <p className={styles.eyebrow}>Canadian retirement &amp; debt modelling</p>
        <h1 className={styles.title}>Three Oceans</h1>
        <p className={styles.lede}>
          One plan, from accumulation through drawdown to debt-free. Everything
          is calculated in your browser; nothing is uploaded.
        </p>
      </header>
      <section className={styles.notice} aria-label="Project status">
        <p>
          Phase 0 skeleton. The financial engine, unified timeline, and form
          arrive in the next phase.
        </p>
      </section>
    </main>
  );
}
