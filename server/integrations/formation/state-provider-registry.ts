import type { FormationFilingProvider } from "./filing-provider";
import { ManualFormationProvider } from "./providers/manual-provider";

const manualProvider = new ManualFormationProvider();

/**
 * Ordered list of registered providers. State-specific live providers should
 * be inserted before the manual provider so a more specific match wins; the
 * manual provider acts as the honest catch-all.
 */
const providers: FormationFilingProvider[] = [manualProvider];

export function getFormationProviderForState(
  stateAbbr: string,
): FormationFilingProvider {
  const normalized = stateAbbr.toUpperCase();

  return (
    providers.find(
      (provider) =>
        provider.supportedStates.includes(normalized) ||
        provider.supportedStates.includes("*"),
    ) ?? manualProvider
  );
}

export function listFormationProviders(): Array<{
  id: string;
  supportedStates: readonly string[];
  supportsLiveSubmission: boolean;
}> {
  return providers.map((provider) => ({
    id: provider.id,
    supportedStates: provider.supportedStates,
    supportsLiveSubmission: provider.supportsLiveSubmission,
  }));
}
