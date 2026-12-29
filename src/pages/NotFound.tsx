import { Link } from "react-router-dom";

import { EmptyState } from "@/components/states/EmptyState";
import { Button } from "@/components/ui/button";
import { PageContainer } from "@/components/layout/PageContainer";

export default function NotFound() {
  return (
    <PageContainer>
      <EmptyState
        title="Page not found"
        description="The page you are looking for does not exist."
        action={
          <Button asChild>
            <Link to="/">Back to the calendar</Link>
          </Button>
        }
      />
    </PageContainer>
  );
}
