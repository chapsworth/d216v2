
import React, { useState } from "react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { supabase } from "@/api/supabaseClient";
import { useAuth } from "@/lib/AuthContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Calendar, PlayCircle, Users, BookOpen, ArrowRight, Sparkles, ChevronLeft, ChevronRight, Edit, MapPin, Clock, ShoppingBag, Heart, Store, Ticket, ExternalLink } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { format } from "date-fns";
import ImageUpload from "../components/shared/ImageUpload";
import { toast } from "sonner";

export default function Home() {
  const [videoIndex, setVideoIndex] = useState(0);
  const [showHeroEditor, setShowHeroEditor] = useState(false);
  const [heroImageUrl, setHeroImageUrl] = useState("");
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const { user } = useAuth();

  const { data: heroSettings } = useQuery({
    queryKey: ['hero-background'],
    queryFn: async () => {
      const { data: settings } = await supabase.from('app_settings').select('*').eq('setting_key', 'hero_background');
      return settings?.[0] || null;
    },
    initialData: null,
  });

  const updateHeroMutation = useMutation({
    mutationFn: async (imageUrl) => {
      if (heroSettings) {
        const { data } = await supabase.from('app_settings').update({ setting_value: imageUrl }).eq('id', heroSettings.id).select().single();
        return data;
      } else {
        const { data } = await supabase.from('app_settings').insert({
          setting_key: 'hero_background',
          setting_value: imageUrl,
          description: 'Homepage hero background image'
        }).select().single();
        return data;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['hero-background'] });
      setShowHeroEditor(false);
      toast.success('Hero background updated!');
    },
    onError: (error) => {
      toast.error(`Failed to update hero background: ${error.message}`);
    }
  });

  const defaultHeroImage = "/images/hero-default.png";
  const currentHeroImage = heroSettings?.setting_value || defaultHeroImage;

  const { data: upcomingEvents } = useQuery({
    queryKey: ['upcoming-events'],
    queryFn: async () => {
      const { data: events } = await supabase.from('events').select('*').order('date', { ascending: false }).limit(3);
      return (events || []).filter(e => new Date(e.date) >= new Date());
    },
    initialData: [],
  });

  const { data: pastMarqueeEvents } = useQuery({
    queryKey: ['past-marquee-events'],
    queryFn: async () => {
      const { data: events } = await supabase.from('events').select('*').order('date', { ascending: false }).limit(10);
      return (events || []).filter(e => 
        new Date(e.date) < new Date() && 
        e.event_type === 'marquee'
      );
    },
    initialData: [],
  });

  const { data: recentVideos } = useQuery({
    queryKey: ['recent-videos'],
    queryFn: async () => {
      const { data } = await supabase.from('videos').select('*').order('created_date', { ascending: false }).limit(6);
      return data || [];
    },
    initialData: [],
  });

  const { data: latestArticles } = useQuery({
    queryKey: ['latest-articles'],
    queryFn: async () => {
      const { data } = await supabase.from('articles').select('*').order('published_date', { ascending: false }).limit(3);
      return data || [];
    },
    initialData: [],
  });

  const { data: plans } = useQuery({
    queryKey: ['membership-plans'],
    queryFn: async () => {
      const { data } = await supabase.from('subscription_plans').select('*').order('sort_order', { ascending: true });
      return data || [];
    },
    initialData: [],
  });

  const GALLERY_IMAGES = [
    { src: "/images/gallery-stage.jpg", alt: "Live on Stage" },
    { src: "/images/gallery-panel.jpg", alt: "Panel Discussion" },
    { src: "/images/gallery-crowd.jpg", alt: "Community Gathering" },
    { src: "/images/gallery-venue.jpg", alt: "The District House" },
    { src: "/images/gallery-speaker.jpg", alt: "Featured Speaker" },
    { src: "/images/gallery-women-panel.jpg", alt: "Women's Panel" },
    { src: "/images/gallery-outdoor.jpg", alt: "Outdoor Event" },
    { src: "/images/gallery-launch.jpg", alt: "Launch Party" },
  ];

  const TIER_COLORS = {
    Online: '#3210FC',
    TDH: '#22c55e',
    Marquee: '#eab308',
    Business: '#f97316',
  };

  const QUICK_ACTIONS = [
    { label: "Events", icon: Calendar, url: createPageUrl("Events") },
    { label: "Community", icon: Users, url: createPageUrl("Community") },
    { label: "Videos", icon: PlayCircle, url: createPageUrl("Videos") },
    { label: "Memberships", icon: Ticket, url: createPageUrl("Memberships") },
    { label: "Shop", icon: ShoppingBag, url: createPageUrl("Shop") },
    { label: "Concierge", icon: Heart, url: createPageUrl("Concierge") },
  ];

  const handlePrevVideo = () => {
    setVideoIndex((prev) => (prev === 0 ? recentVideos.length - 1 : prev - 1));
  };

  const handleNextVideo = () => {
    setVideoIndex((prev) => (prev === recentVideos.length - 1 ? 0 : prev + 1));
  };

  const isAdmin = user?.role === 'admin';

  return (
    <div className="d216-page-bottom">
      {/* ==================== HERO SECTION ==================== */}
      <div className="relative min-h-[100svh] flex flex-col items-center justify-center px-4 overflow-hidden -mt-[72px]" style={{ paddingTop: 'max(72px, env(safe-area-inset-top, 0px) + 72px)', paddingBottom: '4rem' }}>
        {/* Admin Edit Button */}
        {isAdmin && (
          <Button
            onClick={() => { setHeroImageUrl(currentHeroImage); setShowHeroEditor(true); }}
            className="absolute top-24 right-6 z-20 bg-white/10 backdrop-blur-md hover:bg-white/20 text-white border border-white/20 rounded-xl"
            size="sm"
          >
            <Edit className="w-4 h-4 mr-2" />
            Edit Background
          </Button>
        )}

        {/* Background Image with modern overlay */}
        <div className="absolute inset-0">
          <img src={currentHeroImage} alt="Community" className="w-full h-full object-cover" />
          <div className="absolute inset-0" style={{
            background: 'linear-gradient(180deg, rgba(15,10,46,0.6) 0%, rgba(15,10,46,0.4) 40%, rgba(15,10,46,0.8) 80%, rgba(15,10,46,1) 100%)'
          }} />
        </div>

        {/* Mercury-style animated gradient orbs */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute top-1/4 left-1/4 w-[300px] h-[300px] md:w-[500px] md:h-[500px] rounded-full opacity-[0.12]"
            style={{ 
              background: 'radial-gradient(circle, #3210FC 0%, #727CFF 40%, transparent 70%)',
              animation: 'mercury-float 20s ease-in-out infinite',
              filter: 'blur(60px)'
            }} 
          />
          <div className="absolute bottom-1/3 right-1/4 w-[250px] h-[250px] md:w-[400px] md:h-[400px] rounded-full opacity-[0.10]"
            style={{ 
              background: 'radial-gradient(circle, #727CFF 0%, #a78bfa 40%, transparent 70%)',
              animation: 'mercury-float-alt 25s ease-in-out infinite',
              filter: 'blur(50px)'
            }} 
          />
          <div className="absolute top-1/2 right-1/3 w-[200px] h-[200px] md:w-[300px] md:h-[300px] rounded-full opacity-[0.08]"
            style={{ 
              background: 'radial-gradient(circle, #a855f7 0%, #3210FC 50%, transparent 70%)',
              animation: 'mercury-float 18s ease-in-out infinite reverse',
              filter: 'blur(40px)'
            }} 
          />
        </div>

        {/* Hero Content */}
        <div className="relative z-10 w-full max-w-5xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          >
            <h1 className="d216-heading text-5xl sm:text-6xl md:text-7xl lg:text-8xl font-bold text-white mb-8 leading-[1.05] px-2">
              A Membership Driven Psychedelic Social Club for Thinkers, Creators & Trailblazers.
            </h1>
            
            <p className="text-lg sm:text-xl md:text-2xl text-white/80 mb-14 leading-relaxed max-w-3xl mx-auto px-4 font-light">
              Join our community dedicated to connection, healing, learning, and expanding consciousness through art, music, cannabis, and psychedelics.
            </p>
            
            <Link to={createPageUrl("Memberships")}>
              <button className="d216-btn-primary text-white text-lg px-12 py-5 rounded-full font-semibold tracking-wide inline-flex items-center gap-3 group">
                BECOME A MEMBER
                <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </button>
            </Link>
          </motion.div>
        </div>

        {/* Scroll indicator */}
        <motion.div 
          className="absolute bottom-8 left-1/2 -translate-x-1/2"
          animate={{ y: [0, 8, 0] }}
          transition={{ duration: 2, repeat: Infinity }}
        >
          <div className="w-6 h-10 border-2 border-white/20 rounded-full flex justify-center pt-2">
            <div className="w-1 h-2.5 bg-white/40 rounded-full" />
          </div>
        </motion.div>
      </div>

      {/* Hero Background Editor Modal */}
      <Dialog open={showHeroEditor} onOpenChange={setShowHeroEditor}>
        <DialogContent className="bg-[#0f0a2e] border-[#727CFF]/20 max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-white text-xl d216-heading">Edit Hero Background</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <ImageUpload value={heroImageUrl} onChange={setHeroImageUrl} label="Hero Background Image" />
            <div className="flex gap-3">
              <Button variant="outline" onClick={() => setShowHeroEditor(false)}
                className="flex-1 border-white/10 text-white/60 hover:bg-white/5">Cancel</Button>
              <Button onClick={() => updateHeroMutation.mutate(heroImageUrl)}
                disabled={updateHeroMutation.isPending}
                className="flex-1 d216-btn-primary text-white border-0">
                {updateHeroMutation.isPending ? 'Saving...' : 'Save Background'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ==================== MARQUEE EVENTS ==================== */}
      {pastMarqueeEvents.length > 0 && (
        <section className="relative py-24 overflow-hidden">
          <div className="absolute inset-0" style={{
            background: 'linear-gradient(135deg, #3210FC 0%, #1a0d8a 30%, #4318FF 60%, #3210FC 100%)'
          }} />
          <div className="absolute inset-0 opacity-20" style={{
            backgroundImage: 'radial-gradient(circle at 20% 50%, rgba(255,255,255,0.1), transparent 50%), radial-gradient(circle at 80% 50%, rgba(114,124,255,0.2), transparent 50%)'
          }} />
          
          <div className="relative max-w-6xl mx-auto px-4">
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="text-center mb-16"
            >
              <p className="text-white/50 text-sm font-medium tracking-[0.2em] uppercase mb-4">Featured</p>
              <h2 className="d216-heading text-5xl md:text-6xl font-bold text-white tracking-tight">
                {new Date().getFullYear()} MARQUEE EVENTS
              </h2>
            </motion.div>

            <div className="space-y-20">
              {pastMarqueeEvents.map((event, index) => (
                <motion.div
                  key={event.id}
                  initial={{ opacity: 0, y: 40 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: index * 0.15 }}
                  className="text-center"
                >
                  {event.image_url && (
                    <div className="relative inline-block w-full max-w-lg group">
                      <div className="bg-white p-3 sm:p-5 rounded-2xl shadow-2xl shadow-black/30 transition-transform duration-500 group-hover:scale-[1.02]">
                        <img src={event.image_url} alt={event.title} className="w-full h-auto rounded-xl" />
                      </div>
                    </div>
                  )}
                  <p className="mt-8 text-xl md:text-2xl font-light text-white/60 tracking-[0.3em] uppercase">
                    PAST EVENT
                  </p>
                </motion.div>
              ))}
            </div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="mt-24 text-center"
            >
              <h3 className="text-3xl md:text-4xl font-light text-white/40 tracking-[0.3em]">
                PAST MARQUEE
              </h3>
              <h3 className="text-3xl md:text-4xl font-light text-white/40 tracking-[0.3em] line-through decoration-1 decoration-white/20 mt-1">
                EVENTS
              </h3>
            </motion.div>
          </div>
        </section>
      )}

      {/* ==================== MISSION & VISION ==================== */}
      <section className="px-4 lg:px-8 py-24 bg-white">
        <div className="max-w-7xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <p className="text-[#3210FC]/60 text-sm font-medium tracking-[0.2em] uppercase mb-3">Who We Are</p>
          </motion.div>

          <div className="grid md:grid-cols-2 gap-8">
            <motion.div initial={{ opacity: 0, x: -30 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }}>
              <div className="relative p-10 rounded-2xl border border-[#3210FC]/10 bg-gradient-to-br from-[#3210FC]/[0.04] to-transparent h-full group hover:border-[#3210FC]/20 transition-all duration-500">
                <div className="w-12 h-1 bg-gradient-to-r from-[#3210FC] to-[#727CFF] rounded-full mb-8" />
                <h2 className="d216-heading text-3xl font-bold text-gray-900 mb-6">OUR MISSION</h2>
                <p className="text-gray-600 leading-[1.8] text-lg">
                  Cultivate lively communities of psychedelics pioneers that exchange ideas, explore health innovations, author new policies, and grow the ecosystem into a mindful industry.
                </p>
              </div>
            </motion.div>

            <motion.div initial={{ opacity: 0, x: 30 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }}>
              <div className="relative p-10 rounded-2xl border border-[#3210FC]/10 bg-gradient-to-br from-[#3210FC]/[0.04] to-transparent h-full group hover:border-[#3210FC]/20 transition-all duration-500">
                <div className="w-12 h-1 bg-gradient-to-r from-[#727CFF] to-[#3210FC] rounded-full mb-8" />
                <h2 className="d216-heading text-3xl font-bold text-gray-900 mb-6">OUR VISION</h2>
                <p className="text-gray-600 leading-[1.8] text-lg">
                  Advance the full legalization and normalization of healthy psychedelics use in our daily lives, worldwide.
                </p>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ==================== QUICK STATS ==================== */}
      <section className="px-4 lg:px-8 py-20 bg-gradient-to-b from-white to-gray-50/80">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-3 gap-4 sm:gap-8 lg:gap-10">
            {[
              { icon: PlayCircle, value: String(recentVideos.length || 0), label: "Videos", color: "#3210FC" },
              { icon: Calendar, value: String(upcomingEvents.length), label: "Upcoming Events", color: "#a855f7" },
              { icon: Users, value: String(latestArticles.length || 0), label: "Articles", color: "#22c55e" },
            ].map((stat, index) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.1 }}
              >
                <div className="text-center p-6 sm:p-8 rounded-2xl border border-gray-100 bg-white hover:shadow-xl hover:shadow-[#3210FC]/8 transition-all duration-500 group hover:-translate-y-1">
                  <div className="w-14 h-14 rounded-[14px] flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform duration-300"
                    style={{ background: `${stat.color}12` }}
                  >
                    <stat.icon className="w-7 h-7" style={{ color: stat.color }} />
                  </div>
                  <div className="d216-heading text-4xl sm:text-5xl font-bold mb-1" style={{ color: stat.color }}>{stat.value}</div>
                  <div className="text-sm text-gray-500 font-medium">{stat.label}</div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ==================== QUICK ACTIONS ==================== */}
      <section className="px-4 lg:px-8 py-16 bg-gray-50/50">
        <div className="max-w-7xl mx-auto">
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-center mb-10">
            <p className="text-[#3210FC]/60 text-sm font-medium tracking-[0.15em] uppercase mb-2">Explore</p>
            <h2 className="d216-heading text-3xl font-bold text-gray-900">Quick Access</h2>
          </motion.div>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-4 lg:gap-6">
            {QUICK_ACTIONS.map((action, index) => {
              const actionColors = [
                { from: '#3210FC', to: '#727CFF' },
                { from: '#a855f7', to: '#c084fc' },
                { from: '#06b6d4', to: '#22d3ee' },
                { from: '#f59e0b', to: '#fbbf24' },
                { from: '#ec4899', to: '#f472b6' },
                { from: '#22c55e', to: '#4ade80' },
              ];
              const color = actionColors[index % actionColors.length];
              return (
                <motion.div
                  key={action.label}
                  initial={{ opacity: 0, scale: 0.9 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ delay: index * 0.05 }}
                >
                  <Link to={action.url} className="flex flex-col items-center gap-2.5 p-4 rounded-2xl bg-white border border-gray-100 hover:shadow-xl hover:shadow-[#3210FC]/8 hover:-translate-y-1.5 transition-all duration-300 group">
                    <div className="w-14 h-14 rounded-[14px] flex items-center justify-center transition-all duration-300 group-hover:scale-105"
                      style={{ background: `linear-gradient(135deg, ${color.from}15, ${color.to}10)` }}
                    >
                      <action.icon className="w-6 h-6 transition-colors duration-300" style={{ color: color.from }} />
                    </div>
                    <span className="text-xs font-semibold text-gray-600 group-hover:text-[#3210FC] transition-colors">{action.label}</span>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ==================== UPCOMING EVENTS ==================== */}
      {upcomingEvents.length > 0 && (
        <section className="px-4 py-24 bg-gray-50/50">
          <div className="max-w-7xl mx-auto">
            <div className="flex justify-between items-end mb-12">
              <div>
                <p className="text-[#3210FC]/60 text-sm font-medium tracking-[0.15em] uppercase mb-2">What's Coming</p>
                <h2 className="d216-heading text-4xl font-bold text-gray-900 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#3210FC]/10 flex items-center justify-center">
                    <Calendar className="w-5 h-5 text-[#3210FC]" />
                  </div>
                  Upcoming Events
                </h2>
              </div>
              <Link to={createPageUrl("Events")}>
                <Button variant="ghost" className="text-[#3210FC] hover:bg-[#3210FC]/5 rounded-xl font-medium">
                  View All <ArrowRight className="w-4 h-4 ml-1" />
                </Button>
              </Link>
            </div>
            
            <div className="grid md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 gap-6">
              {upcomingEvents.map((event, index) => (
                <motion.div
                  key={event.id}
                  initial={{ opacity: 0, y: 25 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: index * 0.1 }}
                >
                  <Link to={createPageUrl(`EventDetail?id=${event.id}`)}>
                    <div className="bg-white rounded-2xl overflow-hidden border border-gray-100 hover:shadow-xl hover:shadow-[#3210FC]/8 transition-all duration-500 group hover:-translate-y-1.5">
                      <div className="relative h-52 overflow-hidden">
                        {event.image_url ? (
                          <img src={event.image_url} alt={event.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-[#3210FC]/20 to-[#727CFF]/10" />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                        
                        {/* Floating date pill */}
                        <div className="absolute top-3 left-3 bg-white rounded-xl px-3 py-2 text-center shadow-lg">
                          <div className="text-[#3210FC] font-bold text-lg leading-none">{format(new Date(event.date), "d")}</div>
                          <div className="text-gray-500 text-[10px] font-semibold uppercase tracking-wider">{format(new Date(event.date), "MMM")}</div>
                        </div>

                        {/* Type badge */}
                        <div className="absolute bottom-3 left-3">
                          <span className="bg-white/90 backdrop-blur-sm text-[#3210FC] text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full">
                            {event.event_type === 'marquee' ? 'Marquee' : event.event_type === 'online' ? 'Online' : 'TDH'}
                          </span>
                        </div>
                      </div>
                      <div className="p-5">
                        <h3 className="d216-heading font-bold text-gray-900 text-lg mb-3 line-clamp-2 group-hover:text-[#3210FC] transition-colors">{event.title}</h3>
                        <div className="flex items-center gap-2 text-sm text-gray-500">
                          <Clock className="w-3.5 h-3.5 text-[#3210FC]/60" />
                          {format(new Date(event.date), "EEE, MMM d · h:mm a")}
                        </div>
                        {event.location && (
                          <div className="flex items-center gap-2 text-sm text-gray-400 mt-1.5">
                            <MapPin className="w-3.5 h-3.5 text-[#3210FC]/40" />
                            <span className="truncate">{event.location}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </Link>
                </motion.div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ==================== JOURNAL / ARTICLES ==================== */}
      {latestArticles.length > 0 && (
        <section className="px-4 py-24 bg-white">
          <div className="max-w-7xl mx-auto">
            <div className="flex justify-between items-end mb-12">
              <div>
                <p className="text-[#3210FC]/60 text-sm font-medium tracking-[0.15em] uppercase mb-2">Latest Stories</p>
                <h2 className="d216-heading text-4xl font-bold text-gray-900 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#3210FC]/10 flex items-center justify-center">
                    <BookOpen className="w-5 h-5 text-[#3210FC]" />
                  </div>
                  From The Journal
                </h2>
              </div>
              <Link to={createPageUrl("Journal")}>
                <Button variant="ghost" className="text-[#3210FC] hover:bg-[#3210FC]/5 rounded-xl font-medium">
                  View All <ArrowRight className="w-4 h-4 ml-1" />
                </Button>
              </Link>
            </div>
            
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {latestArticles.map((article, index) => (
                <motion.div
                  key={article.id}
                  initial={{ opacity: 0, y: 25 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: index * 0.1 }}
                >
                  <Link to={createPageUrl(`ArticleView?id=${article.id}`)}>
                    <div className="bg-white rounded-2xl overflow-hidden border border-gray-100 hover:shadow-xl hover:shadow-[#3210FC]/8 transition-all duration-500 h-full group hover:-translate-y-1.5">
                      <div className="relative h-44 overflow-hidden">
                        {article.cover_image_url ? (
                          <img src={article.cover_image_url} alt={article.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-[#3210FC]/15 to-[#727CFF]/10 flex items-center justify-center">
                            <BookOpen className="w-10 h-10 text-[#3210FC]/30" />
                          </div>
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/30 to-transparent" />
                      </div>
                      <div className="p-6">
                        {article.published_date && (
                          <div className="text-[10px] text-[#3210FC]/60 font-semibold uppercase tracking-wider mb-2">
                            {format(new Date(article.published_date), "MMM d, yyyy")}
                          </div>
                        )}
                        <h3 className="d216-heading font-bold text-gray-900 text-lg mb-3 line-clamp-2 group-hover:text-[#3210FC] transition-colors">{article.title}</h3>
                        <p className="text-gray-500 text-sm line-clamp-3 leading-relaxed">{article.excerpt}</p>
                      </div>
                    </div>
                  </Link>
                </motion.div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ==================== MANIFESTO QUOTE ==================== */}
      <section className="relative py-32 overflow-hidden">
        <div className="absolute inset-0">
          <img src="/images/gallery-speaker.jpg" alt="Featured Speaker" className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0f0a2e]/90 via-[#0f0a2e]/70 to-[#3210FC]/60" />
        </div>
        <div className="relative max-w-4xl mx-auto px-4 text-center">
          <motion.div initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
            <p className="text-white/40 text-sm font-medium tracking-[0.3em] uppercase mb-6">Our Manifesto</p>
            <blockquote className="text-2xl sm:text-3xl md:text-4xl font-light text-white leading-relaxed italic mb-8">
              "We believe psychedelics are medicines, not crimes. That healing should be a right, not a privilege."
            </blockquote>
            <Link to={createPageUrl("About")} className="inline-flex items-center gap-2 text-white/60 hover:text-white text-sm font-medium tracking-wide transition-colors">
              Read Our Manifesto <ArrowRight className="w-4 h-4" />
            </Link>
          </motion.div>
        </div>
      </section>

      {/* ==================== DISTRICT WHAT? (GALLERY) ==================== */}
      <section className="px-4 py-24 bg-white">
        <div className="max-w-7xl mx-auto">
          <motion.div initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-center mb-10">
            <h2 className="d216-heading text-4xl md:text-5xl font-bold text-gray-900">District What?</h2>
            <p className="text-gray-500 mt-4 max-w-xl mx-auto">A membership driven psychedelic social club built on connection, celebration, and consciousness.</p>
          </motion.div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
            {GALLERY_IMAGES.map((img, index) => (
              <motion.div
                key={img.src}
                initial={{ opacity: 0, scale: 0.95 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.06 }}
                className={index === 0 || index === 5 ? "col-span-2 row-span-2" : ""}
              >
                <div className="relative overflow-hidden rounded-xl group h-full">
                  <img src={img.src} alt={img.alt} className="w-full h-full object-cover min-h-[140px] sm:min-h-[180px] group-hover:scale-110 transition-transform duration-700" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                  <div className="absolute bottom-3 left-3 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                    <span className="text-white text-xs font-medium bg-black/30 backdrop-blur-sm px-2 py-1 rounded-lg">{img.alt}</span>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ==================== MEMBERSHIP TIERS ==================== */}
      <section className="px-4 py-24 bg-gray-50/50">
        <div className="max-w-7xl mx-auto">
          <motion.div initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-center mb-10">
            <h2 className="d216-heading text-4xl md:text-5xl font-bold text-gray-900">Find Your Tier</h2>
            <p className="text-gray-500 mt-4 max-w-xl mx-auto">Every level unlocks increasingly deeper access to events, community, and our concierge wellness experience.</p>
          </motion.div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {(plans.length > 0 ? plans : [
              { name: 'Online', price_monthly: 10, description: 'Online Community, Curriculum, Concierge Discount', sort_order: 1 },
              { name: 'TDH', price_monthly: 25, description: 'All Online + TDH Events, 6 Guest Passes/yr', sort_order: 2 },
              { name: 'Marquee', price_monthly: 50, description: 'All TDH + Marquee Events, 8 Guest Passes/yr', sort_order: 3, is_popular: true },
              { name: 'Business', price_monthly: 100, description: 'All Marquee + 12 Guest Passes, 3 Event Reps', sort_order: 4 },
            ]).map((plan, index) => {
              const tierKey = plan.name;
              const color = TIER_COLORS[tierKey] || '#3210FC';
              const tierImageMap = { Online: '/images/tier-online.jpg', TDH: '/images/tier-tdh.jpg', Marquee: '/images/tier-marquee.jpg', Business: '/images/tier-business.jpg' };
              return (
                <motion.div
                  key={plan.name}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: index * 0.1 }}
                >
                  <div className="relative bg-white rounded-2xl overflow-hidden border border-gray-100 hover:shadow-xl hover:-translate-y-1 transition-all duration-500 group h-full flex flex-col">
                    {plan.is_popular && (
                      <div className="absolute top-3 right-3 z-10">
                        <Badge className="bg-gradient-to-r from-[#eab308] to-[#f59e0b] text-white text-[10px] border-0">Popular</Badge>
                      </div>
                    )}
                    <div className="relative h-36 overflow-hidden">
                      <img src={tierImageMap[tierKey] || tierImageMap.Online} alt={plan.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                      <div className="absolute bottom-3 left-4">
                        <h3 className="d216-heading font-bold text-white text-xl">{plan.name}</h3>
                      </div>
                    </div>
                    <div className="p-5 flex-1 flex flex-col">
                      <div className="mb-4">
                        <span className="text-3xl font-bold" style={{ color }}>${plan.monthly_price || plan.price_monthly || plan.price}</span>
                        <span className="text-gray-400 text-sm">/mo</span>
                      </div>
                      <p className="text-gray-500 text-sm leading-relaxed flex-1">{plan.description}</p>
                      <Link to={createPageUrl("Memberships")} className="mt-5 block">
                        <button className="w-full py-3 rounded-xl text-sm font-semibold text-white transition-all duration-300 hover:opacity-90" style={{ background: `linear-gradient(135deg, ${color}, ${color}cc)` }}>
                          Join {plan.name}
                        </button>
                      </Link>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ==================== FIND YOUR PEOPLE ==================== */}
      <section className="relative py-32 overflow-hidden">
        <div className="absolute inset-0">
          <img src="/images/gallery-outdoor.jpg" alt="Community Event" className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0f0a2e] via-[#0f0a2e]/70 to-[#3210FC]/40" />
        </div>
        <div className="relative max-w-3xl mx-auto px-4 text-center">
          <motion.div initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
            <h2 className="d216-heading text-4xl md:text-5xl font-bold text-white mb-6">Find Your People</h2>
            <p className="text-white/70 text-lg mb-10 leading-relaxed">
              Whether you're a first-time explorer or a seasoned psychonaut, there's a seat at our table for you.
            </p>
            <Link to={createPageUrl("Memberships")}>
              <button className="bg-white text-[#3210FC] hover:bg-white/90 text-lg px-10 py-4 rounded-full font-semibold shadow-2xl shadow-black/20 hover:scale-[1.03] transition-all duration-300 inline-flex items-center gap-3 group">
                BECOME A MEMBER
                <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </button>
            </Link>
          </motion.div>
        </div>
      </section>

      {/* ==================== DECRIMINALIZE NATURE ==================== */}
      <section className="px-4 lg:px-8 py-16 bg-white">
        <div className="max-w-7xl mx-auto">
          <motion.div initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
            <Card className="overflow-hidden rounded-2xl border-0 shadow-lg">
              <div className="flex flex-col md:flex-row">
                <div className="md:w-1/3 bg-gradient-to-br from-[#22c55e] to-[#16a34a] p-8 flex items-center justify-center">
                  <div className="text-center">
                    <span className="text-5xl">🌿</span>
                    <h3 className="d216-heading text-2xl font-bold text-white mt-4">Decriminalize Nature</h3>
                  </div>
                </div>
                <div className="md:w-2/3 p-8">
                  <h3 className="d216-heading text-xl font-bold text-gray-900 mb-3">Santa Barbara Chapter</h3>
                  <p className="text-gray-600 leading-relaxed mb-6">
                    District 216 actively supports the decriminalization of entheogenic plants and fungi. Join the movement toward policy reform and plant medicine access.
                  </p>
                  <a href="https://www.decriminalizenature.org" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-[#22c55e] font-semibold hover:underline">
                    Learn More <ExternalLink className="w-4 h-4" />
                  </a>
                </div>
              </div>
            </Card>
          </motion.div>
        </div>
      </section>

      {/* ==================== CTA SECTION ==================== */}
      <section className="relative px-4 py-24 overflow-hidden">
        <div className="absolute inset-0" style={{
          background: 'linear-gradient(135deg, #3210FC 0%, #4318FF 50%, #1a0d8a 100%)'
        }} />
        <div className="absolute inset-0 opacity-10" style={{
          backgroundImage: 'radial-gradient(circle at 30% 70%, rgba(255,255,255,0.2), transparent 50%)'
        }} />
        
        <div className="relative max-w-3xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <div className="w-16 h-16 rounded-2xl bg-white/10 backdrop-blur-sm flex items-center justify-center mx-auto mb-8 border border-white/10">
              <Sparkles className="w-8 h-8 text-white" />
            </div>
            <h3 className="d216-heading text-4xl md:text-5xl font-bold text-white mb-5">
              Ready to Join?
            </h3>
            <p className="text-white/70 text-lg mb-10 max-w-xl mx-auto leading-relaxed">
              Become part of a community dedicated to consciousness expansion, healing, and building a mindful psychedelic industry.
            </p>
            <Link to={createPageUrl("Memberships")}>
              <button className="bg-white text-[#3210FC] hover:bg-white/90 text-lg px-10 py-5 rounded-full font-semibold shadow-2xl shadow-black/20 hover:scale-[1.03] transition-all duration-300 inline-flex items-center gap-3 group">
                EXPLORE MEMBERSHIPS
                <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </button>
            </Link>
          </motion.div>
        </div>
      </section>

      {/* ==================== FOOTER ==================== */}
      <footer className="px-4 lg:px-8 py-16 bg-[#0f0a2e] border-t border-white/[0.04]">
        <div className="max-w-7xl mx-auto">
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-12 mb-12">
            {/* Brand */}
            <div>
              <div className="flex items-center gap-3 mb-4">
                <img src="/images/logo-icon.png" alt="District 216" className="h-10 w-10 opacity-80" />
                <span className="text-white/60 text-lg font-semibold tracking-wide">District 216</span>
              </div>
              <p className="text-white/30 text-sm leading-relaxed">
                A Membership Driven Psychedelic Social Club for Thinkers, Creators & Trailblazers.
              </p>
            </div>

            {/* Quick Links */}
            <div>
              <h4 className="text-white/50 font-semibold text-sm uppercase tracking-wider mb-4">Quick Links</h4>
              <div className="space-y-2">
                {[
                  { label: "Events", url: createPageUrl("Events") },
                  { label: "Videos", url: createPageUrl("Videos") },
                  { label: "Community", url: createPageUrl("Community") },
                  { label: "Memberships", url: createPageUrl("Memberships") },
                  { label: "About", url: createPageUrl("About") },
                  { label: "Concierge", url: createPageUrl("Concierge") },
                ].map(link => (
                  <Link key={link.label} to={link.url} className="block text-white/25 hover:text-white/60 text-sm transition-colors">
                    {link.label}
                  </Link>
                ))}
              </div>
            </div>

            {/* Social & Contact */}
            <div>
              <h4 className="text-white/50 font-semibold text-sm uppercase tracking-wider mb-4">Connect</h4>
              <div className="flex flex-wrap gap-3 mb-6">
                {[
                  { label: "Instagram", url: "https://instagram.com/district216official", icon: "📸" },
                  { label: "Facebook", url: "https://facebook.com/district216", icon: "👤" },
                  { label: "YouTube", url: "https://youtube.com/@district216official", icon: "▶️" },
                  { label: "LinkedIn", url: "https://linkedin.com/company/district-216", icon: "💼" },
                  { label: "TikTok", url: "https://tiktok.com/@district216", icon: "🎵" },
                ].map(social => (
                  <a key={social.label} href={social.url} target="_blank" rel="noopener noreferrer"
                    className="w-10 h-10 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-sm transition-all duration-300 hover:scale-110"
                    title={social.label}>
                    {social.icon}
                  </a>
                ))}
              </div>
              <a href="mailto:info@district216.com" className="text-white/25 hover:text-white/60 text-sm transition-colors">
                info@district216.com
              </a>
            </div>
          </div>

          <div className="border-t border-white/[0.04] pt-8 flex flex-col sm:flex-row items-center justify-between gap-4">
            <span className="text-white/20 text-xs">© {new Date().getFullYear()} District 216. All rights reserved.</span>
            <div className="flex gap-6">
              <Link to={createPageUrl("About")} className="text-white/20 hover:text-white/40 text-xs transition-colors">Manifesto</Link>
              <Link to={createPageUrl("About")} className="text-white/20 hover:text-white/40 text-xs transition-colors">Guidelines</Link>
              <Link to={createPageUrl("About")} className="text-white/20 hover:text-white/40 text-xs transition-colors">FAQ</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
