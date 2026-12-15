import { GIS_2026 } from "./tax-config";

/**
 * The income test for GIS excludes OAS and GIS itself. The caller supplies
 * taxable income before GIS; OAS is removed here so every call site uses the
 * same base.
 */
export type GisPerson = {
  readonly id: string;
  readonly age: number;
  readonly oasReceived: number;
  readonly netWorldIncome: number;
  /**
   * Net world income for GIS before OAS is removed. Defaults to
   * `netWorldIncome`; RDSP payments and social assistance are excluded.
   */
  readonly gisNetWorldIncome?: number;
};

export type GisPersonResult = {
  readonly id: string;
  readonly gis: number;
};

export type GisResult = {
  readonly persons: readonly GisPersonResult[];
  readonly total: number;
};

function gisIncome(person: GisPerson): number {
  return Math.max(
    0,
    (person.gisNetWorldIncome ?? person.netWorldIncome) - person.oasReceived,
  );
}

function linearGis(
  maximum: number,
  income: number,
  cutoff: number,
): number {
  if (cutoff <= 0) return 0;
  return Math.max(0, maximum * (1 - income / cutoff));
}

function zeros(persons: readonly GisPerson[]): GisResult {
  return {
    persons: persons.map((person) => ({ id: person.id, gis: 0 })),
    total: 0,
  };
}

/**
 * Compute the federal Guaranteed Income Supplement for a single person or a
 * couple. The model uses the published maximum and income cutoff with a linear
 * phase-out; the internal top-up component is folded into the maximum and the
 * earnings exemption is not modelled because employment income is not modelled.
 */
export function computeGis(
  persons: readonly GisPerson[],
  inflationFactor: number,
): GisResult {
  if (persons.length === 0 || inflationFactor <= 0) {
    return { persons: [], total: 0 };
  }

  const recipients = persons.filter(
    (person) => person.age >= 65 && person.oasReceived > 0.005,
  );
  if (recipients.length === 0) return zeros(persons);

  const combinedIncome = persons.reduce(
    (sum, person) => sum + gisIncome(person),
    0,
  );

  if (persons.length === 1) {
    const only = persons[0]!;
    const maximum =
      GIS_2026.single.maxMonthly * 12 * inflationFactor;
    const cutoff = GIS_2026.single.incomeCutoff * inflationFactor;
    const amount = linearGis(maximum, gisIncome(only), cutoff);
    return {
      persons: [{ id: only.id, gis: amount }],
      total: amount,
    };
  }

  if (recipients.length === 2) {
    const maximum =
      GIS_2026.coupleBothOas.maxMonthlyEach *
      12 *
      inflationFactor *
      2;
    const cutoff =
      GIS_2026.coupleBothOas.combinedIncomeCutoff * inflationFactor;
    const total = linearGis(maximum, combinedIncome, cutoff);
    const each = total / 2;
    return {
      persons: persons.map((person) => ({
        id: person.id,
        gis: recipients.some((recipient) => recipient.id === person.id)
          ? each
          : 0,
      })),
      total,
    };
  }

  const only = recipients[0]!;
  const maximum =
    GIS_2026.coupleOneOas.maxMonthly * 12 * inflationFactor;
  const cutoff =
    GIS_2026.coupleOneOas.combinedIncomeCutoff * inflationFactor;
  const amount = linearGis(maximum, combinedIncome, cutoff);
  return {
    persons: persons.map((person) => ({
      id: person.id,
      gis: person.id === only.id ? amount : 0,
    })),
    total: amount,
  };
}
