import { createFileRoute } from '@tanstack/react-router';
import CtiReportsPage from '@/pages/cti/cti-reports';

export const Route = createFileRoute('/_authed/cti/reports')({
  component: () => <CtiReportsPage />,
});
