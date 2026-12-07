import { COLUMN_MESSAGES_EN } from "./columns";

export const en = {
  common: {
    age: (age: number) => `Age ${Math.round(age)}`,
    today: "today",
    notReached: "Not reached",
    yes: "Yes",
    no: "No",
  },
  columns: COLUMN_MESSAGES_EN,
};
