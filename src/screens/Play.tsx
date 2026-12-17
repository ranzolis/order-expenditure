import { useEffect, useRef, useState } from 'preact/hooks';
import type { Data, TurnCheck } from '../lib/types';
import { navigate } from '../lib/router';
import {
  addRoll,
  clearDice,
  closeWizard,
  finishOrder,
  newGame,
  nextPhase,
  patchPlayer,
  prevPhase,
  refundOrder,
  setGame,
  setPhase,
  spendOrder,
  startGame,
  toggleCheck,
  updateWizard,
  useGame,
  type GameState,
  type PlayerState,
} from '../lib/store';
import { PagePill } from '../components/RuleText';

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
// Order wizard
// ---------------------------------------------------------------------------

function Wizard({ data }: { data: Data }) {
  const g = useGame();
  const steps = data.content.order.steps;
  const step = Math.min(Math.max(g.wizard.step, 0), steps.length - 1);
  const s = steps[step];
  const aro = data.content.order.aro;
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    containerRef.current?.scrollTo({ top: 0 });
  }, [step]);

  const go = (n: number) => {
    const clamped = Math.min(steps.length - 1, Math.max(0, n));
    const enteringAroCheck = (clamped === 1 || clamped === 3) && clamped !== step;
    updateWizard({ step: clamped, ...(enteringAroCheck ? { aroDeclared: false } : {}) });
  };

  const isLast = step === steps.length - 1;
  const showAro = s.owner === 'reactive';
  const total = Math.max(g.players[g.activeIdx].orders, g.players[g.activeIdx].spent);
  const remaining = total - g.players[g.activeIdx].spent;

  return (
    <div class="modal-back" role="dialog" aria-modal="true" aria-label="Order Expenditure Sequence">
      <div class="sheet wizard-sheet" style="max-width:640px">
        <div class="sheet-head">
          <div class="row spread" style="margin-bottom:4px">
            <div>
              <div class="tiny muted" style="letter-spacing:0.08em;text-transform:uppercase;font-weight:700">
                Order Expenditure Sequence
              </div>
              <div class="small muted">
                {g.players[g.activeIdx].name} · Round {g.round} · {remaining} Order{remaining === 1 ? '' : 's'} left
              </div>
            </div>
            <button class="ghost icon" onClick={closeWizard} aria-label="Close order wizard (Order stays spent)">
              ✕
            </button>
          </div>
          <div class="step-dots" style="margin-top:10px">
            {steps.map((x, i) => (
              <span key={x.id} class={i === step ? 'on' : i < step ? 'done' : ''} />
            ))}
          </div>
        </div>

        <div class="sheet-body" ref={containerRef}>
        <div class="wizard-step" key={step}>
          <div class="row wrap" style="gap:8px;margin-bottom:8px">
            <span class={`owner-tag owner-${s.owner}`} style="margin-bottom:0">
              {s.owner === 'active' ? '▶ Active Player' : s.owner === 'reactive' ? '◀ Reactive Player' : '◆ Both players'}
            </span>
            <PagePill page={s.page} />
            <span class="pill">Step {s.code} of 5</span>
          </div>
          <h2 style="font-size:1.3rem">
            {s.code}. {s.title}
          </h2>
          <p style="margin:6px 0 0">{s.text}</p>

          {s.substeps?.map((sub) => (
            <div class="substep" key={sub.code}>
              <div style="font-weight:700;margin-bottom:2px">
                <span class="code">{sub.code}</span>
                {sub.title}
              </div>
              <div class="small" style="color:#cfd8e3">{sub.text}</div>
            </div>
          ))}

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
              <button
                class={`big ${g.wizard.aroDeclared ? 'blue' : 'primary'}`}
                style="margin-top:12px"
                onClick={() => updateWizard({ aroDeclared: !g.wizard.aroDeclared })}
              >
                {g.wizard.aroDeclared ? '✓ Reactive AROs declared' : 'Reactive Player: declare AROs (tap when done)'}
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
          {step === 0 && (
            <button
              class="ghost sm"
              style="margin-top:8px;width:100%;color:var(--muted)"
              onClick={() => {
                refundOrder();
                closeWizard();
              }}
            >
              Cancel activation (refund the Order)
            </button>
          )}
          {step === 1 && (
            <div class="tiny muted center" style="margin-top:8px">
              AROs are simultaneous with the Active Trooper's Skills — resolve everything together in step 5.
            </div>
          )}
        </div>
        </div>

        <div class="sheet-foot">
          <button style="flex:1" disabled={step === 0} onClick={() => go(step - 1)}>
            ← Back
          </button>
          {isLast ? (
            <button class="primary" style="flex:2" onClick={() => finishOrder()}>
              Finish Order ✓
            </button>
          ) : (
            <button class="primary" style="flex:2" onClick={() => go(step + 1)}>
              Next: {steps[step + 1].code}. {steps[step + 1].title.replace("Reactive Player's AROs (second check)", 'AROs (2nd check)')} →
            </button>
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
                <div class="tiny muted">Executive Use happens now; Tactical Use during the Orders Phase</div>
              </div>
              <Stepper value={active.tokens} min={0} onChange={(v) => patchPlayer(g.activeIdx, { tokens: v })} label="command tokens" />
            </div>
            <ul class="tips">
              <li>Undepleted Troopers with Tactical Awareness add a Tactical Order each; an active Lieutenant adds the Lieutenant Special Order.</li>
              <li>Tactical Use of a Command Token: spend 1 token during the Orders Phase to gain 1 additional Regular Order in a Combat Group. Use − on the pool if you spend it.</li>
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
                <button onClick={spendOrder} disabled={remaining <= 0} aria-label="Spend one Order">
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
            <button class="primary big" disabled={remaining <= 0} onClick={spendOrder}>
              {remaining > 0 ? `Spend Order — activate a Trooper (${remaining} left)` : 'No Orders left — go to the States Phase'}
            </button>
            {remaining === 0 && (
              <button class="big blue" style="margin-top:8px" onClick={nextPhase}>
                Go to States Phase →
              </button>
            )}
            <div class="card tight counter-card" style="margin-top:10px">
              <div>
                <div style="font-weight:700">Command Tokens</div>
                <div class="tiny muted">
                  Tactical Use: 1 token → 1 extra Regular Order (lower the pool with − if you spend one)
                </div>
              </div>
              <Stepper value={active.tokens} min={0} onChange={(v) => patchPlayer(g.activeIdx, { tokens: v })} label="command tokens" />
            </div>
            {g.log.length > 0 && (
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
      {g.wizard.open && <Wizard data={data} />}
    </div>
  );
}
