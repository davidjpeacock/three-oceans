import type { SampleScenario } from "../../schema/samples";
import type { Messages, SampleCopy } from "./messages";

export function sampleText(
  sample: SampleScenario,
  messages: Messages,
): SampleCopy {
  return (
    messages.samples[sample.id] ?? {
      name: sample.name,
      description: sample.description,
    }
  );
}
