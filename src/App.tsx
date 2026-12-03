import { formatLocalDate } from "./model/dates";
import {
  SAMPLE_SCENARIO,
  SAMPLE_SCENARIO_DESCRIPTION,
  SAMPLE_SCENARIO_NAME,
} from "./schema/samples";
import { ResultsView } from "./ui/results/ResultsView";

function localToday(): string {
  const now = new Date();
  return formatLocalDate(
    now.getFullYear(),
    now.getMonth() + 1,
    now.getDate(),
  );
}

type AppProps = {
  readonly today?: string;
};

export function App({ today }: AppProps = {}) {
  return (
    <ResultsView
      scenario={SAMPLE_SCENARIO}
      today={today ?? localToday()}
      title={SAMPLE_SCENARIO_NAME}
      description={SAMPLE_SCENARIO_DESCRIPTION}
    />
  );
}
