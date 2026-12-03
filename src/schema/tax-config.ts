/**
 * Compatibility surface for form/schema consumers. The tax data itself lives in
 * `src/model/tax-config.ts` because the pure model may not import schema data
 * (§4.1); the schema layer may import the model.
 */
export {
  CRA_MINIMUM_TABLE_2026,
  CRA_MINIMUM_TABLE_VERSION,
  LIRA_UNLOCK_CAPS,
  OAS_CLAWBACK_2026,
  TAX_CONFIG_2026,
  getProvinceTaxConfig,
  liraUnlockCapFor,
} from "../model/tax-config";
