import type { ComponentType } from "react";

export interface CardCopy {
  title: string;
  note: string;
  cta: string;
}

export interface CardProps extends CardCopy {
  to?: string;
  meta?: string;
  deepLink: string;
  storeUrl: string;
}

export interface CardTheme {
  id: string;
  defaults: CardCopy;
  Card: ComponentType<CardProps>;
}
