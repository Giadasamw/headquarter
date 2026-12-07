import { defineTool } from "eve/tools";
import { z } from "zod";
// Import relativo verso la lib dell'app (non l'alias @/): è la stessa convenzione di
// agent/channels/eve.ts, che importa da "../../lib/hq-auth". Il build di eve non si
// appoggia all'alias @/ per i file fuori da agent/.
import { listProjectsForOverview, PHASE_LABELS, STATE_LABELS } from "../../lib/design-outreach";

export default defineTool({
  description:
    "Read-only. Returns the Design Outreach overview from the Studio. For each project it gives the company name, the current phase (Italian label), the state (Italian label), and whether the project is waiting for Giada's review (needs_attention). It also returns the list of just the projects waiting for Giada's review (company and phase). Use it in the morning briefing to warn Giada about projects that need her review. This tool only reads; it never writes anything.",
  inputSchema: z.object({}),
  async execute() {
    const projects = await listProjectsForOverview();
    return {
      projects: projects.map((project) => ({
        company: project.contact_name,
        phase: PHASE_LABELS[project.phase],
        state: STATE_LABELS[project.state],
        needs_attention: project.needsAttention,
      })),
      needs_attention: projects
        .filter((project) => project.needsAttention)
        .map((project) => ({ company: project.contact_name, phase: PHASE_LABELS[project.phase] })),
    };
  },
});
