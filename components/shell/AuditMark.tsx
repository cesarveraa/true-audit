/** La marca: un visto bueno apoyado sobre el doble subrayado con el que se cierra una suma revisada. */
export default function AuditMark({ tam = 30 }: { tam?: number }) {
  return (
    <svg width={tam} height={tam} viewBox="0 0 32 32" aria-hidden="true" className="shrink-0">
      <rect width="32" height="32" rx="3" fill="#00A6D6" />
      <path d="M8 12.5l5.5 6L24.5 6" fill="none" stroke="#000" strokeWidth="3.6" />
      <path d="M6 23h20M6 27h20" stroke="#000" strokeWidth="1.8" />
    </svg>
  );
}
