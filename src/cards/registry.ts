import { aurora } from "./themes/AuroraCard";
import { letter } from "./themes/LetterCard";
import { frost } from "./themes/FrostCard";
import type { CardTheme } from "./types";

const themes = new Map<string, CardTheme>([aurora, letter, frost].map(theme => [theme.id, theme]));

export function getTheme(id?: string) {
  return themes.get(id ?? "") ?? aurora;
}
