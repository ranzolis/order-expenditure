export type Block =
  | { k: 'p' | 'sub' | 'ul'; text: string }
  | { k: 'callout'; label: string; text: string };

export interface RuleSection {
  id: string;
  title: string;
  module: string;
  page: number;
  level: number;
  blocks: Block[];
}

export interface Weapon {
  category: string;
  name: string;
  ranges: Record<string, string | null> | null;
  ps: string;
  b: string;
  ammo: string;
  sr: string;
  nsr: string;
  traits: string;
  page: number;
  profile?: string;
}

export interface Tip {
  text: string;
  page?: number;
}

export interface TurnCheck {
  id: string;
  text: string;
  page?: number;
  detail?: string;
}

export interface TurnStep {
  id: string;
  n: string;
  title: string;
  page: number;
  summary: string;
  checks: TurnCheck[];
}

export interface OrderSubStep {
  code: string;
  title: string;
  text: string;
}

export interface OrderStep {
  id: string;
  code: string;
  title: string;
  owner: 'active' | 'reactive' | 'both';
  page: number;
  text: string;
  substeps?: OrderSubStep[];
  tips?: Tip[];
}

export interface SetupStep {
  id: string;
  title: string;
  page: number;
  text: string;
  tips: string[];
}

export interface StateEntry {
  id: string;
  name: string;
  kind: string;
  section: string;
  page: number;
  short: string;
}

export interface Gotcha {
  id: string;
  title: string;
  text: string;
  page: number;
}

export interface Chart {
  title: string;
  page: number;
  note?: string;
  columns: string[];
  rows: string[][];
}

/** One titled group of bullets inside an Action Category or action card. */
export interface ActionSection {
  title: string;
  items: string[];
}

/** A variant or sub-action card (e.g. Direct vs Impact Template Weapons). */
export interface ActionItem {
  name: string;
  tag?: string;
  page?: number;
  summary?: string;
  sections: ActionSection[];
}

/** A category of actions that work differently from the rest of the game. */
export interface ActionCategory {
  id: string;
  title: string;
  tag: string;
  page: number;
  summary: string;
  sections?: ActionSection[];
  items?: ActionItem[];
  /** Dynamic cards built from other content blocks instead of duplicating them. */
  source?: 'longSkills' | 'activations';
}

export interface ActionsContent {
  title: string;
  page: number;
  intro: string;
  categories: ActionCategory[];
}

export type OrderType = 'regular' | 'irregular' | 'tactical' | 'lieutenant';

/** The three ways an activated Trooper may spend its Order (rulebook p. 13). */
export type OrderStructureId = 'basic-basic' | 'basic-short' | 'long';

export interface OrderStructure {
  id: OrderStructureId;
  title: string;
  summary: string;
  /** Group name in `content.skills.groups` for the first declaration */
  firstGroup: string;
  /** Group name for the second declaration, or null when only one Skill is declared */
  secondGroup: string | null;
  /** Ids of the `content.order.steps` used by this structure, in order */
  steps: string[];
  page: number;
}

export interface OrderTypeInfo {
  title: string;
  badge: string;
  page: number;
  summary: string;
}

export interface ActivationAroInfo {
  title: string;
  page?: number;
  summary: string;
  rules: string[];
}

export interface ActivationKindInfo {
  label: string;
  short: string;
  title?: string;
  page: number;
  cost?: string;
  summary?: string;
  noteLabel?: string;
  notePlaceholder?: string;
  requirements?: string[];
  effects?: string[];
  /** How AROs work for this kind of activation (shown on the briefing ARO steps). */
  aro?: ActivationAroInfo;
  /** Kind-specific reminders keyed by wizard step index ("0".."4"). */
  tips?: Record<string, string[]>;
}

export interface Content {
  game: { title: string; subtitle: string; source: string };
  setup: { title: string; intro: string; steps: SetupStep[] };
  turn: { title: string; page: number; intro: string; steps: TurnStep[] };
  order: {
    title: string;
    page: number;
    intro: string;
    steps: OrderStep[];
    aro: { title: string; page: number; eligible: string[]; rules: string[] };
  };
  activations: {
    orderTypes: Record<OrderType, OrderTypeInfo>;
    kinds: Record<'single' | 'coordinated' | 'fireteam' | 'impetuous', ActivationKindInfo>;
  };
  gotchas: Gotcha[];
  states: StateEntry[];
  skills: {
    title: string;
    page: number;
    groups: { name: string; note: string; items: [string, string, number][] }[];
  };
  actions: ActionsContent;
  charts: {
    ammo: Chart;
    hacking: Chart;
    hackingDevices: Chart;
    retreat: Chart;
    fireteams: Chart;
  };
}

export interface Data {
  content: Content;
  rules: RuleSection[];
  weapons: Weapon[];
}
