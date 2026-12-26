import Image from 'next/image';
import logo from '@/public/logo.png';

interface AuditMarkProps {
  compact?: boolean;
  className?: string;
}

export default function AuditMark({ compact = false, className = '' }: AuditMarkProps) {
  const size = compact ? 44 : 52;

  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center border border-signal/55 bg-[#0A0E14] overflow-hidden ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <Image 
        src={logo} 
        alt="" 
        width={size} 
        height={size} 
        className="object-cover scale-[1.55]"
      />
    </span>
  );
}
