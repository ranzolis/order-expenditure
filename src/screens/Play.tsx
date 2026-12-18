import { useEffect, useRef, useState } from 'preact/hooks';
import type { Data, OrderStructureId, OrderType, TurnCheck } from '../lib/types';
import { navigate } from '../lib/router';
import { ORDER_STRUCTURES, orderStructure } from '../lib/orderStructures';
import { excerptBlocks, findActionRule, ruleTarget, type ActionRule } from '../lib/actionRules';
import {
  addRoll,
  beginActivation,
  cancelActivation,
  clearDice,
  closeWizard,
  convertIrregularOrder,
  finishOrder,
  newGame,
  nextPhase,
  patchPlayer,
  prevPhase,
  refundOrder,
  setGame,
  setPhase,
  startGame,
  toggleCheck,
  updateWizard,
  useGame,
  type ActivationKind,
  type GameState,
  type PlayerState,
} from '../lib/store';
import { PagePill, TextBlock } from '../components/RuleText';

// ---------------------------------------------------------------------------
// Pre-game setup
// ---------------------------------------------------------------------------

export function Setup({ data, embedded }: { data: Data; embedded?: boolean }) {
  const [step, setStep] = useState(0);
  const steps = data.content.setup.steps;
  const s = steps[step];
  const last = step === steps.length - 1;
  const g = useGame();

  return (
    <div>
      {!embedded && (
        <button class="ghost sm back-btn" onClick={() => navigate('#/play')}>
          ← Back to game
        </button>
      )}
      <h1>{data.content.setup.title}</h1>
      <p class="muted small">{data.content.setup.intro}</p>
      <div class="step-dots" style="margin-top:14px">
        {steps.map((x, i) => (
          <span key={x.id} class={i === step ? 'on' : i < step ? 'done' : ''} />
        ))}
      </div>
      <div class="card">
        <div class="row wrap small muted" style="gap:6px;margin-bottom:6px">
          <span>Step {step + 1} of {steps.length}</span>
          <PagePill page={s.page} />
        </div>
        <h2>{s.title}</h2>
        <p style="margin:8px 0 0">{s.text}</p>
        <ul class="tips">
          {s.tips.map((t, i) => (
            <li key={i}>{t}</li>
          ))}
        </ul>
      </div>

      {last ? (
        <>
          <div class="section-label">Who takes the first Player Turn?</div>
          <div class="row" style="gap:8px">
            <button
              class="primary big"
              onClick={() => {
                startGame(0);
                navigate('#/play');
              }}
            >
              {g.players[0].name} starts
            </button>
            <button
              class="big"
              onClick={() => {
                startGame(1);
                navigate('#/play');
              }}
            >
              {g.players[1].name} starts
            </button>
          </div>
          <p class="muted tiny center" style="margin-top:8px">
            You can rename the players and set the Reactive Player later from the ⚙ button in the tracker.
          </p>
        </>
      ) : (
        <div class="row" style="gap:8px">
          <button style="flex:1" disabled={step === 0} onClick={() => setStep(step - 1)}>
            ← Back
          </button>
          <button class="primary" style="flex:2" onClick={() => setStep(step + 1)}>
            Next →
          </button>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Turn tracker pieces
// ---------------------------------------------------------------------------

function CheckRow({ check, on }: { check: TurnCheck; on: boolean }) {
  return (
    <div
      class={`check ${on ? 'on' : ''}`}
      role="checkbox"
      aria-checked={on}
      tabIndex={0}
      onClick={() => toggleCheck(check.id)}
      onKeyDown={(e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          toggleCheck(check.id);
        }
      }}
    >
      <div class="box">✓</div>
      <div class="grow">
        <div class="check-title">
          {check.text} {check.page ? <PagePill page={check.page} /> : null}
        </div>
        {check.detail && <div class="check-detail">{check.detail}</div>}
        {check.id === 'retreat' && (
          <div style="margin-top:6px">
            <button
              class="sm ghost"
              onClick={(e) => {
                e.stopPropagation();
                navigate('#/charts/retreat');
              }}
            >
              Retreat! chart →
            </button>
          </div>
        )}
        {check.id === 'imp' && (
          <div style="margin-top:6px">
            <button
              class="sm ghost"
              onClick={(e) => {
                e.stopPropagation();
                navigate('#/ref/section/s156');
              }}
            >
              Impetuous rule →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function Stepper({
  value,
  onChange,
  min = 0,
  max = 99,
  label,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  label?: string;
}) {
  return (
    <div class="counter" aria-label={label}>
      <button onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label={`Decrease ${label ?? ''}`}>
        −
      </button>
      <div class="val">{value}</div>
      <button onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label={`Increase ${label ?? ''}`}>
        +
      </button>
    </div>
  );
}

const PHASES: { id: GameState['phase']; label: string }[] = [
  { id: 'tactical', label: '1 Tactical' },
  { id: 'impetuous', label: '2 Impetuous' },
  { id: 'orders', label: '3 Orders' },
  { id: 'states', label: '4 States' },
  { id: 'end', label: '5 End' },
];

function SettingsSheet({ onClose }: { onClose: () => void }) {
  const g = useGame();
  return (
    <div class="modal-back" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div class="sheet">
        <div class="row spread" style="margin-bottom:10px">
          <h2 style="margin:0">Game settings</h2>
          <button class="ghost sm" onClick={onClose}>Done</button>
        </div>
        <div class="field">
          <label for="p0">Player 1</label>
          <input id="p0" value={g.players[0].name} maxLength={24} onInput={(e) => patchPlayer(0, { name: (e.target as HTMLInputElement).value })} />
        </div>
        <div class="field">
          <label for="p1">Player 2</label>
          <input id="p1" value={g.players[1].name} maxLength={24} onInput={(e) => patchPlayer(1, { name: (e.target as HTMLInputElement).value })} />
        </div>
        <div class="small muted" style="margin-bottom:8px">
          {g.players[0].name} plays the first Turn of each Round; {g.players[1].name} plays second.
        </div>
        <div class="kv">
          <span>Active Player this Turn</span>
          <span class="row">
            {g.players.map((p, i) => (
              <button
                key={i}
                class={`sm ${g.activeIdx === i ? 'primary' : ''}`}
                onClick={() =>
                  setGame((s) => ({
                    ...s,
                    activeIdx: i as 0 | 1,
                    phase: 'tactical',
                    checks: {},
                    players: s.players.map((pl) => ({ ...pl, spent: 0 })) as [PlayerState, PlayerState],
                  }))
                }
              >
                {p.name}
              </button>
            ))}
          </span>
        </div>
        <div class="kv">
          <span>Round</span>
          <Stepper value={g.round} min={1} onChange={(v) => setGame((s) => ({ ...s, round: v }))} label="round" />
        </div>

        <div class="section-label">New game</div>
        <div class="row wrap" style="gap:8px">
          <button
            onClick={() => {
              newGame(true);
              onClose();
              navigate('#/play');
            }}
          >
            Restart (keep players)
          </button>
          <button
            class="danger"
            onClick={() => {
              newGame(false);
              onClose();
              navigate('#/play');
            }}
          >
            Reset everything
          </button>
        </div>
        <p class="tiny muted" style="margin-top:12px">
          Everything is stored on this device only (localStorage). No account, no network.
        </p>
      </div>
    </div>
  );
}

function DiceTray() {
  const g = useGame();
  const [mod, setMod] = useState(0);
  const last = g.dice[0];
  return (
    <div class="card">
      <div class="row spread" style="margin-bottom:8px">
        <h3 style="margin:0">d20 Roller</h3>
        {g.dice.length > 0 && (
          <button class="ghost sm" onClick={clearDice}>
            Clear
          </button>
        )}
      </div>
      <div class="dice-bar">
        <button class="primary" onClick={() => addRoll('d20', mod)}>
          Roll d20
        </button>
        <span class="small muted">MOD</span>
        <button class="icon" onClick={() => setMod(mod - 1)} aria-label="Decrease MOD">−</button>
        <input
          type="number"
          inputMode="numeric"
          value={mod}
          onInput={(e) => setMod(parseInt((e.target as HTMLInputElement).value || '0', 10) || 0)}
          aria-label="Roll modifier"
        />
        <button class="icon" onClick={() => setMod(mod + 1)} aria-label="Increase MOD">+</button>
      </div>
      {last && (
        <div class="row" style="margin-top:10px;gap:10px">
          <div class={`die pop ${last.roll === 1 ? 'crit' : last.roll === 20 ? 'fail' : ''}`} key={last.id} style="font-size:1.15rem;min-width:56px;height:48px">
            {last.roll}
            {last.mod !== 0 && <small>{last.mod > 0 ? '+' : '−'}{Math.abs(last.mod)}</small>}
          </div>
          <div class="small muted">
            {last.mod !== 0 && (
              <>
                Total: <b style="color:var(--text)">{last.roll + last.mod}</b> ·{' '}
              </>
            )}
            {last.roll === 1 ? 'Natural 1 — Critical!' : last.roll === 20 ? 'Natural 20 — always fails' : 'Success if ≤ Success Value'}
          </div>
        </div>
      )}
      {g.dice.length > 1 && (
        <div class="dice-history">
          {g.dice.slice(1).map((d) => (
            <div class="die" key={d.id}>
              {d.roll}
              {d.mod !== 0 && <small>{d.roll + d.mod > 0 ? d.roll + d.mod : d.roll + d.mod}</small>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Activation chooser
// ---------------------------------------------------------------------------

function ActivationChooser({ data, onClose }: { data: Data; onClose: () => void }) {
  const g = useGame();
  const p = g.players[g.activeIdx];
  const act = data.content.activations;
  const total = Math.max(p.orders, p.spent);
  const remaining = Math.max(0, total - p.spent);
  const noOrders = remaining <= 0;
  const kinds = act.kinds;

  const pick = (kind: ActivationKind, orderType: OrderType = 'regular') => {
    beginActivation(kind, orderType);
    onClose();
  };

  return (
    <div class="modal-back" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div class="sheet chooser-sheet" role="dialog" aria-modal="true" aria-label="Activate Troopers">
        <div class="row spread" style="margin-bottom:4px">
          <div>
            <h2 style="margin:0">Activate Troopers</h2>
            <div class="small muted">
              {p.name} · {remaining} Order{remaining === 1 ? '' : 's'} left · {p.tokens} Command Token{p.tokens === 1 ? '' : 's'} left
            </div>
          </div>
          <button class="ghost icon" onClick={onClose} aria-label="Close activation options">
            ✕
          </button>
        </div>

        {noOrders && p.tokens <= 0 && (
          <div class="banner" style="margin-top:10px">
            No Orders or Command Tokens left — go to the States Phase.
          </div>
        )}

        <div class="section-label">Single Trooper · 1 Order</div>
        <div class="opt-grid">
          <button
            class="opt primary"
            disabled={noOrders}
            onClick={() => pick('single', 'regular')}
          >
            <span class="opt-top">
              <b>{act.orderTypes.regular.title}</b>
              <span class="pill">{act.orderTypes.regular.badge}</span>
              <PagePill page={act.orderTypes.regular.page} />
            </span>
            <span class="small muted">{act.orderTypes.regular.summary}</span>
          </button>
          {(['irregular', 'tactical', 'lieutenant'] as OrderType[]).map((ot) => (
            <button key={ot} class="opt" disabled={noOrders} onClick={() => pick('single', ot)}>
              <span class="opt-top">
                <b>{act.orderTypes[ot].title}</b>
                <span class="pill">{act.orderTypes[ot].badge}</span>
                <PagePill page={act.orderTypes[ot].page} />
              </span>
              <span class="small muted">{act.orderTypes[ot].summary}</span>
            </button>
          ))}
        </div>

        <div class="section-label">Group Activations</div>
        <div class="opt-grid">
          <button
            class="opt"
            disabled={noOrders || p.tokens <= 0}
            onClick={() => pick('coordinated')}
          >
            <span class="opt-top">
              <b>{kinds.coordinated.label}</b>
              <span class="pill accent">{kinds.coordinated.short}</span>
              <PagePill page={kinds.coordinated.page} />
            </span>
            <span class="small muted">{kinds.coordinated.summary}</span>
            {kinds.coordinated.aro && <span class="tiny aro-note">{kinds.coordinated.aro.summary}</span>}
            {p.tokens <= 0 && <span class="tiny" style="color:var(--accent)">Needs a Command Token</span>}
          </button>
          <button class="opt" disabled={noOrders} onClick={() => pick('fireteam')}>
            <span class="opt-top">
              <b>{kinds.fireteam.label}</b>
              <span class="pill blue">{kinds.fireteam.short}</span>
              <PagePill page={kinds.fireteam.page} />
            </span>
            <span class="small muted">{kinds.fireteam.summary}</span>
            {kinds.fireteam.aro && <span class="tiny aro-note">{kinds.fireteam.aro.summary}</span>}
          </button>
        </div>

        <p class="tiny muted" style="margin:12px 0 0">
          Impetuous Troopers activate for free in the <b>Impetuous Phase</b> (phase 2) — go there to activate one.
        </p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Order wizard
// ---------------------------------------------------------------------------

const CANCEL_LABEL: Record<ActivationKind, string> = {
  single: 'Cancel activation (refund the Order)',
  coordinated: 'Cancel activation (refund the Order + Command Token)',
  fireteam: 'Cancel activation (refund the Order)',
  impetuous: 'Cancel Impetuous activation',
};

const STEP_SHORT: Record<string, string> = {
  activation: 'Activate',
  aro1: 'AROs',
  second: '2nd Skill',
  aro2: '2nd AROs',
  resolution: 'Resolve',
};

function openRuleFor(data: Data, name: string, page: number) {
  navigate(ruleTarget(findActionRule(data, name, page), page));
}

function RuleExcerpt({ rule }: { rule: ActionRule }) {
  const blocks = excerptBlocks(rule.section, rule.startBlock);
  return (
    <div class="rule-excerpt">
      <div class="tiny muted" style="margin-bottom:4px">
        <b>{rule.section.title}</b> · p. {rule.section.page}
      </div>
      {blocks.map((b, i) =>
        b.k === 'sub' ? (
          <div class="rule-excerpt-h" key={i}>
            {b.text}
          </div>
        ) : (
          <div class={`rule-excerpt-b ${b.k === 'callout' ? 'callout' : ''}`} key={i}>
            {b.k === 'callout' && <b>{b.label}: </b>}
            <TextBlock text={b.text} />
          </div>
        ),
      )}
      <div class="tiny muted" style="margin-top:5px">
        Short excerpt — open the full rule for every detail and exception.
      </div>
    </div>
  );
}

function ActionPicker({
  heading,
  note,
  groups,
  groupName,
  selected,
  onPick,
  data,
}: {
  heading: string;
  note: string;
  groups: Data['content']['skills']['groups'];
  groupName: string;
  selected: string;
  onPick: (name: string) => void;
  data: Data;
}) {
  const [expandedFor, setExpandedFor] = useState<string | null>(null);
  useEffect(() => {
    setExpandedFor(null);
  }, [selected]);
  const group = groups.find((g) => g.name === groupName);
  if (!group) return null;
  const selectedItem = selected ? group.items.find(([name]) => name === selected) : null;
  const rule = selectedItem ? findActionRule(data, selectedItem[0], selectedItem[2]) : null;
  const expanded = !!selected && expandedFor === selected;
  return (
    <div class="skill-pick">
      <div class="skill-pick-head">
        <div class="skill-pick-title">
          <b>{heading}</b> <span class="pill blue">{groupName}</span>
        </div>
        <div class="tiny muted" style="margin-top:2px">{note}</div>
      </div>
      <div class="skill-grid">
        {group.items.map(([name, category, page]) => (
          <div key={name} class={`action-opt ${selected === name ? 'on' : ''}`}>
            <button
              type="button"
              class="action-opt-main"
              aria-pressed={selected === name}
              onClick={() => onPick(selected === name ? '' : name)}
            >
              <span class="action-opt-name">{name}</span>
              <span class="action-opt-meta">
                {category} · p. {page}
              </span>
            </button>
            <button
              type="button"
              class="action-opt-rule"
              title={`Open the rule for ${name}`}
              aria-label={`Open the rule for ${name}`}
              onClick={() => openRuleFor(data, name, page)}
            >
              Rule <span aria-hidden="true">→</span>
            </button>
          </div>
        ))}
      </div>
      <div class="tiny muted" style="margin-top:6px">{group.note}</div>
      {selectedItem && (
        <div class="action-detail">
          <div class="action-detail-head">
            <span>
              <span class="tiny muted">Declared: </span>
              <b>{selectedItem[0]}</b>{' '}
              <span class="tiny muted">
                {selectedItem[1]} · p. {selectedItem[2]}
              </span>
            </span>
            <button type="button" class="ghost sm" onClick={() => onPick('')}>
              Clear
            </button>
          </div>
          {expanded && (
            <div class="action-detail-body">
              {rule ? (
                <RuleExcerpt rule={rule} />
              ) : (
                <div class="small muted">
                  No matching rule section was found in the searchable text — open page {selectedItem[2]} instead.
                </div>
              )}
            </div>
          )}
          <div class="action-detail-actions">
            <button
              type="button"
              class="sm blue"
              aria-expanded={expanded}
              onClick={() => setExpandedFor(expanded ? null : selected)}
            >
              {expanded ? 'Hide excerpt' : 'Read more'}
            </button>
            <button type="button" class="sm" onClick={() => navigate(ruleTarget(rule, selectedItem[2]))}>
              Open rule →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Wizard({ data }: { data: Data }) {
  const g = useGame();
  const steps = data.content.order.steps;
  const w = g.wizard;
  const kind = w.kind;
  const kindInfo = data.content.activations.kinds[kind];
  const orderTypeInfo = kind === 'single' ? data.content.activations.orderTypes[w.orderType] : null;
  const briefing = w.step < 0;
  const structure = orderStructure(w.structure);
  const pickingStructure = !briefing && !structure;
  const seqSteps = structure ? steps.filter((x) => structure.steps.includes(x.id)) : [];

  let step = Math.min(Math.max(w.step, 0), steps.length - 1);
  if (structure && !structure.steps.includes(steps[step].id)) {
    step = steps.findIndex((x) => x.id === structure.steps[0]);
  }
  const s = steps[step];
  const seqPos = seqSteps.findIndex((x) => x.id === s.id);
  const prevStep = seqPos > 0 ? seqSteps[seqPos - 1] : null;
  const nextStep = seqPos >= 0 && seqPos < seqSteps.length - 1 ? seqSteps[seqPos + 1] : null;
  const aro = data.content.order.aro;
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    containerRef.current?.scrollTo({ top: 0 });
  }, [w.step, w.structure, w.open]);

  const go = (n: number) => {
    const target = steps[n];
    if (!target) return;
    const enteringAroCheck = (target.id === 'aro1' || target.id === 'aro2') && n !== step;
    updateWizard({ step: n, ...(enteringAroCheck ? { aroDeclared: false, aroAction: '' } : {}) });
  };

  const goStep = (id: string) => {
    const n = steps.findIndex((x) => x.id === id);
    if (n >= 0) go(n);
  };

  const chooseStructure = (id: OrderStructureId) => {
    updateWizard({
      structure: id,
      step: 0,
      aroDeclared: false,
      firstSkill: '',
      secondSkill: '',
      aroAction: '',
    });
  };

  const changeStructure = () => {
    updateWizard({
      structure: null,
      step: 0,
      aroDeclared: false,
      firstSkill: '',
      secondSkill: '',
      aroAction: '',
    });
  };

  const isLast = seqPos >= 0 && seqPos === seqSteps.length - 1;
  const showAro = s.owner === 'reactive';
  const p = g.players[g.activeIdx];
  const total = Math.max(p.orders, p.spent);
  const remaining = Math.max(0, total - p.spent);
  const kindTips = !briefing && !pickingStructure ? (kindInfo.tips?.[String(step)] ?? []) : [];

  return (
    <div class="modal-back" role="dialog" aria-modal="true" aria-label="Order Expenditure Sequence">
      <div class="sheet wizard-sheet" style="max-width:640px">
        <div class="sheet-head">
          <div class="row spread" style="margin-bottom:4px">
            <div>
              <div class="tiny muted" style="letter-spacing:0.08em;text-transform:uppercase;font-weight:700">
                {briefing ? kindInfo.label : 'Order Expenditure Sequence'}
              </div>
              <div class="small muted">
                {p.name} · Round {g.round} · {remaining} Order{remaining === 1 ? '' : 's'} left
                {kind === 'coordinated' && <> · {p.tokens} CT left</>}
              </div>
            </div>
            <button class="ghost icon" onClick={closeWizard} aria-label="Close wizard (cost stays spent)">
              ✕
            </button>
          </div>
          {!briefing && structure && (
            <>
              <div class="structure-bar">
                <div class="structure-bar-info">
                  <span class="tiny muted" style="text-transform:uppercase;letter-spacing:0.08em;font-weight:700">
                    Structure
                  </span>
                  <b>{structure.title}</b>
                  <span class="tiny muted">
                    {w.firstSkill ? `1st: ${w.firstSkill}` : '1st Skill not picked'}
                    {structure.secondGroup
                      ? ` · ${w.secondSkill ? `2nd: ${w.secondSkill}` : '2nd Skill not picked'}`
                      : ' · uses the whole Order'}
                  </span>
                </div>
                <button type="button" class="ghost sm" onClick={changeStructure}>
                  Change structure
                </button>
              </div>
              <nav class="seq-rail" aria-label="Order Expenditure Sequence">
                {seqSteps.map((x, i) => {
                  const target = steps.findIndex((y) => y.id === x.id);
                  const pos = i === seqPos ? 'on' : i < seqPos ? 'done' : '';
                  return (
                    <button
                      key={x.id}
                      type="button"
                      aria-current={i === seqPos ? 'step' : undefined}
                      class={`seq-step ${pos}`}
                      onClick={() => go(target)}
                    >
                      <span class="seq-code">{x.code}</span>
                      <span class="seq-name">{STEP_SHORT[x.id] ?? x.title}</span>
                    </button>
                  );
                })}
              </nav>
            </>
          )}
        </div>

        <div class="sheet-body" ref={containerRef}>
        {briefing ? (
          <div class="wizard-step" key="briefing">
            <div class="row wrap" style="gap:8px;margin-bottom:8px">
              <span class="pill accent">{kindInfo.label}</span>
              <span class="pill">{kindInfo.short}</span>
              <PagePill page={kindInfo.page} />
            </div>
            <h2 style="font-size:1.3rem">{kindInfo.title}</h2>
            <p style="margin:6px 0 0">{kindInfo.summary}</p>
            {kindInfo.cost && <div class="cost-line">{kindInfo.cost}</div>}
            {kindInfo.noteLabel && (
              <div class="field note-field" style="margin-top:12px">
                <label for="act-note">{kindInfo.noteLabel}</label>
                <input
                  id="act-note"
                  value={w.note}
                  maxLength={60}
                  placeholder={kindInfo.notePlaceholder ?? ''}
                  onInput={(e) => updateWizard({ note: (e.target as HTMLInputElement).value })}
                />
              </div>
            )}
            {kindInfo.requirements && (
              <>
                <div class="kind-h">Requirements</div>
                <ul class="plain kind-list">
                  {kindInfo.requirements.map((t, i) => (
                    <li key={i}>{t}</li>
                  ))}
                </ul>
              </>
            )}
            {kindInfo.effects && (
              <>
                <div class="kind-h">Effects</div>
                <ul class="plain kind-list">
                  {kindInfo.effects.map((t, i) => (
                    <li key={i}>{t}</li>
                  ))}
                </ul>
              </>
            )}
            {kindInfo.aro && (
              <>
                <div class="kind-h">AROs</div>
                <div class="kind-aro">
                  <div class="small">
                    <b>{kindInfo.aro.title}</b> {kindInfo.aro.page ? <PagePill page={kindInfo.aro.page} /> : null}
                  </div>
                  <div class="small muted" style="margin-top:4px">{kindInfo.aro.summary}</div>
                  <ul class="plain kind-list">
                    {kindInfo.aro.rules.map((t, i) => (
                      <li key={i}>{t}</li>
                    ))}
                  </ul>
                </div>
              </>
            )}
          </div>
        ) : pickingStructure ? (
          <div class="wizard-step" key="structure">
            <div class="row wrap" style="gap:8px;margin-bottom:8px">
              <span class="pill accent">Order Expenditure Sequence</span>
              {orderTypeInfo && <span class="pill">{orderTypeInfo.title}</span>}
              {kind !== 'single' && <span class="pill accent">{kindInfo.label}</span>}
              <PagePill page={13} />
            </div>
            <h2 style="font-size:1.3rem">Choose the Order structure</h2>
            <p style="margin:6px 0 0">
              Spending an Order lets the activated Trooper declare Skills in one of these three structures, always in the
              order shown. Both Skills of an Order are simultaneous.
            </p>
            {orderTypeInfo && (
              <div class="kind-hint">
                <b>{orderTypeInfo.title}</b> <span class="pill">{orderTypeInfo.badge}</span>{' '}
                <PagePill page={orderTypeInfo.page} />
                <div class="small muted" style="margin-top:4px">{orderTypeInfo.summary}</div>
              </div>
            )}
            <div class="structure-list">
              {ORDER_STRUCTURES.map((st) => (
                <button key={st.id} type="button" class="structure-card" onClick={() => chooseStructure(st.id)}>
                  <span class="structure-card-top">
                    <b>{st.title}</b>
                    <span class="pill blue">{st.steps.length} steps</span>
                  </span>
                  <span class="small muted">{st.summary}</span>
                  <span class="structure-seq">
                    {st.steps.map((id, i) => {
                      const stp = steps.find((x) => x.id === id);
                      return (
                        <span key={id} class="structure-seq-part">
                          {i > 0 && <span class="structure-arrow">→</span>}
                          <span class="structure-seq-step">
                            <span class="num">{stp?.code ?? '?'}</span> {STEP_SHORT[id] ?? stp?.title ?? id}
                          </span>
                        </span>
                      );
                    })}
                  </span>
                </button>
              ))}
            </div>
            <div class="tiny muted" style="margin-top:10px">
              Pick a structure to see its rule sequence and the actions you can declare at each step. You can change it
              before finishing the Order.
            </div>
          </div>
        ) : (
        <div class="wizard-step" key={s.id}>
          <div class="row wrap" style="gap:8px;margin-bottom:8px">
            <span class={`owner-tag owner-${s.owner}`} style="margin-bottom:0">
              {s.owner === 'active' ? '▶ Active Player' : s.owner === 'reactive' ? '◀ Reactive Player' : '◆ Both players'}
            </span>
            <PagePill page={s.page} />
            <span class="pill">Step {s.code} of 5</span>
            {kind !== 'single' && <span class="pill accent">{kindInfo.label}</span>}
          </div>
          <h2 style="font-size:1.3rem">
            {s.code}. {s.title}
          </h2>
          <p style="margin:6px 0 0">{s.text}</p>

          {step === 0 && orderTypeInfo && (
            <div class="kind-hint">
              <b>{orderTypeInfo.title}</b> <span class="pill">{orderTypeInfo.badge}</span> <PagePill page={orderTypeInfo.page} />
              <div class="small muted" style="margin-top:4px">{orderTypeInfo.summary}</div>
            </div>
          )}
          {step === 0 && w.note.trim() && (
            <div class="small" style="margin-top:8px">
              <span class="muted">{kindInfo.noteLabel?.replace(' (optional)', '')}:</span> <b>{w.note.trim()}</b>
            </div>
          )}

          {s.substeps?.map((sub) => (
            <div class="substep" key={sub.code}>
              <div style="font-weight:700;margin-bottom:2px">
                <span class="code">{sub.code}</span>
                {sub.title}
              </div>
              <div class="small" style="color:#cfd8e3">{sub.text}</div>
            </div>
          ))}

          {structure && s.id === 'activation' && (
            <ActionPicker
              key="first-skill"
              heading="First Skill — choose one"
              note={
                structure.secondGroup
                  ? `The first Skill of ${structure.title} must be a ${structure.firstGroup.replace(/s$/, '')}. Pick one for the optional tracker, then read more or open its rule.`
                  : 'A Long Skill activates the Trooper and uses the whole Order. Pick one for the optional tracker, then read more or open its rule.'
              }
              groups={data.content.skills.groups}
              groupName={structure.firstGroup}
              selected={w.firstSkill}
              onPick={(name) => updateWizard({ firstSkill: name })}
              data={data}
            />
          )}

          {structure && structure.secondGroup && s.id === 'second' && (
            <ActionPicker
              key="second-skill"
              heading="Second Skill — choose one"
              note={`${structure.title}: after the first Skill, declare one ${structure.secondGroup.replace(/s$/, '')}. Both Skills are simultaneous.`}
              groups={data.content.skills.groups}
              groupName={structure.secondGroup}
              selected={w.secondSkill}
              onPick={(name) => updateWizard({ secondSkill: name })}
              data={data}
            />
          )}

          {showAro && (
            <ActionPicker
              key="aro-action"
              heading="ARO — choose one"
              note="Each eligible reactive Trooper declares one ARO. Pick an option for the optional tracker, then read more or open its rule."
              groups={data.content.skills.groups}
              groupName="AROs (Automatic Reaction Orders)"
              selected={w.aroAction}
              onPick={(name) => updateWizard({ aroAction: name })}
              data={data}
            />
          )}

          {showAro && (
            <div class="aro-box">
              <div style="font-weight:700;margin-bottom:6px">
                {aro.title} <PagePill page={aro.page} />
              </div>
              <div class="small" style="font-weight:650;margin-bottom:2px">An enemy Trooper can declare an ARO if…</div>
              <ul>
                {aro.eligible.map((t, i) => (
                  <li key={i}>{t}</li>
                ))}
              </ul>
              <div class="small" style="font-weight:650;margin:8px 0 2px">Remember</div>
              <ul>
                {aro.rules.slice(0, 4).map((t, i) => (
                  <li key={i}>{t}</li>
                ))}
              </ul>
              {kindInfo.aro && (
                <div class="kind-aro-inline">
                  <div class="small" style="font-weight:650;margin:10px 0 2px">
                    {kindInfo.aro.title} {kindInfo.aro.page ? <PagePill page={kindInfo.aro.page} /> : null}
                  </div>
                  <div class="small" style="color:#cfd8e3">{kindInfo.aro.summary}</div>
                  <ul style="margin-top:6px">
                    {kindInfo.aro.rules.map((t, i) => (
                      <li key={i}>{t}</li>
                    ))}
                  </ul>
                </div>
              )}
              <button
                class={`big ${w.aroDeclared ? 'blue' : 'primary'}`}
                style="margin-top:12px"
                onClick={() => updateWizard({ aroDeclared: !w.aroDeclared })}
              >
                {w.aroDeclared ? '✓ Reactive AROs declared' : 'Reactive Player: declare AROs (tap when done)'}
              </button>
            </div>
          )}

          {isLast && (
            <ul class="tips">
              <li>
                <b>Guts Roll</b> (if the target survived an attack that caused States or Saving Rolls): a Normal WIP Roll at the very
                end of the Order. Fail → move up to 2" out of every attacker's LoF, else up to 2" into Cover, else go Prone. No Guts
                Roll if Engaged, Null or IMM, or if the attack has no PS and causes no State. <PagePill page={38} />
              </li>
            </ul>
          )}

          {s.tips && s.tips.length > 0 && (
            <ul class="tips">
              {s.tips.map((t, i) => (
                <li key={i}>
                  {t.text} {t.page ? <PagePill page={t.page} /> : null}
                </li>
              ))}
            </ul>
          )}

          {kindTips.length > 0 && (
            <ul class="tips kind-tips">
              {kindTips.map((t, i) => (
                <li key={i}>{t}</li>
              ))}
            </ul>
          )}

          {s.id === 'activation' && (
            <button
              class="ghost sm"
              style="margin-top:8px;width:100%;color:var(--muted)"
              onClick={() => {
                cancelActivation();
              }}
            >
              {CANCEL_LABEL[kind]}
            </button>
          )}
          {s.id === 'aro1' && (
            <div class="tiny muted center" style="margin-top:8px">
              AROs are simultaneous with the Active Trooper's Skills — resolve everything together in step 5.
              {structure?.id === 'long' && (
                <>
                  <br />
                  Long Skill: no second Skill follows, so the second ARO check (step 4) is skipped — next is step 5,
                  Resolution.
                </>
              )}
            </div>
          )}
        </div>
        )}
        </div>

        <div class="sheet-foot">
          {briefing ? (
            <>
              <button style="flex:1" onClick={() => cancelActivation()}>
                ← Cancel
              </button>
              <button class="primary" style="flex:2" onClick={() => updateWizard({ step: 0 })}>
                Begin activation →
              </button>
            </>
          ) : pickingStructure ? (
            <button style="flex:1" onClick={() => cancelActivation()}>
              {CANCEL_LABEL[kind]}
            </button>
          ) : (
            <>
              <button style="flex:1" disabled={!prevStep} onClick={() => prevStep && goStep(prevStep.id)}>
                ← Back
              </button>
              {isLast ? (
                <button class="primary" style="flex:2" onClick={() => finishOrder(w.note)}>
                  Finish Order ✓
                </button>
              ) : nextStep ? (
                <button class="primary" style="flex:2" onClick={() => goStep(nextStep.id)}>
                  Next: {nextStep.code}. {nextStep.title.replace("Reactive Player's AROs (second check)", 'AROs (2nd check)')} →
                </button>
              ) : null}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main tracker
// ---------------------------------------------------------------------------

export function Play({ data }: { data: Data }) {
  const g = useGame();
  const [settings, setSettings] = useState(false);
  const [chooser, setChooser] = useState(false);

  if (!g.started) {
    return <Setup data={data} embedded />;
  }

  const active = g.players[g.activeIdx];
  const reactive = g.players[g.activeIdx === 0 ? 1 : 0];
  const phaseIdx = PHASES.findIndex((p) => p.id === g.phase);
  const phaseDef = data.content.turn.steps.find((x) => x.id === g.phase)!;
  const total = Math.max(active.orders, active.spent);
  const remaining = Math.max(0, total - active.spent);

  return (
    <div>
      <div class="card">
        <div class="turn-head">
          <div>
            <div class="round">Round {g.round} · Player Turn</div>
            <div class="who active">
              {active.name} <span class="pill accent">Active</span>
            </div>
            <div class="small muted" style="margin-top:2px">
              Reactive: {reactive.name}
            </div>
          </div>
          <button class="ghost icon" onClick={() => setSettings(true)} aria-label="Game settings">
            ⚙
          </button>
        </div>
        <div class="phase-rail">
          {PHASES.map((p, i) => (
            <button
              key={p.id}
              class={p.id === g.phase ? 'on' : i < phaseIdx ? 'done' : ''}
              onClick={() => setPhase(p.id)}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div class="card">
        <div class="row wrap small muted" style="gap:6px;margin-bottom:4px">
          <span style="font-weight:700;letter-spacing:0.08em;text-transform:uppercase;font-size:0.72rem">
            Phase {phaseDef.n}
          </span>
          <PagePill page={phaseDef.page} />
        </div>
        <h2>{phaseDef.title}</h2>
        <p class="muted small" style="margin:0 0 12px">{phaseDef.summary}</p>

        {phaseDef.checks.map((c) => (
          <CheckRow key={c.id} check={c} on={!!g.checks[c.id]} />
        ))}

        {g.phase === 'tactical' && (
          <>
            <div class="section-label">Order pool for this Turn</div>
            <div class="card tight counter-card" style="margin-bottom:8px">
              <div>
                <div style="font-weight:700">Orders available</div>
                <div class="tiny muted">Regular + Irregular + Tactical + Lieutenant Special</div>
              </div>
              <Stepper value={active.orders} min={0} onChange={(v) => patchPlayer(g.activeIdx, { orders: v })} label="orders" />
            </div>
            <div class="card tight counter-card">
              <div>
                <div style="font-weight:700">Command Tokens</div>
                <div class="tiny muted">Strategic Use: Deployment · Executive Use: now, in the Tactical Phase · Operational Use: during the Orders Phase</div>
              </div>
              <Stepper value={active.tokens} min={0} onChange={(v) => patchPlayer(g.activeIdx, { tokens: v })} label="command tokens" />
            </div>
            <ul class="tips">
              <li>Undepleted Troopers with Tactical Awareness add a Tactical Order each; an active Lieutenant adds the Lieutenant Special Order.</li>
              <li>Each player has <b>4 Command Tokens per game</b>. Spend them with the − on the counter when you use one.</li>
              <li>Executive Use (Tactical Phase): cancel an allied Trooper's Possessed State, or permanently move an allied Trooper and their Peripherals to another Combat Group (max 10 members).</li>
            </ul>
          </>
        )}

        {g.phase === 'impetuous' && (
          <>
            <div class="banner">
              Impetuous Phase: each Trooper with the Impetuous Special Skill may be activated <b>once</b>, for free (no Order).
              Removing the Impetuous Token counts as spending an Order, so the full Order Expenditure Sequence applies.
            </div>
            <button class="primary big" onClick={() => beginActivation('impetuous')}>
              Activate an Impetuous Trooper — free (no Order)
            </button>
            <ul class="tips">
              <li>Allowed combos: Move + CC Attack / BS Attack / Dodge / Idle / Move; Jump; Climb; Berserk; Airborne Deployment Skills; Skills usable in the Impetuous Phase.</li>
              <li>Movement Label Skill: cancel Prone, move the full MOV, and do not end Prone.</li>
              <li>Compulsory movement: enter Silhouette contact with an Enemy if possible; otherwise head to the Enemy Deployment Zone without doubling back.</li>
              <li>The activation is free, but AROs are declared exactly as for a normal Order: one ARO per eligible Trooper, targeting the Impetuous Trooper only.</li>
              <li>Any Impetuous Token left at the end of this phase is removed.</li>
            </ul>
          </>
        )}

        {g.phase === 'orders' && (
          <>
            <div class="section-label">Order pool</div>
            <div class="card tight counter-card" style="margin-bottom:10px;border-color:rgba(255,180,84,0.4)">
              <div class="col">
                <div style="font-weight:700">Orders remaining</div>
                <div class="tiny muted">
                  {active.spent} spent of {total}
                </div>
              </div>
              <div class="counter">
                <button onClick={() => setChooser(true)} disabled={remaining <= 0} aria-label="Spend one Order">
                  −
                </button>
                <div class="val" style={{ color: remaining === 0 ? 'var(--muted)' : 'var(--accent)' }}>
                  {remaining}
                </div>
                <button onClick={refundOrder} disabled={active.spent <= 0} aria-label="Refund one Order" style="font-size:1rem">
                  ↺
                </button>
              </div>
            </div>
            <button class="primary big" disabled={remaining <= 0} onClick={() => setChooser(true)}>
              {remaining > 0 ? `Activate Troopers… (${remaining} Order${remaining === 1 ? '' : 's'} left)` : 'No Orders left — go to the States Phase'}
            </button>
            {remaining > 0 && (
              <div class="tiny muted center" style="margin-top:6px">
                Single Trooper (Regular · Irregular · Tactical · Lieutenant), Coordinated Order (1 Order + 1 Command Token) or Fireteam Order
              </div>
            )}
            {remaining > 0 && (
              <>
                <ul class="tips">
                  <li>
                    <b>AROs in group activations:</b> a Coordinated Order or a Fireteam is still one Order. Each eligible reactive Trooper
                    gets one ARO, picks <b>one</b> of the activated Troopers as its target (not necessarily the same one as the others), and
                    only that target rolls Face to Face — the others make Normal Rolls.
                  </li>
                </ul>
                <button class="sm ghost" style="width:100%;margin-bottom:2px" onClick={() => navigate('#/charts/actions')}>
                  Action Categories: Speculative Attack, Templates, Close Combat, Berserk… →
                </button>
              </>
            )}
            {remaining === 0 && (
              <button class="big blue" style="margin-top:8px" onClick={nextPhase}>
                Go to States Phase →
              </button>
            )}
            <div class="card tight counter-card" style="margin-top:10px">
              <div>
                <div style="font-weight:700">Command Tokens · Operational Use</div>
                <div class="tiny muted">
                  In the Active Turn: declare a Coordinated Order; auto pass/fail a Guts Roll; transform an Irregular Order into a
                  Regular Order; ignore Retreat!; reroll a failed Doctor/Engineer WIP; create a Fireteam.
                </div>
              </div>
              <Stepper value={active.tokens} min={0} onChange={(v) => patchPlayer(g.activeIdx, { tokens: v })} label="command tokens" />
            </div>
            <button
              class="sm"
              style="margin-top:8px;width:100%"
              disabled={active.tokens <= 0}
              onClick={() => convertIrregularOrder()}
            >
              1 Command Token: convert an Irregular Order → +1 Order in the pool
            </button>
          </>
        )}

        {(g.phase === 'orders' || g.phase === 'impetuous') && g.log.length > 0 && (
          <>
            <div class="section-label">This game</div>
            <div class="card tight" style="max-height:170px;overflow:auto">
              {g.log.map((l) => (
                <div class="log-item" key={l.id}>
                  <span class="when">
                    R{l.round}·T{l.turn}
                  </span>
                  <span>{l.label}</span>
                </div>
              ))}
            </div>
          </>
        )}

        {g.phase === 'states' && (
          <ul class="tips">
            <li>Check every State or Skill that asks for an end-of-Turn roll (e.g. Stunned, Suppressive Fire, scenario rules). These rolls never generate AROs.</li>
            <li>All Order Tokens still on the table are removed at the end of this phase.</li>
          </ul>
        )}
      </div>

      {g.phase !== 'end' ? (
        <div class="row" style="gap:8px">
          <button style="flex:1" onClick={prevPhase} disabled={phaseIdx === 0 && g.round === 1 && g.activeIdx === 0}>
            ← Back
          </button>
          <button class="primary" style="flex:2" onClick={nextPhase}>
            {g.phase === 'tactical' && 'Next: Impetuous Phase →'}
            {g.phase === 'impetuous' && 'Next: Orders Phase →'}
            {g.phase === 'orders' && 'Next: States Phase →'}
            {g.phase === 'states' && 'Next: End of the Turn →'}
          </button>
        </div>
      ) : (
        <>
          <button class="primary big" onClick={nextPhase}>
            End Turn — {reactive.name} becomes Active Player →
          </button>
          <div class="row" style="margin-top:8px">
            <button style="flex:1" onClick={prevPhase}>
              ← Back
            </button>
            <button
              style="flex:1"
              onClick={() => {
                navigate('#/setup');
              }}
            >
              Pre-game reference
            </button>
          </div>
        </>
      )}

      <div style="margin-top:12px">
        <DiceTray />
      </div>

      {settings && <SettingsSheet onClose={() => setSettings(false)} />}
      {chooser && <ActivationChooser data={data} onClose={() => setChooser(false)} />}
      {g.wizard.open && <Wizard data={data} />}
    </div>
  );
}
