import type { EventoTimeline, TipoEvento } from '@/lib/types';

interface TimelineProps {
  eventos: EventoTimeline[];
}

type TimelineDate = {
  day: string;
  month: string;
  year: string;
  time: string;
  full: string;
};

const tipoConfig: Record<TipoEvento, { label: string; color: string; bg: string; shape: 'circle' | 'diamond' | 'square' | 'hexagon' }> = {
  'solicitud-info': { label: 'Solicitud', color: '#285E8C', bg: '#DCE9F4', shape: 'square' },
  'recepcion-evidencia': { label: 'Evidencia', color: '#5D449A', bg: '#E7E0F4', shape: 'circle' },
  'registro-evidencia': { label: 'Registro', color: '#0B6A85', bg: '#D6EEF5', shape: 'circle' },
  entrevista: { label: 'Entrevista', color: '#285E8C', bg: '#DCE9F4', shape: 'hexagon' },
  'prueba-aplicada': { label: 'Prueba', color: '#22705A', bg: '#D9EFE7', shape: 'diamond' },
  'observacion-identificada': { label: 'Observación', color: '#7A5A10', bg: '#F6E8C3', shape: 'diamond' },
  'hallazgo-emitido': { label: 'Hallazgo', color: '#B02A18', bg: '#F9DDD6', shape: 'diamond' },
  'respuesta-banco': { label: 'Respuesta', color: '#2B6B45', bg: '#DCEEDF', shape: 'square' },
  'revision-auditor': { label: 'Revisión', color: '#7F5A00', bg: '#FFF1CC', shape: 'hexagon' },
  cierre: { label: 'Cierre', color: '#3B4854', bg: '#E8ECEF', shape: 'hexagon' },
};

function parseTimelineDate(value: string, index: number): TimelineDate {
  const [datePart, explicitTime] = value.split('T');
  const [year = '2026', month = '01', day = '01'] = datePart.split('-');
  const monthIndex = Math.max(0, Number(month) - 1);
  const date = new Date(Number(year), monthIndex, Number(day), 12);
  const derivedMinutes = 8 * 60 + 30 + index * 35;
  const time =
    explicitTime?.slice(0, 5) ??
    `${String(Math.floor((derivedMinutes % (24 * 60)) / 60)).padStart(2, '0')}:${String(derivedMinutes % 60).padStart(2, '0')}`;

  return {
    day: String(Number(day)).padStart(2, '0'),
    month: date.toLocaleString('es', { month: 'short' }).replace('.', ''),
    year,
    time,
    full: `${String(Number(day)).padStart(2, '0')}/${String(Number(month)).padStart(2, '0')}/${year}`,
  };
}

function NodeMark({ tipo, color }: { tipo: TipoEvento; color: string }) {
  const size = 18;
  const shape = tipoConfig[tipo].shape;

  if (shape === 'diamond') {
    return (
      <svg width={size} height={size} viewBox="0 0 18 18" aria-hidden="true">
        <polygon points="9,1.5 16.5,9 9,16.5 1.5,9" fill={color} opacity={0.92} />
      </svg>
    );
  }

  if (shape === 'hexagon') {
    return (
      <svg width={size} height={size} viewBox="0 0 18 18" aria-hidden="true">
        <polygon points="9,1.5 15.5,5.25 15.5,12.75 9,16.5 2.5,12.75 2.5,5.25" fill={color} opacity={0.92} />
      </svg>
    );
  }

  if (shape === 'square') {
    return (
      <svg width={size} height={size} viewBox="0 0 18 18" aria-hidden="true">
        <rect x="3" y="3" width="12" height="12" rx="1.5" fill={color} opacity={0.92} />
      </svg>
    );
  }

  return (
    <svg width={size} height={size} viewBox="0 0 18 18" aria-hidden="true">
      <circle cx="9" cy="9" r="6.5" fill={color} opacity={0.92} />
    </svg>
  );
}

export default function Timeline({ eventos }: TimelineProps) {
  const dates = eventos.map((evento, index) => parseTimelineDate(evento.fecha, index));
  const first = dates[0]?.full ?? 'sin eventos';
  const last = dates.at(-1)?.full ?? 'sin eventos';

  return (
    <section className="relative w-full overflow-hidden border border-rule bg-surface">
      <div
        className="flex flex-wrap items-center justify-between gap-3 border-b border-rule bg-surface px-5 py-3"
      >
        <div>
          <div className="text-xs text-signal">
            Bitácora temporal del expediente
          </div>
          <div className="mt-1 text-sm text-ink-soft">
            {eventos.length} eventos / {first} - {last}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {Object.entries(tipoConfig).slice(0, 5).map(([tipo, cfg]) => (
            <span
              key={tipo}
              className="border px-2 py-1 text-xs"
              style={{
                borderColor: `${cfg.color}55`,
                background: `${cfg.color}12`,
                color: cfg.color,
                }}
            >
              {cfg.label}
            </span>
          ))}
        </div>
      </div>

      <div className="relative w-full overflow-x-auto overflow-y-visible pb-6">
        <div
          className="relative min-w-max px-8 py-8"
        >
          <div
            className="absolute left-8 right-8"
            style={{
              top: '258px',
              height: '2px',
              background: 'var(--color-rule-strong)',
            }}
          />

          <div className="grid auto-cols-[292px] grid-flow-col gap-0">
            {eventos.map((evento, index) => {
              const cfg = tipoConfig[evento.tipo];
              const date = dates[index];
              const isAbove = index % 2 === 0;

              return (
                <article
                  key={evento.id}
                  className="relative grid grid-rows-[166px_38px_68px_38px_188px] justify-items-center"
                >
                  {isAbove && (
                    <TimelineCard evento={evento} color={cfg.color} bg={cfg.bg} label={cfg.label} className="row-start-1 self-end" />
                  )}

                  <TimelineStem color={cfg.color} className="row-start-2" />

                  <div className="relative row-start-3 flex flex-col items-center justify-center gap-1">
                    <DateBadge date={date} color={cfg.color} />
                    <div
                      className="relative flex h-8 w-8 items-center justify-center rounded-full border bg-surface"
                      style={{ borderColor: `${cfg.color}60` }}
                    >
                      <NodeMark tipo={evento.tipo} color={cfg.color} />
                    </div>
                  </div>

                  <TimelineStem color={cfg.color} className="row-start-4" />

                  {!isAbove && (
                    <TimelineCard evento={evento} color={cfg.color} bg={cfg.bg} label={cfg.label} className="row-start-5 self-start" />
                  )}
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

function TimelineCard({
  evento,
  color,
  bg,
  label,
  className,
}: {
  evento: EventoTimeline;
  color: string;
  bg: string;
  label: string;
  className?: string;
}) {
  const links = [
    ...(evento.evidenciasVinculadas ?? []),
    ...(evento.hallazgosVinculados ?? []),
    ...(evento.respuestasVinculadas ?? []),
  ];

  return (
    <div
      className={`w-[252px] rounded-sm border p-3 ${className ?? ''}`}
      style={{
        background: '#fff',
        borderColor: color, borderTopWidth: 4,
      }}
    >
      <div className="mb-2 flex items-start justify-between gap-3">
        <div className="text-xs" style={{ color }}>
          {label}
        </div>
        <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: color }} />
      </div>
      <h3 className="text-sm font-semibold leading-snug text-ink">
        {evento.titulo}
      </h3>
      <p className="mt-2 text-xs leading-relaxed text-ink-muted">
        {evento.descripcion || 'Sin descripción registrada.'}
      </p>
      {links.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {links.map(link => (
            <span
              key={link}
              className="border px-1.5 py-0.5 text-xs"
              style={{
                borderColor: `${color}45`,
                background: bg,
                color,
                }}
            >
              {link}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function TimelineStem({ color, className, }: { color: string; className?: string }) {
  return (
    <div
      className={`h-full w-px ${className ?? ''}`}
      style={{
        background: color,
      }}
    />
  );
}

function DateBadge({ date, color }: { date: TimelineDate; color: string }) {
  return (
    <div
      className="flex min-w-[70px] flex-col items-center rounded-sm border px-2 py-1.5 leading-none"
      style={{
        background: `${color}18`,
        borderColor: `${color}45`,
      }}
    >
      <span className="font-display text-lg font-bold tabular-nums" style={{ color, lineHeight: 1 }}>
        {date.day}
      </span>
      <span className="mt-0.5 text-xs" style={{ color: `${color}D8` }}>
        {date.month} {date.year}
      </span>
      <span className="mt-1 border-t px-1 pt-1 text-xs tabular-nums" style={{ borderColor: `${color}40`, color: '#17212B', }}>
        {date.time}
      </span>
    </div>
  );
}
