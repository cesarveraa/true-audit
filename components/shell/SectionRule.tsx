/** Título de una parte de la página, con su línea. */
export default function SectionRule({ label, className = '' }: { label?: string; number?: string | number; className?: string }) {
  if (!label) return <hr className={`my-6 border-rule ${className}`} />;
  return <h2 className={`mb-3 mt-8 border-b border-rule-strong pb-1.5 text-base font-semibold text-ink ${className}`}>{label}</h2>;
}
