import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  TrendingUp, Target, Clock, ExternalLink, ChevronDown, ChevronUp,
  Megaphone, Settings, DollarSign, Scale, Users, Cpu, Sparkles
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  BusinessStage, 
  BusinessGoal, 
  GrowthRecommendation,
  getPersonalizedRecommendations 
} from "@/lib/data";

const STAGE_OPTIONS: { value: BusinessStage; label: string; desc: string }[] = [
  { value: "idea", label: "Just an Idea", desc: "Still planning" },
  { value: "formation", label: "Forming", desc: "Setting up the business" },
  { value: "launched", label: "Launched", desc: "Up and running" },
  { value: "growing", label: "Growing", desc: "Gaining customers" },
  { value: "scaling", label: "Scaling", desc: "Expanding rapidly" },
];

const GOAL_OPTIONS: { value: BusinessGoal; label: string; icon: typeof TrendingUp }[] = [
  { value: "revenue", label: "Increase Revenue", icon: DollarSign },
  { value: "funding", label: "Get Funding", icon: TrendingUp },
  { value: "team", label: "Build Team", icon: Users },
  { value: "automation", label: "Automate Tasks", icon: Cpu },
  { value: "expansion", label: "Expand Business", icon: Target },
];

const CATEGORY_ICONS: Record<GrowthRecommendation["category"], typeof TrendingUp> = {
  marketing: Megaphone,
  operations: Settings,
  finance: DollarSign,
  legal: Scale,
  team: Users,
  technology: Cpu,
};

const CATEGORY_COLORS: Record<GrowthRecommendation["category"], string> = {
  marketing: "bg-purple-100 text-purple-700 dark:bg-purple-900/50 dark:text-purple-300",
  operations: "bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300",
  finance: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300",
  legal: "bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300",
  team: "bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-300",
  technology: "bg-cyan-100 text-cyan-700 dark:bg-cyan-900/50 dark:text-cyan-300",
};

const PRIORITY_COLORS: Record<GrowthRecommendation["priority"], string> = {
  high: "bg-rose-500",
  medium: "bg-amber-500",
  low: "bg-slate-400",
};

function RecommendationCard({ recommendation, index }: { recommendation: GrowthRecommendation; index: number }) {
  const [expanded, setExpanded] = useState(false);
  const CategoryIcon = CATEGORY_ICONS[recommendation.category];

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.1 }}
    >
      <Card 
        className="border-slate-200 dark:border-slate-700 dark:bg-slate-800/50 hover:shadow-lg transition-all cursor-pointer"
        onClick={() => setExpanded(!expanded)}
        data-testid={`card-recommendation-${recommendation.id}`}
      >
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${CATEGORY_COLORS[recommendation.category]}`}>
                <CategoryIcon className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-lg">{recommendation.title}</CardTitle>
                <div className="flex items-center gap-2 mt-1">
                  <Badge variant="outline" className="text-xs capitalize">
                    {recommendation.category}
                  </Badge>
                  <div className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                    <Clock className="h-3 w-3" />
                    {recommendation.timeframe}
                  </div>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${PRIORITY_COLORS[recommendation.priority]}`} title={`${recommendation.priority} priority`} />
              {expanded ? (
                <ChevronUp className="h-5 w-5 text-slate-400" />
              ) : (
                <ChevronDown className="h-5 w-5 text-slate-400" />
              )}
            </div>
          </div>
          <CardDescription className="mt-2">{recommendation.description}</CardDescription>
        </CardHeader>
        
        <AnimatePresence>
          {expanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <CardContent className="pt-0 border-t border-slate-100 dark:border-slate-700">
                <div className="pt-4 space-y-4">
                  <div>
                    <h4 className="font-semibold text-slate-900 dark:text-white mb-2 text-sm">Action Items:</h4>
                    <ul className="space-y-2">
                      {recommendation.actionItems.map((item, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm text-slate-600 dark:text-slate-400">
                          <div className="w-5 h-5 rounded-full bg-brand-100 dark:bg-brand-900/50 text-brand-600 dark:text-brand-400 flex items-center justify-center text-xs font-medium flex-shrink-0 mt-0.5">
                            {i + 1}
                          </div>
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                  
                  {recommendation.resources.length > 0 && (
                    <div>
                      <h4 className="font-semibold text-slate-900 dark:text-white mb-2 text-sm">Helpful Resources:</h4>
                      <div className="flex flex-wrap gap-2">
                        {recommendation.resources.map((resource, i) => (
                          <a
                            key={i}
                            href={resource.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 rounded-lg text-sm text-slate-700 dark:text-slate-300 transition-colors"
                            onClick={(e) => e.stopPropagation()}
                            data-testid={`link-resource-${recommendation.id}-${i}`}
                          >
                            <ExternalLink className="h-3 w-3" />
                            {resource.name}
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </motion.div>
          )}
        </AnimatePresence>
      </Card>
    </motion.div>
  );
}

export function GrowthRecommendations() {
  const [stage, setStage] = useState<BusinessStage>("formation");
  const [selectedGoals, setSelectedGoals] = useState<BusinessGoal[]>(["revenue"]);
  
  const recommendations = getPersonalizedRecommendations(stage, selectedGoals, 5);

  const toggleGoal = (goal: BusinessGoal) => {
    if (selectedGoals.includes(goal)) {
      if (selectedGoals.length > 1) {
        setSelectedGoals(selectedGoals.filter(g => g !== goal));
      }
    } else {
      setSelectedGoals([...selectedGoals, goal]);
    }
  };

  return (
    <section className="py-24 bg-gradient-to-b from-white to-slate-50 dark:from-slate-900 dark:to-slate-800/50" id="recommendations">
      <div className="container mx-auto px-4">
        <div className="text-center max-w-3xl mx-auto mb-12">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-50 dark:bg-brand-900/30 text-brand-600 dark:text-brand-400 text-sm font-medium mb-4 border border-brand-100 dark:border-brand-800">
            <Sparkles className="h-4 w-4" />
            Personalized for You
          </div>
          <h2 className="text-3xl font-heading font-bold text-slate-900 dark:text-white mb-4">
            Your Business Growth Roadmap
          </h2>
          <p className="text-slate-600 dark:text-slate-400 text-lg">
            Tell us about your business and goals, and we'll recommend the next steps to accelerate your growth.
          </p>
        </div>

        <div className="max-w-4xl mx-auto mb-12">
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-6 shadow-sm">
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-semibold text-slate-900 dark:text-white mb-3">
                  Where is your business right now?
                </label>
                <div className="flex flex-wrap gap-2">
                  {STAGE_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      onClick={() => setStage(option.value)}
                      className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                        stage === option.value
                          ? "bg-brand-600 text-white shadow-md"
                          : "bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600"
                      }`}
                      data-testid={`button-stage-${option.value}`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-900 dark:text-white mb-3">
                  What are your main goals? (Select one or more)
                </label>
                <div className="flex flex-wrap gap-2">
                  {GOAL_OPTIONS.map((option) => {
                    const Icon = option.icon;
                    const isSelected = selectedGoals.includes(option.value);
                    return (
                      <button
                        key={option.value}
                        onClick={() => toggleGoal(option.value)}
                        className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                          isSelected
                            ? "bg-brand-600 text-white shadow-md"
                            : "bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600"
                        }`}
                        data-testid={`button-goal-${option.value}`}
                      >
                        <Icon className="h-4 w-4" />
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="max-w-4xl mx-auto">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-xl font-heading font-bold text-slate-900 dark:text-white">
              Recommended Next Steps
            </h3>
            <Badge variant="outline" className="text-brand-600 dark:text-brand-400 border-brand-200 dark:border-brand-700">
              {recommendations.length} recommendations
            </Badge>
          </div>

          {recommendations.length > 0 ? (
            <div className="space-y-4">
              {recommendations.map((rec, index) => (
                <RecommendationCard key={rec.id} recommendation={rec} index={index} />
              ))}
            </div>
          ) : (
            <div className="text-center py-12 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700">
              <Target className="h-12 w-12 text-slate-300 dark:text-slate-600 mx-auto mb-4" />
              <p className="text-slate-600 dark:text-slate-400">
                No recommendations match your current criteria. Try adjusting your stage or goals.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
