import { Suspense } from 'react';
import FindingDefenseClient from '@/components/cases/FindingDefenseClient';

export const metadata = { title: 'Defensa del hallazgo / True Audit' };

interface PageProps {
  params: Promise<{ caseId: string }>;
}

export default async function Page({ params }: PageProps) {
  const { caseId } = await params;
  return (
    <Suspense>
      <FindingDefenseClient caseId={caseId} />
    </Suspense>
  );
}
