import type { FormationFilingRequest, FormationFilingResult } from "./types";

/**
 * Contract every state filing provider must satisfy. Providers translate a
 * normalized FormationFilingRequest into whatever the downstream system
 * (a Secretary of State API, a registered-agent partner, or a human queue)
 * requires, and report an honest status back to the caller.
 */
export interface FormationFilingProvider {
  readonly id: string;
  readonly supportedStates: readonly string[];
  readonly supportsLiveSubmission: boolean;

  validate(request: FormationFilingRequest): Promise<void>;

  submit(request: FormationFilingRequest): Promise<FormationFilingResult>;

  getStatus(externalFilingId: string): Promise<FormationFilingResult>;
}
