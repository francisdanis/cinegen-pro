import { useState } from "react";
import { motion } from "framer-motion";
import { Clock, Filter, Play, Search, User } from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface Template {
  id: string;
  name: string;
  category: string;
  duration: number;
  thumbnail: string;
  gender: string;
  bodyType: string;
  featured: boolean;
}

const mockTemplates: Template[] = [
  {
    id: "1",
    name: "Business Presenter",
    category: "Corporate",
    duration: 30,
    thumbnail: "https://images.unsplash.com/photo-1560250097-0b93528c311a?w=400&h=300&fit=crop",
    gender: "male",
    bodyType: "average",
    featured: true,
  },
  {
    id: "2",
    name: "News Anchor",
    category: "Media",
    duration: 45,
    thumbnail: "https://images.unsplash.com/photo-1551836022-d5d88e9218df?w=400&h=300&fit=crop",
    gender: "female",
    bodyType: "slim",
    featured: true,
  },
  {
    id: "3",
    name: "Product Demo",
    category: "Marketing",
    duration: 60,
    thumbnail: "https://images.unsplash.com/photo-1556740758-90de374c12ad?w=400&h=300&fit=crop",
    gender: "male",
    bodyType: "athletic",
    featured: false,
  },
  {
    id: "4",
    name: "Tutorial Guide",
    category: "Education",
    duration: 90,
    thumbnail: "https://images.unsplash.com/photo-1524178232363-1fb2b075b655?w=400&h=300&fit=crop",
    gender: "female",
    bodyType: "average",
    featured: false,
  },
  {
    id: "5",
    name: "Brand Ambassador",
    category: "Marketing",
    duration: 25,
    thumbnail: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&h=300&fit=crop",
    gender: "female",
    bodyType: "slim",
    featured: true,
  },
  {
    id: "6",
    name: "Podcast Host",
    category: "Media",
    duration: 120,
    thumbnail: "https://images.unsplash.com/photo-1589903308904-1010c2294adc?w=400&h=300&fit=crop",
    gender: "male",
    bodyType: "average",
    featured: false,
  },
];

interface TemplatesProps {
  onSelectTemplate?: (template: Template) => void;
}

export const Templates = ({ onSelectTemplate }: TemplatesProps) => {
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [genderFilter, setGenderFilter] = useState<string>("all");

  const filteredTemplates = mockTemplates.filter((template) => {
    const matchesSearch = template.name.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = categoryFilter === "all" || template.category === categoryFilter;
    const matchesGender = genderFilter === "all" || template.gender === genderFilter;
    return matchesSearch && matchesCategory && matchesGender;
  });

  const formatDurationDisplay = (seconds: number) => {
    if (seconds >= 60) {
      const mins = Math.floor(seconds / 60);
      const secs = seconds % 60;
      return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
    }
    return `${seconds}s`;
  };

  const categories = [...new Set(mockTemplates.map((t) => t.category))];

  return (
    <div className="p-8 space-y-8">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <h1 className="text-3xl font-bold text-foreground">Templates</h1>
        <p className="text-muted-foreground mt-1">Premium video templates for every use case</p>
      </motion.div>

      {/* Filters */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="flex flex-wrap gap-4"
      >
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search templates..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10 bg-muted border-border"
          />
        </div>
        
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="w-[180px] bg-muted border-border">
            <Filter className="w-4 h-4 mr-2" />
            <SelectValue placeholder="Category" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {categories.map((cat) => (
              <SelectItem key={cat} value={cat}>{cat}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={genderFilter} onValueChange={setGenderFilter}>
          <SelectTrigger className="w-[150px] bg-muted border-border">
            <User className="w-4 h-4 mr-2" />
            <SelectValue placeholder="Gender" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="male">Male</SelectItem>
            <SelectItem value="female">Female</SelectItem>
          </SelectContent>
        </Select>
      </motion.div>

      {/* Featured Section */}
      {categoryFilter === "all" && genderFilter === "all" && !search && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="space-y-4"
        >
          <h2 className="text-xl font-semibold text-foreground flex items-center gap-2">
            <span className="text-gradient-accent">★</span> Featured Templates
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {filteredTemplates
              .filter((t) => t.featured)
              .slice(0, 3)
              .map((template, index) => (
                <motion.div
                  key={template.id}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.3 + index * 0.1 }}
                >
                  <TemplateCard
                    template={template}
                    onSelect={onSelectTemplate}
                    featured
                  />
                </motion.div>
              ))}
          </div>
        </motion.div>
      )}

      {/* All Templates */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="space-y-4"
      >
        <h2 className="text-xl font-semibold text-foreground">
          {categoryFilter !== "all" ? categoryFilter : "All"} Templates
          <span className="text-sm font-normal text-muted-foreground ml-2">
            ({filteredTemplates.length})
          </span>
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filteredTemplates.map((template, index) => (
            <motion.div
              key={template.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 + index * 0.05 }}
            >
              <TemplateCard template={template} onSelect={onSelectTemplate} />
            </motion.div>
          ))}
        </div>
      </motion.div>

      {/* Empty State */}
      {filteredTemplates.length === 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-center py-16"
        >
          <p className="text-muted-foreground">No templates match your filters.</p>
          <Button
            variant="ghost"
            onClick={() => {
              setSearch("");
              setCategoryFilter("all");
              setGenderFilter("all");
            }}
            className="mt-4"
          >
            Clear Filters
          </Button>
        </motion.div>
      )}
    </div>
  );
};

interface TemplateCardProps {
  template: Template;
  onSelect?: (template: Template) => void;
  featured?: boolean;
}

const TemplateCard = ({ template, onSelect, featured }: TemplateCardProps) => {
  const formatDuration = (seconds: number) => {
    if (seconds >= 60) {
      const mins = Math.floor(seconds / 60);
      const secs = seconds % 60;
      return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
    }
    return `${seconds}s`;
  };

  return (
    <GlassCard
      hover
      onClick={() => onSelect?.(template)}
      className={featured ? "border-accent/30" : ""}
    >
      {/* Thumbnail */}
      <div className="relative aspect-video rounded-lg overflow-hidden mb-4 group">
        <img
          src={template.thumbnail}
          alt={template.name}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
          <div className="w-12 h-12 rounded-full bg-primary/90 flex items-center justify-center">
            <Play className="w-5 h-5 text-primary-foreground ml-0.5" />
          </div>
        </div>
        
        {/* Duration Badge */}
        <div className="absolute bottom-2 right-2 px-2 py-1 rounded-md bg-black/70 backdrop-blur-sm flex items-center gap-1">
          <Clock className="w-3 h-3 text-amber-400" />
          <span className="text-xs font-medium text-white">
            {formatDuration(template.duration)}
          </span>
        </div>

        {featured && (
          <div className="absolute top-2 left-2 px-2 py-1 rounded-md bg-accent text-accent-foreground text-xs font-medium">
            Featured
          </div>
        )}
      </div>

      {/* Info */}
      <h3 className="font-semibold text-foreground mb-1">{template.name}</h3>
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground">{template.category}</span>
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded bg-muted text-muted-foreground text-xs">
            {template.gender}
          </span>
        </div>
      </div>
    </GlassCard>
  );
};
