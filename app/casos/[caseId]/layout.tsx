import SiteHeader from '@/components/shell/SiteHeader';
import BarraExpediente from '@/components/shell/BarraExpediente';
import { ConSesion } from '@/components/auth/Acceso';
import CaseDataProvider from '@/components/data/CaseDataProvider';
import { CASOS_DEMO, ES_DEMO } from '@/lib/cliente/modo';

interface CaseLayoutProps {
  children: React.ReactNode;
  params: Promise<{ caseId: string }>;
}

// Con servidor, las páginas de cada expediente se arman la primera vez que alguien las abre.
export function generateStaticParams() {
  return (ES_DEMO ? CASOS_DEMO : []).map(caseId => ({ caseId }));
}

export default async function CaseLayout({ children, params }: CaseLayoutProps) {
  const { caseId } = await params;
  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-paper print:block print:h-auto print:overflow-visible">
      <SiteHeader />
      <ConSesion>
        <CaseDataProvider caseId={caseId}>
          <BarraExpediente />
          <main className="relative min-h-0 min-w-0 flex-1 overflow-auto print:overflow-visible">{children}</main>
        </CaseDataProvider>
      </ConSesion>
    </div>
  );
}
