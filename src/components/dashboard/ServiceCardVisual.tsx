import {
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  Camera,
  GraduationCap,
  Handshake,
  HeartHandshake,
  Megaphone,
  PartyPopper,
  Scissors,
  ShieldCheck,
  Sparkles,
  Truck,
  UtensilsCrossed,
  Wrench,
  type LucideIcon,
} from "lucide-react";

type ServiceCardVisualProps = {
  serviceName: string;
};

type VisualPreset = {
  icon: LucideIcon;
  eyebrow: string;
  gradient: string;
};

const FALLBACK_PRESET: VisualPreset = {
  icon: BriefcaseBusiness,
  eyebrow: "Professional service",
  gradient: "from-violet-600 via-indigo-600 to-blue-600",
};

const VISUAL_PRESETS: Array<{
  keywords: string[];
  preset: VisualPreset;
}> = [
  {
    keywords: ["wedding", "bridal"],
    preset: {
      icon: HeartHandshake,
      eyebrow: "Wedding service",
      gradient: "from-pink-500 via-rose-500 to-orange-400",
    },
  },
  {
    keywords: ["event", "planning", "planner"],
    preset: {
      icon: CalendarDays,
      eyebrow: "Event service",
      gradient: "from-violet-600 via-fuchsia-600 to-pink-500",
    },
  },
  {
    keywords: ["coordination", "coordinator"],
    preset: {
      icon: Handshake,
      eyebrow: "Coordination service",
      gradient: "from-indigo-600 via-blue-600 to-cyan-500",
    },
  },
  {
    keywords: ["corporate", "business", "conference"],
    preset: {
      icon: Building2,
      eyebrow: "Corporate service",
      gradient: "from-slate-700 via-slate-800 to-slate-900",
    },
  },
  {
    keywords: ["supplier", "vendor", "sourcing", "procurement"],
    preset: {
      icon: Truck,
      eyebrow: "Supplier support",
      gradient: "from-amber-500 via-orange-500 to-red-500",
    },
  },
  {
    keywords: ["party", "celebration", "birthday"],
    preset: {
      icon: PartyPopper,
      eyebrow: "Celebration service",
      gradient: "from-fuchsia-600 via-pink-500 to-amber-400",
    },
  },
  {
    keywords: ["marketing", "promotion", "campaign", "branding"],
    preset: {
      icon: Megaphone,
      eyebrow: "Marketing service",
      gradient: "from-sky-500 via-cyan-500 to-teal-500",
    },
  },
  {
    keywords: ["training", "coaching", "teaching", "course", "education"],
    preset: {
      icon: GraduationCap,
      eyebrow: "Training service",
      gradient: "from-emerald-500 via-green-500 to-lime-500",
    },
  },
  {
    keywords: ["photo", "video", "media", "content", "camera"],
    preset: {
      icon: Camera,
      eyebrow: "Creative service",
      gradient: "from-purple-600 via-violet-600 to-indigo-600",
    },
  },
  {
    keywords: ["catering", "food", "chef", "meal"],
    preset: {
      icon: UtensilsCrossed,
      eyebrow: "Food service",
      gradient: "from-orange-500 via-amber-500 to-yellow-400",
    },
  },
  {
    keywords: ["repair", "installation", "fix", "maintenance"],
    preset: {
      icon: Wrench,
      eyebrow: "Technical service",
      gradient: "from-zinc-700 via-neutral-800 to-slate-900",
    },
  },
  {
    keywords: ["security", "compliance", "protection", "screening"],
    preset: {
      icon: ShieldCheck,
      eyebrow: "Trusted service",
      gradient: "from-emerald-600 via-teal-600 to-cyan-600",
    },
  },
  {
    keywords: ["beauty", "hair", "makeup", "styling", "salon"],
    preset: {
      icon: Scissors,
      eyebrow: "Beauty service",
      gradient: "from-rose-500 via-pink-500 to-fuchsia-500",
    },
  },
];

const getVisualPreset = (serviceName: string): VisualPreset => {
  const normalized = serviceName.toLowerCase();

  for (const item of VISUAL_PRESETS) {
    if (item.keywords.some((keyword) => normalized.includes(keyword))) {
      return item.preset;
    }
  }

  return FALLBACK_PRESET;
};

const ServiceCardVisual = ({
  serviceName,
}: ServiceCardVisualProps) => {
  const preset = getVisualPreset(serviceName);
  const Icon = preset.icon;

  return (
    <div
      className={`relative h-44 overflow-hidden bg-gradient-to-br ${preset.gradient}`}
    >
      <div className="absolute inset-0 opacity-20 bg-[radial-gradient(circle_at_top_left,white,transparent_35%)]" />
      <div className="absolute -top-8 -right-8 h-28 w-28 rounded-full bg-white/15 blur-sm" />
      <div className="absolute -bottom-10 -left-10 h-32 w-32 rounded-full bg-black/10 blur-md" />

      <div className="relative flex h-full flex-col justify-between p-5">
        <div className="flex items-start justify-between">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/15 px-3 py-1 text-xs font-medium text-white/90 backdrop-blur-sm">
            <Sparkles className="h-3.5 w-3.5" />
            {preset.eyebrow}
          </div>

    
        </div>

        <div className="space-y-3">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/20 shadow-lg ring-1 ring-white/25 backdrop-blur-sm">
            <Icon className="h-7 w-7 text-white" />
          </div>

         <div>
  <p className="text-sm font-medium text-white/85">
    Service overview
  </p>
</div>
        </div>
      </div>
    </div>
  );
};

export default ServiceCardVisual;