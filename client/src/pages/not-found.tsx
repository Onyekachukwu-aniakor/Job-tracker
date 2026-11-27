import { Link } from 'react-router';
import { Compass } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/common';

export default function NotFoundPage() {
  return (
    <EmptyState
      icon={Compass}
      title="Page not found"
      description="That page doesn’t exist, or it may have been deleted."
      action={
        <Button asChild>
          <Link to="/">Back to dashboard</Link>
        </Button>
      }
      className="my-auto"
    />
  );
}
