import type { FormationFilingProvider } from "../filing-provider";
import type {
  FormationFilingRequest,
  FormationFilingResult,
} from "../types";

/**
 * Default provider for jurisdictions without a wired live filing integration.
 *
 * It does not pretend to file with the state. It validates the package and
 * routes it to the human review queue by returning `requires_manual_review`
 * with explicit provenance, so the platform never claims a filing that did
 * not happen.
 */
export class ManualFormationProvider implements FormationFilingProvider {
  readonly id = "manual-review";
  readonly supportedStates = ["*"] as const;
  readonly supportsLiveSubmission = false;

  async validate(request: FormationFilingRequest): Promise<void> {
    if (!request.legalName.trim()) {
      throw new Error("Legal business name is required.");
    }

    if (!request.stateAbbr.match(/^[A-Z]{2}$/)) {
      throw new Error("State abbreviation must be a two-letter uppercase code.");
    }
  }

  async submit(request: FormationFilingRequest): Promise<FormationFilingResult> {
    await this.validate(request);

    return {
      provider: this.id,
      status: "requires_manual_review",
      warnings: [
        "No live state filing provider is configured for this jurisdiction. The package is ready for human filing review.",
      ],
      rawResponse: {
        packageId: request.packageId,
        stateAbbr: request.stateAbbr,
        entityType: request.entityType,
      },
    };
  }

  async getStatus(): Promise<FormationFilingResult> {
    return {
      provider: this.id,
      status: "requires_manual_review",
      warnings: [
        "Manual provider does not support remote filing status checks.",
      ],
    };
  }
}
