import React, { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Search, Filter, X, Calendar, MapPin, Tag } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function SearchFilterBar({ onSearch, onFilterChange, activeFilters }) {
  const [searchTerm, setSearchTerm] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState({
    eventType: "all",
    category: "all",
    dateRange: "all",
    location: "all"
  });

  const handleSearchChange = (value) => {
    setSearchTerm(value);
    onSearch(value);
  };

  const handleFilterChange = (key, value) => {
    const newFilters = { ...filters, [key]: value };
    setFilters(newFilters);
    onFilterChange(newFilters);
  };

  const clearAllFilters = () => {
    const resetFilters = {
      eventType: "all",
      category: "all",
      dateRange: "all",
      location: "all"
    };
    setFilters(resetFilters);
    setSearchTerm("");
    onSearch("");
    onFilterChange(resetFilters);
  };

  const activeFilterCount = Object.values(filters).filter(v => v !== "all").length + (searchTerm ? 1 : 0);

  return (
    <div className="space-y-3">
      {/* Search Bar */}
      <Card className="bg-gradient-to-br from-[#3210FC]/20 to-transparent border-white/[0.08] p-4">
        <div className="flex gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[#727CFF]" />
            <Input
              value={searchTerm}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Search events by name, description, speaker..."
              className="pl-10 bg-white/[0.05] border-white/[0.08] text-white placeholder:text-white/25/50"
            />
          </div>
          <Button
            onClick={() => setShowFilters(!showFilters)}
            variant="outline"
            className={`
              border-white/[0.08] text-[#727CFF] hover:bg-white/[0.04]
              ${showFilters ? 'bg-white/[0.05]' : ''}
            `}
          >
            <Filter className="w-4 h-4 mr-2" />
            Filters
            {activeFilterCount > 0 && (
              <Badge className="ml-2 bg-[#3210FC] text-white px-2">
                {activeFilterCount}
              </Badge>
            )}
          </Button>
        </div>

        {/* Active Filters Display */}
        {activeFilterCount > 0 && (
          <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t border-white/[0.08]">
            {searchTerm && (
              <Badge variant="outline" className="border-[#3210FC] text-[#727CFF]">
                Search: "{searchTerm}"
                <X 
                  className="w-3 h-3 ml-1 cursor-pointer" 
                  onClick={() => handleSearchChange("")}
                />
              </Badge>
            )}
            {filters.eventType !== "all" && (
              <Badge variant="outline" className="border-blue-500 text-blue-400">
                Type: {filters.eventType}
                <X 
                  className="w-3 h-3 ml-1 cursor-pointer" 
                  onClick={() => handleFilterChange("eventType", "all")}
                />
              </Badge>
            )}
            {filters.category !== "all" && (
              <Badge variant="outline" className="border-purple-500 text-purple-400">
                Category: {filters.category}
                <X 
                  className="w-3 h-3 ml-1 cursor-pointer" 
                  onClick={() => handleFilterChange("category", "all")}
                />
              </Badge>
            )}
            {filters.dateRange !== "all" && (
              <Badge variant="outline" className="border-green-500 text-green-400">
                Date: {filters.dateRange}
                <X 
                  className="w-3 h-3 ml-1 cursor-pointer" 
                  onClick={() => handleFilterChange("dateRange", "all")}
                />
              </Badge>
            )}
            <Button
              size="sm"
              variant="ghost"
              onClick={clearAllFilters}
              className="text-red-400 hover:text-red-300 h-6 px-2"
            >
              Clear All
            </Button>
          </div>
        )}
      </Card>

      {/* Advanced Filters Panel */}
      <AnimatePresence>
        {showFilters && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
          >
            <Card className="bg-gradient-to-br from-[#3210FC]/20 to-transparent border-white/[0.08] p-4">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-sm text-[#727CFF] mb-2 flex items-center gap-2">
                    <Tag className="w-4 h-4" />
                    Event Type
                  </label>
                  <Select value={filters.eventType} onValueChange={(val) => handleFilterChange("eventType", val)}>
                    <SelectTrigger className="bg-white/[0.05] border-white/[0.08] text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Types</SelectItem>
                      <SelectItem value="district_house">District House</SelectItem>
                      <SelectItem value="marquee">Marquee</SelectItem>
                      <SelectItem value="online">Online</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="block text-sm text-[#727CFF] mb-2 flex items-center gap-2">
                    <Tag className="w-4 h-4" />
                    Category
                  </label>
                  <Select value={filters.category} onValueChange={(val) => handleFilterChange("category", val)}>
                    <SelectTrigger className="bg-white/[0.05] border-white/[0.08] text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Categories</SelectItem>
                      <SelectItem value="interview">Interview</SelectItem>
                      <SelectItem value="roundtable">Roundtable</SelectItem>
                      <SelectItem value="screening">Screening</SelectItem>
                      <SelectItem value="workshop">Workshop</SelectItem>
                      <SelectItem value="panel">Panel</SelectItem>
                      <SelectItem value="experience">Experience</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="block text-sm text-[#727CFF] mb-2 flex items-center gap-2">
                    <Calendar className="w-4 h-4" />
                    Date Range
                  </label>
                  <Select value={filters.dateRange} onValueChange={(val) => handleFilterChange("dateRange", val)}>
                    <SelectTrigger className="bg-white/[0.05] border-white/[0.08] text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Dates</SelectItem>
                      <SelectItem value="today">Today</SelectItem>
                      <SelectItem value="tomorrow">Tomorrow</SelectItem>
                      <SelectItem value="this_week">This Week</SelectItem>
                      <SelectItem value="next_week">Next Week</SelectItem>
                      <SelectItem value="this_month">This Month</SelectItem>
                      <SelectItem value="past">Past Events</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="block text-sm text-[#727CFF] mb-2 flex items-center gap-2">
                    <MapPin className="w-4 h-4" />
                    Location
                  </label>
                  <Select value={filters.location} onValueChange={(val) => handleFilterChange("location", val)}>
                    <SelectTrigger className="bg-white/[0.05] border-white/[0.08] text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Locations</SelectItem>
                      <SelectItem value="district_house">The District House</SelectItem>
                      <SelectItem value="other">Other Venue</SelectItem>
                      <SelectItem value="online">Online</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}