import { createContext, useContext } from "react";
import type { SchoolContextValue } from "./school-store";

// Keep context identity outside the module transformed for Cloud server functions.
export const SchoolContext = createContext<SchoolContextValue | null>(null);

export function useSchool(): SchoolContextValue {
  const school = useContext(SchoolContext);
  if (!school) throw new Error("SchoolStoreProvider missing");
  return school;
}