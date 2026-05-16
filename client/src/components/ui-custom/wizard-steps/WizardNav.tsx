import { ArrowLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

interface WizardNavProps {
  step: number;
  totalSteps: number;
  nextLabel: string;
  nextDisabled: boolean;
  onPrev: () => void;
  onNext: () => void;
}

export function WizardNav({
  step,
  totalSteps,
  nextLabel,
  nextDisabled,
  onPrev,
  onNext,
}: WizardNavProps) {
  return (
    <div className="fixed bottom-0 left-0 right-0 bg-slate-900 backdrop-blur-sm border-t border-slate-700 z-50 shadow-[0_-4px_12px_rgba(0,0,0,0.15)]">
      <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
        <Button
          variant="outline"
          onClick={onPrev}
          className="px-6 border-slate-600 text-white hover:bg-slate-800 bg-transparent!"
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          {step === 1 ? "Home" : "Back"}
        </Button>
        <span className="text-sm text-slate-300 font-medium hidden sm:block">
          Step {step} of {totalSteps}
        </span>
        <Button
          onClick={onNext}
          disabled={nextDisabled}
          className="px-6 bg-brand-600! hover:bg-brand-700! text-white! disabled:bg-slate-300! disabled:text-slate-500! disabled:opacity-100!"
        >
          {nextLabel}
          <ChevronRight className="h-4 w-4 ml-2" />
        </Button>
      </div>
    </div>
  );
}
