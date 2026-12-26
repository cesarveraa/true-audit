import CuentaClient from '@/components/auth/CuentaClient';
import { ConSesion } from '@/components/auth/Acceso';
import SiteHeader from '@/components/shell/SiteHeader';

export const metadata = { title: 'Tu cuenta / True Audit' };

export default function Page() {
  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <SiteHeader />
      <ConSesion><CuentaClient /></ConSesion>
    </div>
  );
}
