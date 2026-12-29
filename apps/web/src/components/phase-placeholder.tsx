import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface PhasePlaceholderProps {
  title: string;
  description: string;
  phase: string;
}

export function PhasePlaceholder({
  title,
  description,
  phase,
}: PhasePlaceholderProps) {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        <Badge variant="outline">{phase}</Badge>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Scheduled for {phase}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-[var(--muted-foreground)]">
          Phase 1 (Foundation) is active. This section will be implemented in{" "}
          {phase}.
        </CardContent>
      </Card>
    </div>
  );
}
