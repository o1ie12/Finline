import type { Material } from "@/lib/tasks/types";

/**
 * A2 (2026-12-06): the landing's sample question, grouped by job. A pay slip
 * starts a job, and the documents after it (its bill sheet) belong to it. Two
 * or more groups are shown as 工作 A / 工作 B; otherwise one group holds
 * everything. Plain code with no server imports: SampleQuestion is a client
 * component.
 */
export function jobGroups(materials: readonly Material[]): Material[][] {
  const groups: Material[][] = [];
  for (const m of materials) {
    if (m.kind === "payslip" || groups.length === 0) groups.push([m]);
    else groups[groups.length - 1].push(m);
  }
  return groups.length >= 2 && groups.every((g) => g[0].kind === "payslip") ? groups : [materials.slice()];
}
