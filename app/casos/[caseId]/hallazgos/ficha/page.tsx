import { Suspense } from 'react';
import FindingDetailClient from '@/components/cases/FindingDetailClient';

export const metadata = { title: 'Hallazgo / True Audit' };

interface PageProps {
  params: Promise<{ caseId: string }>;
}

export default async function Page({ params }: PageProps) {
  const { caseId } = await params;
  return (
    <Suspense>
      <FindingDetailClient caseId={caseId} />
    </Suspense>
  );
}
