// Дашборд: карточка, список полос на общей шкале, план/факт, структура суммы.
import { cx, nbsp, Icon, LegendSwatch, fmt } from './core.jsx';
import { Status } from './diagrams.jsx';

const SERIES = (i) => `var(--chart-${(i % 6) + 1})`;
const num = (v) => (typeof v === 'number' ? v : parseFloat(String(v).replace(/\s/g, '').replace(',', '.')) || 0);

/* ---------- Card: карточка с шапкой ---------- */
// tone: outline (белая с рамкой line, по умолчанию) · tint · info · warning · danger · success
// emphasis — обводка brand у одной фокусной карточки слайда (остальные — поясняющие)
export function Card({ tone = 'outline', emphasis = false, icon, overline, title, meta, children, className, style }) {
  return (
    <section className={cx('wt-card', 'wt-card-' + tone, emphasis && 'wt-card-emphasis', className)} style={style}>
      {title || meta || icon || overline ? (
        <header className="wt-card-head">
          {icon ? <span className="wt-card-icon"><Icon name={icon} size={36} /></span> : null}
          {overline ? (
            <div className="wt-card-titles"><span className="wt-card-overline">{overline}</span>{title ? <h3 className="wt-card-title">{nbsp(title)}</h3> : null}</div>
          ) : title ? <h3 className="wt-card-title">{nbsp(title)}</h3> : null}
          {meta ? <span className="wt-card-meta">{meta}</span> : null}
        </header>
      ) : null}
      {children}
    </section>
  );
}

/* ---------- MeterList: строки «подпись — полоса — значение» на общей шкале ---------- */
// По умолчанию первая строка — база (chart-other), дальше серии chart-1…; своё — через color.
export function MeterList({ items = [], max, layout = 'split', valueHeader, base = true, layers, legend = true, format = (v) => fmt(v), className, style }) {
  if (layers) return <LayeredMeters items={items} layers={layers} max={max} format={format} legend={legend} inline={layout === 'inline'} className={className} style={style} />;
  const m = max || Math.max(...items.map((it) => num(it.value)), 1);
  const colorOf = (it, i) => it.color || (base ? (i === 0 ? 'var(--chart-other)' : SERIES(i - 1)) : SERIES(i));
  return (
    <div className={cx('wt-meter', 'wt-meter-' + layout, className)} style={style}>
      {valueHeader ? <div className="wt-meter-header">{valueHeader}</div> : null}
      {items.map((it, i) => {
        const v = num(it.value);
        const p = Math.max(0, Math.min(100, (v / m) * 100));
        const shown = it.display ?? format(it.value);
        return (
          <div className="wt-meter-row" key={i}>
            <div className="wt-meter-label">{it.label}</div>
            <div className="wt-meter-track" role="meter" aria-valuenow={v} aria-valuemin={0} aria-valuemax={m} aria-label={`${it.label}: ${shown}`}>
              <div className="wt-meter-fill" style={{ width: p + '%', background: colorOf(it, i) }} />
            </div>
            <div className="wt-meter-value">{shown}</div>
            {it.caption ? <div className="wt-meter-caption">{it.caption}</div> : null}
          </div>
        );
      })}
    </div>
  );
}

/* ---------- PlanFactCard: выполнение плана ---------- */
// Процент всегда факт/план. better: 'higher' (выручка, прибыль) или 'lower' (затраты) — определяет статус.
export function planFactStatus(pct, better = 'higher') {
  if (better === 'lower') return pct <= 100 ? { status: 'ok', label: 'В бюджете' } : { status: 'blocked', label: 'Перерасход' };
  if (pct >= 100) return { status: 'ok', label: 'План выполнен' };
  if (pct >= 95) return { status: 'risk', label: 'Близко к плану' };
  return { status: 'blocked', label: 'Ниже плана' };
}

export function PlanFactCard({ title, unit, plan, fact, rows = [], better = 'higher', status, statusLabel, percent, labels = { plan: 'План', fact: 'Факт' }, format = (v) => fmt(v, { digits: 1, minDigits: 1 }), tone = 'outline', icon, className, style }) {
  const pct = percent ?? (num(fact) / num(plan)) * 100;
  const auto = planFactStatus(pct, better);
  const items = [
    { label: labels.plan, value: plan },
    { label: labels.fact, value: fact },
    ...rows,
  ];
  return (
    <Card tone={tone} className={cx('wt-pf', className)} style={style}>
      <div className="wt-pf-result">
        {icon ? <span className="wt-pf-icon"><Icon name={icon} size={36} /></span> : null}
        <span className="wt-pf-pct">{fmt(pct, { digits: 0 })}<span className="wt-pf-pct-unit">%</span></span>
        <Status status={status || auto.status} label={statusLabel || (status ? undefined : auto.label)} variant="text" />
      </div>
      <div className="wt-pf-label">
        <h3 className="wt-pf-title">{title}</h3>
        {unit ? <span className="wt-pf-unit">{unit}</span> : null}
      </div>
      <MeterList items={items} format={format} />
    </Card>
  );
}

/* ---------- BreakdownBar: из чего складывается одна сумма ---------- */
export function BreakdownBar({ items = [], total, totalLabel = 'Итого', format = (v) => fmt(v, { digits: 1, minDigits: 1 }), showShare = true, height = 40, title, className, style }) {
  const sum = items.reduce((a, it) => a + num(it.value), 0) || 1;
  const t = total ?? sum;
  return (
    <figure className={cx('wt-breakdown', className)} style={style} aria-label={title}>
      <div className="wt-breakdown-bar" style={{ height }} role="img" aria-label={items.map((it) => `${it.label}: ${format(it.value)}`).join('; ')}>
        {items.map((it, i) => (
          <span key={i} style={{ flexGrow: num(it.value), background: it.color || SERIES(i) }} title={`${it.label}: ${format(it.value)}`} />
        ))}
      </div>
      <div className={cx('wt-breakdown-legend', !showShare && 'wt-breakdown-noshare')}>
        {items.map((it, i) => (
          <div className="wt-breakdown-row" key={i}>
            <LegendSwatch color={it.color || SERIES(i)} label={it.label} />
            {showShare ? <span className="wt-breakdown-share">{fmt((num(it.value) / sum) * 100, { digits: 0 })}%</span> : null}
            <span className="wt-breakdown-value">{format(it.value)}</span>
          </div>
        ))}
        {totalLabel ? (
          <div className="wt-breakdown-row wt-breakdown-total">
            <span className="wt-breakdown-label">{totalLabel}</span>
            <span className="wt-breakdown-value">{format(t)}</span>
          </div>
        ) : null}
      </div>
    </figure>
  );
}

/* ---------- FactList: паспорт — иконка, подпись, значение ---------- */
export function FactList({ items = [], layout = 'row', className, style }) {
  return (
    <div className={cx('wt-facts', 'wt-facts-' + layout, className)} style={style}>
      {items.map((it, i) => (
        <div className="wt-fact" key={i}>
          {it.icon ? <span className="wt-fact-icon"><Icon name={it.icon} size={32} /></span> : null}
          <div>
            <div className="wt-fact-label">{it.label}</div>
            <div className="wt-fact-value">{it.value}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------- MeterList layers: вложенные полосы на одной дорожке ---------- */
// layers=[{ label, color? }] — от большего к меньшему («План ⊃ Факт ⊃ Оплачено»), item.values — в том же порядке.
const LAYER_COLOR = (i) => (i === 0 ? 'var(--chart-other)' : SERIES(i - 1));
function LayeredMeters({ items, layers, max, format, legend, inline, className, style }) {
  const m = max || Math.max(...items.flatMap((it) => (it.values || []).map(num)), 1);
  const colorOf = (i) => layers[i].color || LAYER_COLOR(i);
  const pct = (v) => Math.max(0, Math.min(100, (num(v) / m) * 100));
  const cols = { gridTemplateColumns: inline ? `max-content minmax(120px, 1fr) repeat(${layers.length}, minmax(96px, max-content))` : `minmax(0, 1fr) repeat(${layers.length}, minmax(120px, max-content))` };
  return (
    <div className={cx('wt-meter', 'wt-meter-layers', inline && 'wt-meter-linline', className)} style={style}>
      {legend ? (
        <div className="wt-meter-lrow wt-meter-lhead" style={cols}>
          <span />{inline ? <span /> : null}
          {layers.map((l, i) => <LegendSwatch key={i} color={colorOf(i)} label={l.label} />)}
        </div>
      ) : null}
      {items.map((it, ri) => {
        const vals = it.values || [];
        const label = `${it.label}: ` + layers.map((l, i) => `${l.label} ${format(vals[i])}`).join(', ');
        const track = (
          <div className="wt-meter-track wt-meter-ltrack" role="img" aria-label={label}>
            {layers.map((_, i) => <div key={i} className="wt-meter-fill" style={{ width: pct(vals[i]) + '%', background: colorOf(i) }} />)}
          </div>
        );
        if (inline) return (
          <div key={ri} className={cx('wt-meter-lgroup', 'wt-meter-lrow', it.highlight && 'wt-meter-hl')} style={cols}>
            <div className="wt-meter-label">{it.label}</div>
            {track}
            {layers.map((_, i) => <div key={i} className="wt-meter-value">{format(vals[i])}</div>)}
          </div>
        );
        return (
          <div key={ri} className={cx('wt-meter-lgroup', it.highlight && 'wt-meter-hl')}>
            <div className="wt-meter-lrow" style={cols}>
              <div className="wt-meter-label">{it.label}</div>
              {layers.map((_, i) => <div key={i} className="wt-meter-value">{format(vals[i])}</div>)}
            </div>
            {track}
          </div>
        );
      })}
    </div>
  );
}

/* ---------- PlanFactPeriods: план и факт по периодам ---------- */
// Ряд «Факт» над столбцами, «План» под осью; подпись ряда — один раз слева. Выделенный период — подложкой.
export function PlanFactPeriods({ periods = [], plan = [], fact = [], highlight, labels = { plan: 'План', fact: 'Факт' }, format = (v) => fmt(v), trend = true, height = 160, max, title, className, style }) {
  const n = periods.length;
  const hl = highlight === undefined ? n - 1 : highlight;
  const m = max || Math.max(...plan.map(num), ...fact.map(num), 1);
  const h = (v) => Math.max(0, Math.min(100, (num(v) / m) * 100));
  const cell = (i, row, cls) => ({ className: cx('wt-pfp-cell', cls, i === hl && 'wt-pfp-hl'), style: { gridColumn: i + 2, gridRow: row } });
  const pt = (i) => ({ x: ((i + 0.5) / n) * 100 + '%', y: 100 - h(fact[i]) + '%' });
  const aria = (title ? title + '. ' : '') + periods.map((p, i) => `${p}: ${labels.fact.toLowerCase()} ${format(fact[i])}, ${labels.plan.toLowerCase()} ${format(plan[i])}`).join('; ');
  return (
    <div className={cx('wt-pfp', className)} style={{ gridTemplateColumns: `max-content repeat(${n}, minmax(0, 1fr))`, '--wt-pfp-h': height + 'px', ...style }} role="group" aria-label={aria}>
      <div className="wt-pfp-key wt-pfp-key-fact" style={{ gridRow: 1 }}>{labels.fact}</div>
      {fact.map((v, i) => <div key={'f' + i} {...cell(i, 1, 'wt-pfp-fact')}>{format(v)}</div>)}
      {periods.map((_, i) => (
        <div key={'b' + i} {...cell(i, 2, 'wt-pfp-bars')} aria-hidden="true">
          <span className="wt-pfp-bar wt-pfp-bar-plan" style={{ height: h(plan[i]) + '%' }} />
          <span className="wt-pfp-bar wt-pfp-bar-fact" style={{ height: h(fact[i]) + '%' }} />
        </div>
      ))}
      {trend && n > 1 ? (
        <svg className="wt-pfp-trend" style={{ gridColumn: `2 / span ${n}`, gridRow: 2 }} aria-hidden="true">
          <g transform="translate(20 0)">
            {fact.slice(1).map((_, i) => { const a = pt(i), b = pt(i + 1); return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />; })}
          </g>
        </svg>
      ) : null}
      {periods.map((p, i) => <div key={'p' + i} {...cell(i, 3, 'wt-pfp-period')}>{p}</div>)}
      <div className="wt-pfp-key wt-pfp-key-plan" style={{ gridRow: 4 }}>{labels.plan}</div>
      {plan.map((v, i) => <div key={'l' + i} {...cell(i, 4, 'wt-pfp-plan')}>{format(v)}</div>)}
    </div>
  );
}

/* ---------- PlanFactMatrix: категории × периоды, в ячейке пара полос план/факт ---------- */
// scale: 'shared' — одна шкала на всю таблицу; 'row' — своя у каждой строки (малые категории видны), тогда нужна сноска.
export function PlanFactMatrix({ periods = [], rows = [], scale = 'shared', highlight, labels = { plan: 'План', fact: 'Факт' }, format = (v) => fmt(v, { digits: 2, minDigits: 2 }), categoryHeader = '', note, className, style }) {
  const n = periods.length;
  const hl = highlight === undefined ? n - 1 : highlight;
  const all = Math.max(...rows.flatMap((r) => [...r.plan, ...r.fact].map(num)), 1);
  const w = (v, r) => { const x = num(v); if (x <= 0) return '0'; const m = scale === 'row' ? Math.max(...[...r.plan, ...r.fact].map(num), 1) : all; return `max(6px, ${(x / m) * 100}%)`; };
  const foot = note === undefined ? (scale === 'row' ? 'Длины полос сравнимы внутри строки, между строками — нет' : null) : note;
  return (
    <figure className={cx('wt-pfm', className)} style={style}>
      <table>
        <thead>
          <tr>
            <th scope="col">{categoryHeader}</th>
            {periods.map((p, i) => <th key={i} scope="col" className={i === hl ? 'wt-pfm-hl' : ''}>{p}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, ri) => (
            <tr key={ri}>
              <th scope="row">{r.label}</th>
              {periods.map((p, i) => (
                <td key={i} className={i === hl ? 'wt-pfm-hl' : ''} aria-label={`${r.label}, ${p}: ${labels.plan.toLowerCase()} ${format(r.plan[i])}, ${labels.fact.toLowerCase()} ${format(r.fact[i])}`}>
                  <div className="wt-pfm-pair">
                    <span className="wt-pfm-track"><span className="wt-pfm-bar wt-pfm-plan" style={{ width: w(r.plan[i], r) }} /></span>
                    <span className="wt-pfm-v wt-pfm-v-plan">{format(r.plan[i])}</span>
                    <span className="wt-pfm-track"><span className="wt-pfm-bar wt-pfm-fact" style={{ width: w(r.fact[i], r) }} /></span>
                    <span className="wt-pfm-v wt-pfm-v-fact">{format(r.fact[i])}</span>
                  </div>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {foot ? <figcaption className="wt-pfm-note">{foot}</figcaption> : null}
    </figure>
  );
}
