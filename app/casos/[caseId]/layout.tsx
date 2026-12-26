import { notFound } from 'next/navigation';
import SiteHeader from '@/components/shell/SiteHeader';
import CaseSidebar from '@/components/shell/CaseSidebar';
import { casosList, getCasoById } from '@/lib/mock-data';

interface CaseLayoutProps {
  children: React.ReactNode;
  params: Promise<{ caseId: string }>;
}

export function generateStaticParams() {
  return casosList.map(caso => ({ caseId: caso.id }));
}

export default async function CaseLayout({ children, params }: CaseLayoutProps) {
  const { caseId } = await params;
  const caso = getCasoById(caseId);

  if (!caso) notFound();

  return (
      <div className="audit-shell flex min-h-dvh flex-col bg-paper md:h-dvh md:overflow-hidden">
        <SiteHeader compact />
        <div className="flex min-h-0 flex-1 flex-col md:flex-row md:overflow-hidden">
          <CaseSidebar
            caseId={caso.id}
            caseName={caso.banco}
            caseNumber={caso.numero}
          />
          <div className="min-w-0 max-w-full flex-1 md:overflow-auto">
            {children}
          </div>
        </div>
      </div>
  );
}
