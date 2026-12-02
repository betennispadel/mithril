import { createFileRoute } from '@tanstack/react-router';
import ProtegoPage from '@/modules/admin/pages/protego';

export const Route = createFileRoute('/admin/protego')({
  component: ProtegoPage,
});
