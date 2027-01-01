// The words the website says by itself (buttons and forms), in the page's language. <Built> fills this in;
// ready templates and apps have no translations, so they keep the English.
import { createContext, useContext } from "react";

export const SayContext = createContext<Record<string, string>>({});
export function useSay() {
  const words = useContext(SayContext);
  return (s: string) => words[s]?.trim() || s;
}
