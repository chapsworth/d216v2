import React, { useState } from "react";
import { supabase } from "@/api/supabaseClient";
import { useAuth } from "@/lib/AuthContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { BookOpen, Calendar, User, Plus, Edit, Trash2 } from "lucide-react";
import { format } from "date-fns";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { toast } from "sonner";
import ImageUpload from "../components/shared/ImageUpload";

export default function Journal() {
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [editingArticle, setEditingArticle] = useState(null);
  const queryClient = useQueryClient();

  const { data: articles, isLoading } = useQuery({
    queryKey: ['articles'],
    queryFn: async () => {
      const { data } = await supabase.from('articles').select('*').order('published_date', { ascending: false });
      return data || [];
    },
    initialData: [],
  });

  const { user } = useAuth();

  const isAdmin = user?.role === 'admin';

  const createArticleMutation = useMutation({
    mutationFn: async (data) => {
      const { data: result, error } = await supabase.from('articles').insert(data).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['articles'] });
      setShowForm(false);
      setEditingArticle(null);
      toast.success('Article created!');
    },
  });

  const updateArticleMutation = useMutation({
    mutationFn: async ({ id, data }) => {
      const { data: result, error } = await supabase.from('articles').update(data).eq('id', id).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['articles'] });
      setShowForm(false);
      setEditingArticle(null);
      toast.success('Article updated!');
    },
  });

  const deleteArticleMutation = useMutation({
    mutationFn: async (id) => {
      const { error } = await supabase.from('articles').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['articles'] });
      toast.success('Article deleted!');
    },
  });

  const filteredArticles = selectedCategory === "all"
    ? articles
    : articles.filter(article => article.category === selectedCategory);

  const categoryColors = {
    research: "bg-blue-600",
    community: "bg-[#3210FC]",
    healing: "bg-green-600",
    policy: "bg-orange-600",
    culture: "bg-pink-600",
    science: "bg-cyan-600"
  };

  const ArticleFormDialog = () => {
    const [formData, setFormData] = useState({
      title: editingArticle?.title || '',
      content: editingArticle?.content || '',
      excerpt: editingArticle?.excerpt || '',
      cover_image_url: editingArticle?.cover_image_url || '',
      author_name: editingArticle?.author_name || user?.full_name || '',
      category: editingArticle?.category || 'research',
      published_date: editingArticle?.published_date || new Date().toISOString().split('T')[0],
      tags: editingArticle?.tags?.join(', ') || ''
    });

    const handleSubmit = (e) => {
      e.preventDefault();
      const articleData = {
        ...formData,
        tags: formData.tags.split(',').map(t => t.trim()).filter(Boolean)
      };

      if (editingArticle) {
        updateArticleMutation.mutate({ id: editingArticle.id, data: articleData });
      } else {
        createArticleMutation.mutate(articleData);
      }
    };

    return (
      <Dialog open={showForm} onOpenChange={(open) => {
        setShowForm(open);
        if (!open) setEditingArticle(null);
      }}>
        <DialogContent className="bg-[#0f0a2e] border-white/[0.08] max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-white text-2xl">
              {editingArticle ? 'Edit Article' : 'Create Article'}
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
              <label className="block text-sm text-[#727CFF] mb-2">Excerpt</label>
              <Textarea
                value={formData.excerpt}
                onChange={(e) => setFormData({...formData, excerpt: e.target.value})}
                className="bg-white/[0.05] border-white/[0.08] text-white h-20"
                placeholder="Short description of the article..."
              />
            </div>

            <div>
              <label className="block text-sm text-[#727CFF] mb-2">Content (Markdown) *</label>
              <Textarea
                value={formData.content}
                onChange={(e) => setFormData({...formData, content: e.target.value})}
                className="bg-white/[0.05] border-white/[0.08] text-white h-64 font-mono text-sm"
                required
              />
            </div>

            <ImageUpload
              value={formData.cover_image_url}
              onChange={(url) => setFormData({...formData, cover_image_url: url})}
              label="Cover Image"
            />

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Category</label>
                <Select value={formData.category} onValueChange={(val) => setFormData({...formData, category: val})}>
                  <SelectTrigger className="bg-white/[0.05] border-white/[0.08] text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="research">Research</SelectItem>
                    <SelectItem value="community">Community</SelectItem>
                    <SelectItem value="healing">Healing</SelectItem>
                    <SelectItem value="policy">Policy</SelectItem>
                    <SelectItem value="culture">Culture</SelectItem>
                    <SelectItem value="science">Science</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Published Date</label>
                <Input
                  type="date"
                  value={formData.published_date}
                  onChange={(e) => setFormData({...formData, published_date: e.target.value})}
                  className="bg-white/[0.05] border-white/[0.08] text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm text-[#727CFF] mb-2">Author Name</label>
              <Input
                value={formData.author_name}
                onChange={(e) => setFormData({...formData, author_name: e.target.value})}
                className="bg-white/[0.05] border-white/[0.08] text-white"
              />
            </div>

            <div>
              <label className="block text-sm text-[#727CFF] mb-2">Tags (comma separated)</label>
              <Input
                value={formData.tags}
                onChange={(e) => setFormData({...formData, tags: e.target.value})}
                className="bg-white/[0.05] border-white/[0.08] text-white"
                placeholder="psychedelics, research, mental health"
              />
            </div>

            <div className="flex gap-3 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setShowForm(false);
                  setEditingArticle(null);
                }}
                className="flex-1 border-white/[0.08] text-[#727CFF]"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createArticleMutation.isPending || updateArticleMutation.isPending}
                className="flex-1 bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
              >
                {editingArticle ? 'Update Article' : 'Create Article'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    );
  };

  return (
    <div className="d216-page-bottom">
      {/* Header */}
      <div className="px-4 lg:px-8 pt-8 pb-6 max-w-7xl mx-auto">
        <div className="flex justify-between items-start">
          <div>
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <div className="w-14 h-14 rounded-2xl bg-[#3210FC]/15 flex items-center justify-center mb-5">
                <BookOpen className="w-7 h-7 text-[#3210FC]" />
              </div>
              <p className="text-[#727CFF]/60 text-sm font-medium tracking-[0.15em] uppercase mb-2">Journal</p>
              <h1 className="d216-heading text-3xl md:text-4xl font-bold text-white mb-3">
                From The Journal
              </h1>
              <p className="text-white/40 text-[15px]">
                Insights, research, and stories from the psychedelic community
              </p>
            </motion.div>
          </div>
          {isAdmin && (
            <button
              onClick={() => {
                setEditingArticle(null);
                setShowForm(true);
              }}
              className="d216-btn-primary rounded-xl px-4 py-2.5 text-sm font-medium flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Create
            </button>
          )}
        </div>
      </div>

      {/* Category Filter */}
      <div className="px-4 mb-8 overflow-x-auto max-w-7xl mx-auto">
        <Tabs value={selectedCategory} onValueChange={setSelectedCategory}>
          <TabsList className="bg-white/[0.04] border border-white/[0.06] rounded-xl p-1 flex-wrap justify-center">
            {['all', 'research', 'community', 'healing', 'policy', 'culture', 'science'].map(cat => (
              <TabsTrigger 
                key={cat} 
                value={cat} 
                className="text-xs rounded-lg data-[state=active]:bg-[#3210FC] data-[state=active]:text-white text-white/40 capitalize"
              >
                {cat === 'all' ? 'All' : cat}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>

      {/* Articles Grid */}
      <div className="px-4 lg:px-8 max-w-7xl mx-auto grid md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
        {filteredArticles.map((article, index) => (
          <motion.div
            key={article.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.08 }}
          >
            <div className="d216-card-hover overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.03] backdrop-blur-sm group">
              {article.cover_image_url && (
                <div className="relative h-48 overflow-hidden">
                  <img 
                    src={article.cover_image_url}
                    alt={article.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0f0a2e] via-[#0f0a2e]/40 to-transparent" />
                </div>
              )}
              
              <div className="p-5">
                <div className="flex justify-between items-start mb-3">
                  <div className="flex-1">
                    {article.category && (
                      <span className={`inline-block ${categoryColors[article.category]} text-white text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-md mb-3`}>
                        {article.category}
                      </span>
                    )}
                    
                    <Link to={createPageUrl(`ArticleView?id=${article.id}`)}>
                      <h3 className="d216-heading text-xl font-bold text-white mb-3 line-clamp-2 hover:text-[#727CFF] transition-colors">
                        {article.title}
                      </h3>
                    </Link>
                    
                    <p className="text-white/40 text-sm mb-4 line-clamp-3 leading-relaxed">
                      {article.excerpt}
                    </p>
                    
                    <div className="flex items-center gap-4 text-xs text-white/30">
                      {article.author_name && (
                        <div className="flex items-center gap-1.5">
                          <User className="w-3 h-3" />
                          {article.author_name}
                        </div>
                      )}
                      {article.published_date && (
                        <div className="flex items-center gap-1.5">
                          <Calendar className="w-3 h-3" />
                          {format(new Date(article.published_date), "MMM d, yyyy")}
                        </div>
                      )}
                    </div>
                  </div>

                  {isAdmin && (
                    <div className="flex gap-1 ml-4">
                      <button
                        onClick={() => {
                          setEditingArticle(article);
                          setShowForm(true);
                        }}
                        className="w-9 h-9 rounded-xl flex items-center justify-center text-white/30 hover:text-[#3210FC] hover:bg-white/[0.04] transition-all"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => {
                          if (confirm('Delete this article?')) {
                            deleteArticleMutation.mutate(article.id);
                          }
                        }}
                        className="w-9 h-9 rounded-xl flex items-center justify-center text-white/30 hover:text-red-400 hover:bg-red-500/10 transition-all"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {filteredArticles.length === 0 && !isLoading && (
        <div className="text-center py-24">
          <div className="w-16 h-16 rounded-2xl bg-white/[0.04] flex items-center justify-center mx-auto mb-5">
            <BookOpen className="w-8 h-8 text-[#727CFF]" />
          </div>
          <p className="text-white/60 text-lg font-medium mb-1">No articles found</p>
          <p className="text-white/30 text-sm">Try selecting a different category</p>
        </div>
      )}

      {showForm && <ArticleFormDialog />}
    </div>
  );
}