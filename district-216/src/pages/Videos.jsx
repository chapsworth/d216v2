import React, { useState, useMemo } from "react";
import { supabase } from "@/api/supabaseClient";
import { useAuth } from "@/lib/AuthContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Search, PlayCircle, Clock, Shield, Plus, Edit, Trash2, X, ChevronLeft, ChevronRight, Eye, User, Film } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { toast } from "sonner";
import ImageUpload from "../components/shared/ImageUpload";

function extractYouTubeId(url) {
  if (!url) return null;
  const match = url.match(/(?:v=|\/embed\/|\.be\/)([a-zA-Z0-9_-]{11})/);
  return match ? match[1] : null;
}

export default function Videos() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [editingVideo, setEditingVideo] = useState(null);
  const [activeVideo, setActiveVideo] = useState(null);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { user, navigateToLogin } = useAuth();

  const { data: videos, isLoading } = useQuery({
    queryKey: ['videos'],
    queryFn: async () => {
      const { data } = await supabase.from('videos').select('*').order('created_date', { ascending: false });
      return data || [];
    },
    initialData: [],
  });

  const createVideoMutation = useMutation({
    mutationFn: async (data) => {
      const { data: result, error } = await supabase.from('videos').insert(data).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['videos'] });
      setShowForm(false);
      setEditingVideo(null);
      toast.success('Video added!');
    },
  });

  const updateVideoMutation = useMutation({
    mutationFn: async ({ id, data }) => {
      const { data: result, error } = await supabase.from('videos').update(data).eq('id', id).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['videos'] });
      setShowForm(false);
      setEditingVideo(null);
      toast.success('Video updated!');
    },
  });

  const deleteVideoMutation = useMutation({
    mutationFn: async (id) => {
      const { error } = await supabase.from('videos').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['videos'] });
      toast.success('Video deleted!');
    },
  });

  const hasAccess = !!user;
  const isAdmin = user?.role === 'admin';

  const filteredVideos = videos.filter(video => {
    const matchesSearch = video.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         video.speaker_name?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === "all" || video.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  // Navigate between videos while player is open
  const activeVideoIndex = activeVideo ? filteredVideos.findIndex(v => v.id === activeVideo.id) : -1;
  const prevVideo = activeVideoIndex > 0 ? filteredVideos[activeVideoIndex - 1] : null;
  const nextVideo = activeVideoIndex < filteredVideos.length - 1 ? filteredVideos[activeVideoIndex + 1] : null;

  const VideoFormDialog = () => {
    const [formData, setFormData] = useState({
      title: editingVideo?.title || '',
      description: editingVideo?.description || '',
      video_url: editingVideo?.video_url || '',
      thumbnail_url: editingVideo?.thumbnail_url || '',
      speaker_name: editingVideo?.speaker_name || '',
      duration_minutes: editingVideo?.duration_minutes || '',
      category: editingVideo?.category || 'interview',
      event_date: editingVideo?.event_date || ''
    });

    const handleSubmit = (e) => {
      e.preventDefault();
      const videoData = {
        ...formData,
        duration_minutes: formData.duration_minutes ? parseInt(formData.duration_minutes) : null
      };

      if (editingVideo) {
        updateVideoMutation.mutate({ id: editingVideo.id, data: videoData });
      } else {
        createVideoMutation.mutate(videoData);
      }
    };

    return (
      <Dialog open={showForm} onOpenChange={(open) => {
        setShowForm(open);
        if (!open) setEditingVideo(null);
      }}>
        <DialogContent className="bg-[#0f0a2e] border-white/[0.08] max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-white text-2xl">
              {editingVideo ? 'Edit Video' : 'Add Video'}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm text-[#727CFF] mb-2">Title *</label>
              <Input
                value={formData.title}
                onChange={(e) => setFormData({...formData, title: e.target.value})}
                className="bg-white/[0.05] border-white/[0.08] text-white"
                required
              />
            </div>

            <div>
              <label className="block text-sm text-[#727CFF] mb-2">Description</label>
              <Textarea
                value={formData.description}
                onChange={(e) => setFormData({...formData, description: e.target.value})}
                className="bg-white/[0.05] border-white/[0.08] text-white h-24"
              />
            </div>

            <div>
              <label className="block text-sm text-[#727CFF] mb-2">Video URL (YouTube or direct) *</label>
              <Input
                value={formData.video_url}
                onChange={(e) => setFormData({...formData, video_url: e.target.value})}
                className="bg-white/[0.05] border-white/[0.08] text-white"
                placeholder="https://youtube.com/watch?v=..."
                required
              />
            </div>

            <ImageUpload
              value={formData.thumbnail_url}
              onChange={(url) => setFormData({...formData, thumbnail_url: url})}
              label="Thumbnail Image"
            />

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Speaker Name</label>
                <Input
                  value={formData.speaker_name}
                  onChange={(e) => setFormData({...formData, speaker_name: e.target.value})}
                  className="bg-white/[0.05] border-white/[0.08] text-white"
                />
              </div>

              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Duration (minutes)</label>
                <Input
                  type="number"
                  value={formData.duration_minutes}
                  onChange={(e) => setFormData({...formData, duration_minutes: e.target.value})}
                  className="bg-white/[0.05] border-white/[0.08] text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Category</label>
                <Select value={formData.category} onValueChange={(val) => setFormData({...formData, category: val})}>
                  <SelectTrigger className="bg-white/[0.05] border-white/[0.08] text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="interview">Interview</SelectItem>
                    <SelectItem value="workshop">Workshop</SelectItem>
                    <SelectItem value="panel">Panel</SelectItem>
                    <SelectItem value="marquee_event">Marquee Event</SelectItem>
                    <SelectItem value="district_house">District House</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Event Date</label>
                <Input
                  type="date"
                  value={formData.event_date}
                  onChange={(e) => setFormData({...formData, event_date: e.target.value})}
                  className="bg-white/[0.05] border-white/[0.08] text-white"
                />
              </div>
            </div>

            <div className="flex gap-3 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setShowForm(false);
                  setEditingVideo(null);
                }}
                className="flex-1 border-white/[0.08] text-[#727CFF]"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createVideoMutation.isPending || updateVideoMutation.isPending}
                className="flex-1 bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
              >
                {editingVideo ? 'Update Video' : 'Add Video'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    );
  };

  if (!hasAccess) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="d216-glass rounded-2xl p-10 text-center max-w-md">
          <div className="w-16 h-16 rounded-2xl bg-white/[0.06] flex items-center justify-center mx-auto mb-6">
            <Shield className="w-8 h-8 text-[#727CFF]" />
          </div>
          <h1 className="d216-heading text-2xl font-bold text-white mb-3">Members Only</h1>
          <p className="text-white/50 mb-8 leading-relaxed">
            Access to our "Change Your Lens Series" video library is exclusive to District 216 members.
          </p>
          <div className="space-y-3">
            <button
              onClick={() => navigateToLogin()}
              className="w-full d216-btn-primary text-white py-3.5 rounded-xl font-medium"
            >
              Sign In
            </button>
            <button
              onClick={() => navigate(createPageUrl("Memberships"))}
              className="w-full border border-white/[0.08] text-white/60 hover:text-white hover:bg-white/[0.04] py-3.5 rounded-xl font-medium transition-all"
            >
              Become a Member
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Category label helper
  const getCategoryLabel = (cat) => {
    const labels = {
      all: 'All',
      interview: 'Interviews',
      workshop: 'Workshops',
      panel: 'Panels',
      marquee_event: 'Marquee Events',
      district_house: 'District House',
    };
    return labels[cat] || cat;
  };

  return (
    <div className="d216-page-bottom">
      {/* Header */}
      <div className="px-4 md:px-6 lg:px-8 pt-8 pb-6">
        <div className="flex justify-between items-start max-w-7xl mx-auto">
          <div>
            <p className="text-[#727CFF]/60 text-sm font-medium tracking-[0.15em] uppercase mb-2">Watch</p>
            <h1 className="d216-heading text-3xl font-bold text-white mb-1.5 flex items-center gap-3">
              <PlayCircle className="w-8 h-8 text-[#3210FC]" />
              Change Your Lens Series
            </h1>
            <p className="text-white/40 text-[15px]">
              Explore dozens of full length interviews, presentations and discussion panels from both our evenings at The District House and our Marquee Events.
            </p>
            <div className="flex items-center gap-3 mt-2">
              <span className="inline-flex items-center gap-1.5 text-xs text-[#727CFF]/50 bg-[#3210FC]/10 px-2.5 py-1 rounded-full">
                <Film className="w-3 h-3" />
                {filteredVideos.length} video{filteredVideos.length !== 1 ? 's' : ''}
              </span>
            </div>
          </div>
          {isAdmin && (
            <Button
              onClick={() => {
                setEditingVideo(null);
                setShowForm(true);
              }}
              className="bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
              size="sm"
            >
              <Plus className="w-4 h-4 mr-1" />
              Add
            </Button>
          )}
        </div>
      </div>

      {/* Search + Filters row */}
      <div className="px-4 mb-6 max-w-7xl mx-auto">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 w-4 h-4 text-[#727CFF]/40" />
            <Input
              placeholder="Search videos or speakers..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-11 h-11 bg-[#3210FC]/[0.08] border-[#3210FC]/20 focus:border-[#3210FC]/50 text-white placeholder:text-white/25 rounded-full"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {['all', 'interview', 'workshop', 'panel', 'marquee_event', 'district_house'].map(cat => {
              const isActive = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`d216-pill ${isActive ? 'd216-pill-active' : 'd216-pill-inactive'}`}
                >
                  {getCategoryLabel(cat)}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Featured Video Hero (first video when no active player) */}
      {!activeVideo && filteredVideos.length > 0 && (
        <div className="px-4 mb-6 max-w-7xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div
              className="relative rounded-2xl overflow-hidden cursor-pointer group"
              style={{ background: 'rgba(50, 16, 252, 0.1)', border: '1px solid rgba(50, 16, 252, 0.3)' }}
              onClick={() => setActiveVideo(filteredVideos[0])}
            >
              <div className="relative aspect-video max-h-[400px] overflow-hidden">
                {filteredVideos[0].thumbnail_url ? (
                  <img src={filteredVideos[0].thumbnail_url} alt={filteredVideos[0].title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[#3210FC] to-[#727CFF]" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#0d0628]/95 via-[#0d0628]/30 to-transparent" />
                
                {/* Play button overlay */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="d216-play-overlay group-hover:bg-[#3210FC]/80 transition-all">
                    <PlayCircle className="w-8 h-8 text-white" />
                  </div>
                </div>

                {/* Duration badge */}
                {filteredVideos[0].duration_minutes && (
                  <div className="absolute bottom-4 right-4 bg-black/70 backdrop-blur-sm text-white text-xs px-2.5 py-1 rounded-lg flex items-center gap-1.5 font-medium">
                    <Clock className="w-3 h-3" />
                    {filteredVideos[0].duration_minutes} min
                  </div>
                )}

                {/* Category badge */}
                {filteredVideos[0].category && (
                  <div className="absolute top-4 left-4">
                    <span className={`d216-badge-${filteredVideos[0].category} text-[10px] font-semibold uppercase tracking-wider px-3 py-1 rounded-full`}>
                      {getCategoryLabel(filteredVideos[0].category)}
                    </span>
                  </div>
                )}
              </div>

              <div className="p-5">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-[10px] text-[#727CFF] font-semibold uppercase tracking-wider">Featured</span>
                </div>
                <h2 className="d216-heading text-xl font-bold text-white mb-1.5 line-clamp-2 group-hover:text-[#727CFF] transition-colors">{filteredVideos[0].title}</h2>
                <div className="flex items-center gap-3 text-sm text-white/40 mt-1">
                  {filteredVideos[0].speaker_name && (
                    <span className="flex items-center gap-1.5 text-[#727CFF]/60">
                      <User className="w-3.5 h-3.5" />
                      {filteredVideos[0].speaker_name}
                    </span>
                  )}
                  {filteredVideos[0].duration_minutes && (
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {filteredVideos[0].duration_minutes} min
                    </span>
                  )}
                </div>
                {filteredVideos[0].description && (
                  <p className="text-sm text-white/30 mt-2 line-clamp-2">{filteredVideos[0].description}</p>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {/* Inline Video Player + Up Next */}
      <AnimatePresence>
        {activeVideo && extractYouTubeId(activeVideo.video_url) && (
          <motion.div
            key={activeVideo.id}
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="px-4 mb-6 max-w-7xl mx-auto"
          >
            <div className="flex flex-col lg:flex-row gap-4">
              {/* Player Column */}
              <div className="flex-1 min-w-0">
                <div className="rounded-2xl overflow-hidden border border-white/[0.08] bg-black">
                  <div className="relative w-full" style={{ paddingTop: '56.25%' }}>
                    <iframe
                      className="absolute inset-0 w-full h-full"
                      src={`https://www.youtube.com/embed/${extractYouTubeId(activeVideo.video_url)}?autoplay=1&rel=0&modestbranding=1`}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      title={activeVideo.title}
                    />
                  </div>

                  {/* Video Info Bar */}
                  <div className="p-4 bg-white/[0.03]">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <h2 className="d216-heading text-lg font-bold text-white mb-1 line-clamp-2">{activeVideo.title}</h2>
                        <div className="flex items-center gap-3 text-xs text-white/40 flex-wrap">
                          {activeVideo.speaker_name && (
                            <span className="flex items-center gap-1 text-[#727CFF]/70">
                              <User className="w-3 h-3" />
                              {activeVideo.speaker_name}
                            </span>
                          )}
                          {activeVideo.category && (
                            <span className={`d216-badge-${activeVideo.category} text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full`}>
                              {getCategoryLabel(activeVideo.category)}
                            </span>
                          )}
                          {activeVideo.duration_minutes && (
                            <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{activeVideo.duration_minutes} min</span>
                          )}
                          {activeVideo.views > 0 && (
                            <span className="flex items-center gap-1"><Eye className="w-3 h-3" />{activeVideo.views.toLocaleString()}</span>
                          )}
                        </div>
                        {activeVideo.description && (
                          <p className="text-xs text-white/30 mt-2 line-clamp-3">{activeVideo.description}</p>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        <button
                          onClick={() => prevVideo && setActiveVideo(prevVideo)}
                          disabled={!prevVideo}
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-white/40 hover:text-white hover:bg-white/[0.06] disabled:opacity-20 transition-all"
                        >
                          <ChevronLeft className="w-5 h-5" />
                        </button>
                        <button
                          onClick={() => nextVideo && setActiveVideo(nextVideo)}
                          disabled={!nextVideo}
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-white/40 hover:text-white hover:bg-white/[0.06] disabled:opacity-20 transition-all"
                        >
                          <ChevronRight className="w-5 h-5" />
                        </button>
                        <button
                          onClick={() => setActiveVideo(null)}
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-white/40 hover:text-white hover:bg-white/[0.06] transition-all"
                        >
                          <X className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Up Next Sidebar (desktop only) */}
              <div className="hidden lg:block w-80 flex-shrink-0">
                <div className="rounded-2xl overflow-hidden" style={{ background: 'rgba(50, 16, 252, 0.08)', border: '1px solid rgba(50, 16, 252, 0.2)' }}>
                  <div className="px-4 py-3 border-b border-white/[0.06]">
                    <p className="text-xs font-semibold text-[#727CFF]/60 uppercase tracking-wider">Up Next</p>
                  </div>
                  <div className="max-h-[400px] overflow-y-auto">
                    {filteredVideos.filter(v => v.id !== activeVideo.id).slice(0, 8).map((video) => (
                      <div
                        key={video.id}
                        className="flex gap-3 p-3 cursor-pointer hover:bg-white/[0.04] transition-colors border-b border-white/[0.04] last:border-b-0"
                        onClick={() => setActiveVideo(video)}
                      >
                        <div className="relative w-24 h-16 rounded-lg overflow-hidden flex-shrink-0">
                          {video.thumbnail_url ? (
                            <img src={video.thumbnail_url} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full bg-gradient-to-br from-[#3210FC] to-[#727CFF]" />
                          )}
                          {video.duration_minutes && (
                            <div className="absolute bottom-1 right-1 bg-black/80 text-white text-[9px] px-1 py-0.5 rounded font-medium">
                              {video.duration_minutes}m
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-white line-clamp-2 leading-tight">{video.title}</p>
                          {video.speaker_name && (
                            <p className="text-[10px] text-[#727CFF]/50 mt-1">{video.speaker_name}</p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Section Label */}
      {filteredVideos.length > 0 && (
        <div className="px-4 max-w-7xl mx-auto mb-3">
          <p className="text-xs font-semibold text-[#727CFF]/50 uppercase tracking-wider">
            {activeVideo ? 'All Videos' : 'More Videos'}
          </p>
        </div>
      )}

      {/* Video Grid */}
      <div className="px-4 max-w-7xl mx-auto grid md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {filteredVideos.slice(activeVideo ? 0 : 1).map((video, index) => (
          <motion.div
            key={video.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.05 }}
          >
            <div
              className={`d216-card-hover overflow-hidden rounded-2xl group cursor-pointer transition-all ${
                activeVideo?.id === video.id ? 'ring-2 ring-[#3210FC] shadow-lg shadow-[#3210FC]/20' : ''
              }`}
              style={{
                background: 'rgba(50, 16, 252, 0.1)',
                border: `1px solid ${activeVideo?.id === video.id ? 'rgba(50, 16, 252, 0.6)' : 'rgba(50, 16, 252, 0.3)'}`,
                borderRadius: 12,
              }}
              onClick={() => setActiveVideo(video)}
            >
              <div className="flex gap-3 p-3">
                <div className="flex-shrink-0">
                  <div className="relative w-36 h-24 rounded-xl overflow-hidden">
                    {video.thumbnail_url ? (
                      <img src={video.thumbnail_url} alt={video.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-[#3210FC] to-[#727CFF] flex items-center justify-center">
                        <PlayCircle className="w-12 h-12 text-white opacity-70" />
                      </div>
                    )}
                    {/* Play overlay on hover */}
                    <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <div className="w-10 h-10 rounded-full bg-[#3210FC]/80 backdrop-blur-sm flex items-center justify-center">
                        <PlayCircle className="w-5 h-5 text-white" />
                      </div>
                    </div>
                    {video.duration_minutes && (
                      <div className="absolute bottom-1.5 right-1.5 bg-black/80 text-white text-[10px] px-1.5 py-0.5 rounded-md flex items-center gap-1 font-medium backdrop-blur-sm">
                        <Clock className="w-2.5 h-2.5" />
                        {video.duration_minutes}min
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex-1 min-w-0">
                  <h3 className="d216-heading font-semibold text-white text-sm mb-1 line-clamp-2 group-hover:text-[#727CFF] transition-colors">{video.title}</h3>
                  {video.speaker_name && (
                    <p className="text-xs text-[#727CFF]/60 mb-1.5">{video.speaker_name}</p>
                  )}
                  {video.category && (
                    <span className={`d216-badge-${video.category} text-[9px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full inline-block`}>
                      {getCategoryLabel(video.category)}
                    </span>
                  )}
                </div>

                {isAdmin && (
                  <div className="flex flex-col gap-1" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => {
                        setEditingVideo(video);
                        setShowForm(true);
                      }}
                      className="w-8 h-8 rounded-xl flex items-center justify-center text-white/30 hover:text-[#3210FC] hover:bg-white/[0.04] transition-all"
                    >
                      <Edit className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => {
                        if (confirm('Delete this video?')) {
                          deleteVideoMutation.mutate(video.id);
                        }
                      }}
                      className="w-8 h-8 rounded-xl flex items-center justify-center text-white/30 hover:text-red-400 hover:bg-red-500/10 transition-all"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {filteredVideos.length === 0 && !isLoading && (
        <div className="text-center py-24">
          <div className="w-16 h-16 rounded-2xl bg-white/[0.04] flex items-center justify-center mx-auto mb-5">
            <PlayCircle className="w-8 h-8 text-[#727CFF]" />
          </div>
          <p className="text-white/60 text-lg font-medium mb-1">No videos found</p>
          <p className="text-white/30 text-sm">Try adjusting your search or filters</p>
        </div>
      )}

      {showForm && <VideoFormDialog />}
    </div>
  );
}