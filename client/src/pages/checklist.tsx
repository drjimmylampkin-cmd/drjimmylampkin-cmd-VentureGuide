import { useState, useEffect } from "react";
import { Link } from "wouter";
import { Layout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { motion } from "framer-motion";
import {
  Shield, DollarSign, Settings, TrendingUp,
  Clock, ExternalLink, CheckCircle2, Lock,
  Sparkles, Crown, Filter, ChevronDown, ChevronUp, Lightbulb,
} from "lucide-react";
import {
  CHECKLIST_ITEMS,
  CHECKLIST_CATEGORIES,
  type ChecklistItem,
} from "@/lib/checklist-data";
import { useSubscription } from "@/lib/useSubscription";

const STORAGE_KEY = "ventureguide_checklist_progress";

const CATEGORY_ICONS = {
  legal: Shield,
  financial: DollarSign,
  operations: Settings,
  growth: TrendingUp,
} as const;

const PRIORITY_STYLES = {
  high: "bg-red-50 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-300 dark:border-red-800",
  medium: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800",
  low: "bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-700 dark:text-slate-400 dark:border-slate-600",
} as const;

function getCompletedItems(): Set<string> {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) return new Set(JSON.parse(stored));
  } catch {}
  return new Set();
}

function saveCompletedItems(items: Set<string>) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(items)));
}

export default function Checklist() {
  const [completedItems, setCompletedItems] = useState<Set<string>>(() => getCompletedItems());
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set());
  const { isPro } = useSubscription();

  useEffect(() => {
    saveCompletedItems(completedItems);
  }, [completedItems]);

  const toggleItem = (id: string) => {
    setCompletedItems((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleExpand = (id: string) => {
    setExpandedItems((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const FREE_LIMIT = 10;
  const freeItems = CHECKLIST_ITEMS.slice(0, FREE_LIMIT);
  const proItems = CHECKLIST_ITEMS.slice(FREE_LIMIT);

  const filteredFreeItems = activeCategory
    ? freeItems.filter((item) => item.category === activeCategory)
    : freeItems;
  const filteredProItems = activeCategory
    ? proItems.filter((item) => item.category === activeCategory)
    : proItems;

  const accessibleItems = isPro ? CHECKLIST_ITEMS : freeItems;
  const totalAccessible = accessibleItems.length;
  const completedCount = accessibleItems.filter((item) => completedItems.has(item.id)).length;
  const progressPercent = totalAccessible > 0 ? Math.round((completedCount / totalAccessible) * 100) : 0;

  const categoryCounts = Object.keys(CHECKLIST_CATEGORIES).map((cat) => {
    const items = CHECKLIST_ITEMS.filter((item) => item.category === cat);
    const done = items.filter((item) => completedItems.has(item.id)).length;
    return { category: cat, total: items.length, done };
  });

  return (
    <Layout>
      <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white dark:from-slate-900 dark:to-slate-950">
        <div className="container mx-auto px-4 py-16 max-w-4xl">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <div className="mb-2">
              <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/50 dark:text-emerald-300 dark:border-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                Post-Formation
              </Badge>
            </div>
            <h1 className="text-3xl md:text-4xl font-heading font-bold text-slate-900 dark:text-white mb-3">
              Post-Formation Checklist
            </h1>
            <p className="text-lg text-slate-600 dark:text-slate-400 mb-8 max-w-2xl">
              Your business is formed — now set it up for success. Complete these essential steps to protect, fund, and grow your new venture.
            </p>

            <Card className="mb-8 border-slate-200 dark:border-slate-700 dark:bg-slate-800/50">
              <CardContent className="pt-6">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    Your Progress
                  </span>
                  <span className="text-sm font-bold text-brand-600 dark:text-brand-400">
                    {completedCount} / {totalAccessible} completed
                  </span>
                </div>
                <Progress value={progressPercent} className="h-3 mb-4" />
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {categoryCounts.map(({ category, total, done }) => {
                    const cat = CHECKLIST_CATEGORIES[category as keyof typeof CHECKLIST_CATEGORIES];
                    const Icon = CATEGORY_ICONS[category as keyof typeof CATEGORY_ICONS];
                    const isActive = activeCategory === category;
                    return (
                      <button
                        key={category}
                        onClick={() => setActiveCategory(isActive ? null : category)}
                        className={`flex items-center gap-2 p-3 rounded-xl border text-left transition-all ${
                          isActive
                            ? "border-brand-500 bg-brand-50 dark:bg-brand-900/30 dark:border-brand-600"
                            : "border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 bg-white dark:bg-slate-800"
                        }`}
                      >
                        <Icon className={`h-4 w-4 flex-shrink-0 ${isActive ? "text-brand-600 dark:text-brand-400" : "text-slate-400"}`} />
                        <div>
                          <p className="text-xs font-semibold text-slate-900 dark:text-white leading-tight">{cat.label}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">{done}/{total}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
                {activeCategory && (
                  <button
                    onClick={() => setActiveCategory(null)}
                    className="mt-3 text-xs text-brand-600 dark:text-brand-400 hover:text-brand-700 flex items-center gap-1"
                  >
                    <Filter className="h-3 w-3" /> Clear filter
                  </button>
                )}
              </CardContent>
            </Card>

            <div className="space-y-3">
              {filteredFreeItems.map((item, index) => (
                <ChecklistItemCard
                  key={item.id}
                  item={item}
                  index={index}
                  completed={completedItems.has(item.id)}
                  expanded={expandedItems.has(item.id)}
                  onToggle={() => toggleItem(item.id)}
                  onExpand={() => toggleExpand(item.id)}
                  locked={false}
                  showAiTips={isPro}
                />
              ))}
            </div>

            {filteredProItems.length > 0 && (
              <div className="mt-10">
                <div className="flex items-center gap-3 mb-4">
                  <div className="flex items-center gap-2 px-3 py-1.5 bg-brand-50 dark:bg-brand-900/30 border border-brand-200 dark:border-brand-700 rounded-full">
                    <Crown className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                    <span className="text-sm font-semibold text-brand-700 dark:text-brand-300">Pro</span>
                  </div>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    {isPro
                      ? `${proItems.length} additional Pro items unlocked`
                      : `Unlock ${proItems.length} additional items with AI-powered guidance`}
                  </p>
                </div>

                <div className="space-y-3">
                  {filteredProItems.map((item, index) => (
                    <ChecklistItemCard
                      key={item.id}
                      item={item}
                      index={freeItems.length + index}
                      completed={completedItems.has(item.id)}
                      expanded={expandedItems.has(item.id)}
                      onToggle={() => isPro ? toggleItem(item.id) : undefined}
                      onExpand={() => toggleExpand(item.id)}
                      locked={!isPro}
                      showAiTips={isPro}
                    />
                  ))}
                </div>

                {!isPro && (
                  <Card className="mt-6 border-brand-200 dark:border-brand-700 bg-gradient-to-br from-brand-50 to-white dark:from-brand-900/30 dark:to-slate-900">
                    <CardContent className="pt-6 text-center">
                      <Crown className="h-8 w-8 text-brand-600 dark:text-brand-400 mx-auto mb-3" />
                      <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
                        Unlock the Full Checklist
                      </h3>
                      <p className="text-sm text-slate-600 dark:text-slate-400 mb-4 max-w-md mx-auto">
                        Pro members get all {CHECKLIST_ITEMS.length} checklist items plus AI-powered tips and guidance for every step.
                      </p>
                      <Link href="/pricing">
                        <Button className="bg-brand-600 hover:bg-brand-700">
                          <Sparkles className="h-4 w-4 mr-2" />
                          Upgrade to Pro — $9.99/mo
                        </Button>
                      </Link>
                    </CardContent>
                  </Card>
                )}
              </div>
            )}
          </motion.div>
        </div>
      </div>
    </Layout>
  );
}

function ChecklistItemCard({
  item,
  index,
  completed,
  expanded,
  onToggle,
  onExpand,
  locked,
  showAiTips,
}: {
  item: ChecklistItem;
  index: number;
  completed: boolean;
  expanded: boolean;
  onToggle: () => void;
  onExpand: () => void;
  locked: boolean;
  showAiTips: boolean;
}) {
  const Icon = CATEGORY_ICONS[item.category];
  const catInfo = CHECKLIST_CATEGORIES[item.category];

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: Math.min(index * 0.05, 0.5) }}
    >
      <Card className={`border transition-all ${
        locked ? "opacity-75 border-slate-200 dark:border-slate-700" :
        completed ? "border-emerald-200 bg-emerald-50/30 dark:border-emerald-800 dark:bg-emerald-900/10" : "border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600"
      } dark:bg-slate-800/50`}>
        <CardContent className="py-4 px-5">
          <div className="flex items-start gap-3">
            {locked ? (
              <div className="mt-0.5 w-5 h-5 rounded border border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-700 flex items-center justify-center flex-shrink-0">
                <Lock className="h-3 w-3 text-slate-400" />
              </div>
            ) : (
              <Checkbox
                checked={completed}
                onCheckedChange={onToggle}
                className="mt-0.5 flex-shrink-0"
              />
            )}

            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <button
                  onClick={onExpand}
                  className="text-left flex-1"
                >
                  <h3 className={`font-semibold text-sm leading-snug ${
                    completed ? "line-through text-slate-400 dark:text-slate-500" : "text-slate-900 dark:text-white"
                  }`}>
                    {item.title}
                  </h3>
                </button>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <Badge variant="outline" className={`text-[10px] px-1.5 py-0 ${PRIORITY_STYLES[item.priority]}`}>
                    {item.priority}
                  </Badge>
                  <button onClick={onExpand} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300">
                    {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-3 mt-1.5">
                <span className="flex items-center gap-1 text-[11px] text-slate-400">
                  <Icon className="h-3 w-3" />
                  {catInfo.label}
                </span>
                <span className="flex items-center gap-1 text-[11px] text-slate-400">
                  <Clock className="h-3 w-3" />
                  {item.estimatedTime}
                </span>
              </div>

              {expanded && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="mt-3 space-y-3"
                >
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {item.description}
                  </p>

                  {item.aiTip && showAiTips && (
                    <div className="bg-brand-50 dark:bg-brand-900/30 border border-brand-100 dark:border-brand-800 rounded-lg p-3">
                      <div className="flex items-start gap-2">
                        <Lightbulb className="h-4 w-4 text-brand-600 dark:text-brand-400 flex-shrink-0 mt-0.5" />
                        <div>
                          <p className="text-xs font-semibold text-brand-700 dark:text-brand-300 mb-1">AI Tip</p>
                          <p className="text-xs text-brand-600 dark:text-brand-400 leading-relaxed">{item.aiTip}</p>
                        </div>
                      </div>
                    </div>
                  )}

                  {item.aiTip && !showAiTips && (
                    <div className="bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg p-3 flex items-center gap-2">
                      <Lock className="h-4 w-4 text-slate-400" />
                      <p className="text-xs text-slate-500 dark:text-slate-400">AI tip available for Pro members</p>
                    </div>
                  )}

                  {item.resourceLinks.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {item.resourceLinks.map((link) => (
                        <a
                          key={link.url}
                          href={link.url}
                          target={link.url.startsWith("/") ? undefined : "_blank"}
                          rel={link.url.startsWith("/") ? undefined : "noopener noreferrer"}
                          className="inline-flex items-center gap-1 text-xs text-brand-600 dark:text-brand-400 hover:text-brand-700 bg-brand-50 dark:bg-brand-900/30 hover:bg-brand-100 dark:hover:bg-brand-900/50 px-2.5 py-1 rounded-full transition-colors"
                        >
                          <ExternalLink className="h-3 w-3" />
                          {link.label}
                        </a>
                      ))}
                    </div>
                  )}
                </motion.div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
