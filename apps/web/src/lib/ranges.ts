/** The API's ranges, labelled. `this_*` run to now; the others are the last complete period. */
import type { Range } from "../api/index.ts";
import { m } from "../paraglide/messages.js";

type Named = Exclude<Range, `${number}`>;

const LABELS: Record<Named, () => string> = {
  this_week: m.range_this_week,
  this_month: m.range_this_month,
  this_year: m.range_this_year,
  week: m.range_week,
  month: m.range_month,
  quarter: m.range_quarter,
  half_yearly: m.range_half_yearly,
  year: m.range_year,
  all_time: m.range_all_time,
};

/** A calendar year as a range ("2025"). */
const isYear = (range: Range): range is `${number}` => /^\d{4}$/.test(range);

export const rangeLabel = (range: Range) => (isYear(range) ? range : LABELS[range]());

/** A non-empty string search parameter, or undefined. */
export const textParam = (value: unknown) =>
  typeof value === "string" && value ? value : undefined;

const LEADS: Record<Named, () => string> = {
  this_week: m.lead_this_week,
  this_month: m.lead_this_month,
  this_year: m.lead_this_year,
  week: m.lead_week,
  month: m.lead_month,
  quarter: m.lead_quarter,
  half_yearly: m.lead_half_yearly,
  year: m.lead_year,
  all_time: m.lead_all_time,
};

/** The range as the opening of a sentence: "Le mois passé" where the label says "Mois passé". */
export const rangeLead = (range: Range) =>
  isYear(range) ? m.lead_in_year({ year: range }) : LEADS[range]();
