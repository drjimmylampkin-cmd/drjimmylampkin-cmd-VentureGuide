import React, { createContext, useContext } from "react";
import type {
  NameSuggestion,
  WizardPartner,
  WizardStateRef,
} from "./wizard-data";

/**
 * Bundle of state, setters, derived values, and helpers shared between
 * the wizard orchestrator (formation-wizard.tsx) and every step
 * component under wizard-steps/. Keeping this as a Context (rather than
 * threading 30+ props through each step) keeps step files focused on
 * the JSX that's unique to them.
 *
 * Each step picks the slice it needs via destructuring; React's stale-
 * closure rules apply normally because state lives in the orchestrator.
 */
export interface WizardContextValue {
  // Core navigation state
  step: number;
  totalSteps: number;
  setStep: (step: number) => void;
  nextStep: () => void;
  prevStep: () => void;
  isNextDisabled: () => boolean;
  getNextButtonLabel: () => string;
  saveProgress: (
    nextStep: number,
    extraData?: Record<string, unknown>,
    completed?: boolean,
  ) => void;

  // Business-name (step 1)
  businessName: string;
  setBusinessName: (value: string) => void;
  nameSuffix: string;
  setNameSuffix: (value: string) => void;
  fullBusinessName: string;
  parseSuffix: (fullName: string) => { baseName: string; suffix: string };
  selectSuggestedName: (fullName: string) => void;

  // AI name generator
  nameGenIndustry: string;
  setNameGenIndustry: (value: string) => void;
  nameGenKeywords: string;
  setNameGenKeywords: (value: string) => void;
  nameGenLoading: boolean;
  nameGenResults: NameSuggestion[];
  nameGenError: string | null;
  showNameGen: boolean;
  setShowNameGen: (value: boolean) => void;
  generateNames: () => Promise<void>;

  // State selection (step 3)
  selectedState: WizardStateRef | null;
  setSelectedState: (value: WizardStateRef | null) => void;

  // Address (step 4)
  addressType: string;
  setAddressType: (value: string) => void;
  showVirtualOffices: boolean;
  setShowVirtualOffices: (value: boolean) => void;
  showRegisteredAgents: boolean;
  setShowRegisteredAgents: (value: boolean) => void;
  step4Partners: WizardPartner[] | undefined;

  // NAICS (step 5)
  naicsCode: string;
  setNaicsCode: (value: string) => void;

  // EIN (step 6)
  einConfirmed: boolean;
  setEinConfirmed: (value: boolean) => void;

  // Email (step 7)
  emailProvider: string;
  setEmailProvider: (value: string) => void;
  step7Partners: WizardPartner[] | undefined;

  // Website (step 8)
  websiteBuilder: string;
  setWebsiteBuilder: (value: string) => void;
  showPhoneProviders: boolean;
  setShowPhoneProviders: (value: boolean) => void;
  step8Partners: WizardPartner[] | undefined;

  // Directory (step 9)
  directoryListed: boolean;
  setDirectoryListed: (value: boolean) => void;
  directoryFilter: string;
  setDirectoryFilter: (value: string) => void;

  // Bank (step 10)
  bankSelected: string;
  setBankSelected: (value: string) => void;
  step10Partners: WizardPartner[] | undefined;
}

const WizardContext = createContext<WizardContextValue | null>(null);

export function WizardProvider({
  value,
  children,
}: {
  value: WizardContextValue;
  children: React.ReactNode;
}) {
  return (
    <WizardContext.Provider value={value}>{children}</WizardContext.Provider>
  );
}

export function useWizard(): WizardContextValue {
  const ctx = useContext(WizardContext);
  if (!ctx) {
    throw new Error("useWizard must be used inside <WizardProvider>");
  }
  return ctx;
}
