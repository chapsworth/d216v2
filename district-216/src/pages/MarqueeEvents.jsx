
import React, { useState } from "react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { supabase } from "@/api/supabaseClient";
import { useAuth } from "@/lib/AuthContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Instagram, Facebook, Twitter, Youtube, Linkedin, Music, Edit, Calendar } from "lucide-react";
import { motion } from "framer-motion";
import { format } from "date-fns";
import { toast } from "sonner";
import ImageUpload from "../components/shared/ImageUpload";

export default function MarqueeEvents() {
  const [editingEvent, setEditingEvent] = useState(null);
  const queryClient = useQueryClient();

  const { user } = useAuth();

  const isAdmin = user?.role === 'admin';

  const { data: marqueeEvents } = useQuery({
    queryKey: ['marquee-events'],
    queryFn: async () => {
      const { data } = await supabase.from('events').select('*').eq('event_type', 'marquee').order('date', { ascending: false });
      return data || [];
    },
    initialData: [],
  });

  const { data: marqueeArticles } = useQuery({
    queryKey: ['marquee-articles'],
    queryFn: async () => {
      const { data } = await supabase.from('articles').select('*').order('published_date', { ascending: false });
      const articles = data || [];
      return articles.filter(a => a.tags?.includes('marquee event'));
    },
    initialData: [],
  });

  const { data: allArticles } = useQuery({
    queryKey: ['all-articles'],
    queryFn: async () => {
      const { data } = await supabase.from('articles').select('*').order('published_date', { ascending: false });
      return data || [];
    },
    initialData: [],
  });

  const updateEventMutation = useMutation({
    mutationFn: async ({ id, data }) => {
      const { data: result, error } = await supabase.from('events').update(data).eq('id', id).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['marquee-events'] });
      queryClient.invalidateQueries({ queryKey: ['events'] });
      setEditingEvent(null);
      toast.success('Event updated!');
    },
  });

  const upcomingEvents = marqueeEvents.filter(e => new Date(e.date) >= new Date());
  const pastEvents = marqueeEvents.filter(e => new Date(e.date) < new Date());

  const EditEventImageDialog = () => {
    const [imageUrl, setImageUrl] = useState('');

    React.useEffect(() => {
      if (editingEvent) {
        setImageUrl(editingEvent.image_url || '');
      }
    }, [editingEvent]);

    if (!editingEvent) return null;

    const handleSave = () => {
      updateEventMutation.mutate({
        id: editingEvent.id,
        data: { image_url: imageUrl }
      });
    };

    return (
      <Dialog open={!!editingEvent} onOpenChange={() => setEditingEvent(null)}>
        <DialogContent className="bg-[#0f0a2e] border-white/[0.08] max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-white">Edit Event Image</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <h3 className="text-white font-semibold mb-2">{editingEvent.title}</h3>
              <p className="text-[#727CFF] text-sm mb-4">
                {format(new Date(editingEvent.date), "MMMM d, yyyy")}
              </p>
            </div>
            
            {imageUrl && (
              <div className="mb-4">
                <p className="text-sm text-[#727CFF] mb-2">Current Image:</p>
                <img src={imageUrl} alt="Preview" className="w-full h-48 object-cover rounded-lg" />
              </div>
            )}
            
            <ImageUpload
              value={imageUrl}
              onChange={(url) => {
                console.log('Image uploaded:', url);
                setImageUrl(url);
              }}
              label="Event Poster Image"
            />

            <div className="flex gap-3 pt-4">
              <Button
                variant="outline"
                onClick={() => setEditingEvent(null)}
                className="flex-1 border-white/[0.08] text-[#727CFF]"
              >
                Cancel
              </Button>
              <Button
                onClick={handleSave}
                disabled={updateEventMutation.isPending}
                className="flex-1 bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
              >
                {updateEventMutation.isPending ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    );
  };

  return (
    <div className="min-h-screen bg-black">
      {/* Top Announcement Banner */}
      {upcomingEvents[0] && (
        <div className="bg-[#4a5dff] text-white text-center py-3 px-4">
          <p className="text-sm md:text-base font-medium">
            {upcomingEvents[0].title.toUpperCase()} · {format(new Date(upcomingEvents[0].date), "MMMM d, yyyy").toUpperCase()}
          </p>
        </div>
      )}

      {/* Hero Section */}
      <div className="relative h-[70vh] overflow-hidden">
        <img 
          src="/images/header-banner.png"
          alt="Marquee Events"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-black/50 to-black" />
        <div className="absolute inset-0 flex items-center justify-center text-center px-4">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="max-w-5xl"
          >
            <div className="text-[#a8b3ff] text-xl md:text-2xl font-light mb-6 tracking-[0.2em]">
              D216
            </div>
            <h1 className="text-5xl md:text-7xl lg:text-8xl font-bold text-white mb-8 tracking-tight">
              MARQUEE EVENTS
            </h1>
            <p className="text-white text-base md:text-xl max-w-4xl mx-auto font-light leading-relaxed">
              Fireside Chat · Discussion Panel · Art · Projections · Live Music<br/>
              Dinner · Elixirs · Networking · Immersive Experiences · Community
            </p>
          </motion.div>
        </div>
      </div>

      {/* 2025 Marquee Events Posters */}
      {pastEvents.filter(e => new Date(e.date).getFullYear() === 2025).length > 0 && (
        <section className="py-20 px-4" style={{
          background: 'linear-gradient(180deg, #7b8fff 0%, #a8b3ff 100%)'
        }}>
          <div className="max-w-7xl mx-auto">
            <h2 className="text-5xl md:text-6xl font-light text-white text-center mb-16 tracking-wide">
              2025 MARQUEE EVENTS
            </h2>
            
            <div className="grid md:grid-cols-3 gap-12 max-w-5xl mx-auto">
              {pastEvents.filter(e => new Date(e.date).getFullYear() === 2025).slice(0, 3).map((event, index) => (
                <motion.div
                  key={event.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1 }}
                  className="text-center"
                >
                  <div className="group cursor-pointer relative">
                    {isAdmin && (
                      <Button
                        size="icon"
                        variant="ghost"
                        className="absolute top-2 right-2 z-10 opacity-0 group-hover:opacity-100 transition-opacity bg-black/50 hover:bg-black/70 text-white h-8 w-8"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setEditingEvent(event);
                        }}
                      >
                        <Edit className="w-4 h-4" />
                      </Button>
                    )}
                    
                    <Link to={`${createPageUrl("Events")}?event=${event.id}`}>
                      {event.image_url ? (
                        <div className="relative h-96 overflow-hidden rounded-xl mb-6 shadow-2xl border-8 border-white">
                          <img 
                            src={event.image_url}
                            alt={event.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        </div>
                      ) : (
                        <div className="relative h-96 bg-gradient-to-br from-red-600 to-purple-600 rounded-xl mb-6 shadow-2xl border-8 border-white flex items-center justify-center">
                          <div className="text-white text-center p-6">
                            <p className="text-xl font-bold mb-2">
                              {event.title}
                            </p>
                            <p className="text-lg">
                              {format(new Date(event.date), "MMMM d, yyyy")}
                            </p>
                          </div>
                        </div>
                      )}
                      <p className="text-2xl font-normal text-white tracking-wider">
                        PAST EVENT
                      </p>
                    </Link>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Upcoming Events */}
      {upcomingEvents.length > 0 && (
        <section className="py-20 px-4 bg-black">
          <div className="max-w-6xl mx-auto text-center">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <h2 className="text-4xl md:text-5xl lg:text-6xl font-light text-white mb-16">
                Upcoming {new Date(upcomingEvents[0].date).getFullYear()} Marquee Events
              </h2>
              
              {upcomingEvents.map((event, index) => (
                <motion.div
                  key={event.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.2 }}
                  className="mb-12"
                >
                  <h3 className="text-3xl md:text-4xl lg:text-5xl font-bold text-white mb-3">
                    {event.title.toUpperCase()}
                  </h3>
                  <p className="text-2xl md:text-3xl text-[#a8b3ff] font-light">
                    ({format(new Date(event.date), "MMMM d, yyyy").toUpperCase()})
                  </p>
                </motion.div>
              ))}

              <div className="flex flex-col sm:flex-row gap-6 justify-center mt-16">
                <Link to={createPageUrl("Memberships")}>
                  <Button className="bg-[#6b7aff] hover:bg-[#5a6ce6] text-white px-12 py-6 text-lg rounded-md font-medium">
                    Become A Member
                  </Button>
                </Link>
                <Button 
                  className="bg-[#6b7aff] hover:bg-[#5a6ce6] text-white px-12 py-6 text-lg rounded-md font-medium"
                >
                  Become A Sponsor
                </Button>
              </div>
            </motion.div>
          </div>
        </section>
      )}

      {/* Past Marquee Events Blog Grid */}
      <section className="py-20 px-4 bg-black">
        <div className="max-w-7xl mx-auto">
          <h2 className="text-4xl md:text-5xl font-light text-white text-center mb-16">
            PAST MARQUEE EVENTS
          </h2>
          
          <div className="grid md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {allArticles.length > 0 ? allArticles.map((article, index) => (
              <motion.div
                key={article.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
              >
                <Link to={createPageUrl(`ArticleView?id=${article.id}`)}>
                  <Card className="group cursor-pointer bg-black border-gray-800 hover:border-[#7b8fff] transition-all overflow-hidden">
                    <div className="relative aspect-[4/3] overflow-hidden">
                      <img 
                        src={article.cover_image_url}
                        alt={article.title}
                        className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black via-black/50 to-transparent" />
                    </div>
                    
                    <div className="p-6">
                      <div className="flex items-center gap-2 text-sm text-[#a8b3ff] mb-3">
                        <Calendar className="w-4 h-4" />
                        {format(new Date(article.published_date), "MMMM d, yyyy")}
                      </div>
                      
                      <h3 className="text-xl font-bold text-white mb-3 group-hover:text-[#7b8fff] transition-colors line-clamp-2">
                        {article.title}
                      </h3>
                      
                      <p className="text-gray-400 text-sm line-clamp-3 mb-4">
                        {article.excerpt}
                      </p>
                      
                      <div className="flex items-center text-[#7b8fff] text-sm font-medium">
                        Read More →
                      </div>
                    </div>
                  </Card>
                </Link>
              </motion.div>
            )) : (
              <div className="col-span-3 text-center py-20">
                <p className="text-gray-400 text-lg">No past events found</p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Newsletter & Footer */}
      <section className="py-20 px-4 bg-gradient-to-b from-black to-[#1a0d3e]">
        <div className="max-w-4xl mx-auto">
          {/* Newsletter */}
          <div className="text-center mb-16">
            <h2 className="text-4xl md:text-5xl font-light text-white mb-4">
              D216 NEWSLETTER
            </h2>
            <p className="text-[#a8b3ff] text-lg mb-8">
              Weekly events, updates, recaps & offers.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 max-w-xl mx-auto">
              <input
                type="email"
                placeholder="Email Address"
                className="flex-1 px-6 py-4 rounded-md text-gray-900 bg-white"
              />
              <Button className="bg-[#6b7aff] hover:bg-[#5a6ce6] text-white px-8 py-4 text-lg rounded-md">
                Subscribe
              </Button>
            </div>
          </div>

          {/* District216 Info */}
          <div className="text-center mb-12">
            <h3 className="text-3xl font-light text-white mb-4">District216</h3>
            <p className="text-[#a8b3ff] mb-2">216 E. Gutierrez Street</p>
            <p className="text-[#a8b3ff] mb-4">Santa Barbara, CA 93101</p>
            <a href="tel:8053605210" className="text-[#6b7aff] hover:text-[#5a6ce6] text-lg">
              (805) 360-5210
            </a>
          </div>

          {/* Social Icons */}
          <div className="flex justify-center gap-4 mb-12">
            <a href="#" className="w-12 h-12 bg-white/10 rounded-full flex items-center justify-center hover:bg-[#6b7aff] transition-colors">
              <Instagram className="w-5 h-5 text-white" />
            </a>
            <a href="#" className="w-12 h-12 bg-white/10 rounded-full flex items-center justify-center hover:bg-[#6b7aff] transition-colors">
              <Facebook className="w-5 h-5 text-white" />
            </a>
            <a href="#" className="w-12 h-12 bg-white/10 rounded-full flex items-center justify-center hover:bg-[#6b7aff] transition-colors">
              <Twitter className="w-5 h-5 text-white" />
            </a>
            <a href="#" className="w-12 h-12 bg-white/10 rounded-full flex items-center justify-center hover:bg-[#6b7aff] transition-colors">
              <Youtube className="w-5 h-5 text-white" />
            </a>
            <a href="#" className="w-12 h-12 bg-white/10 rounded-full flex items-center justify-center hover:bg-[#6b7aff] transition-colors">
              <Linkedin className="w-5 h-5 text-white" />
            </a>
            <a href="#" className="w-12 h-12 bg-white/10 rounded-full flex items-center justify-center hover:bg-[#6b7aff] transition-colors">
              <Music className="w-5 h-5 text-white" />
            </a>
          </div>

          {/* Footer Links */}
          <div className="text-center text-sm text-[#a8b3ff] space-x-4 mb-8 flex flex-wrap justify-center gap-y-2">
            <Link to={createPageUrl("About")} className="hover:text-white">D216 Manifesto</Link>
            <span>•</span>
            <a href="#" className="hover:text-white">Community Guidelines</a>
            <span>•</span>
            <a href="#" className="hover:text-white">TDH FAQs</a>
            <span>•</span>
            <a href="#" className="hover:text-white">Speaker Submissions</a>
            <span>•</span>
            <a href="#" className="hover:text-white">Sponsor Submissions</a>
            <span>•</span>
            <a href="#" className="hover:text-white">Contact</a>
          </div>

          {/* Copyright */}
          <div className="text-center text-sm text-[#a8b3ff]">
            <p className="mb-2 italic">"The trick was to surrender to the flow"</p>
            <p>All Rights Reserved · © 2025 District216</p>
          </div>
        </div>
      </section>

      <EditEventImageDialog />
    </div>
  );
}
