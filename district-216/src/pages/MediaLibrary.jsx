import React, { useState } from "react";
import { supabase } from "@/api/supabaseClient";
import { useAuth } from "@/lib/AuthContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { hasRole } from "@/lib/roles";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { 
  Image, Upload, Trash2, Edit, Plus, Search, X, Shield, 
  FileText, Video, Music, File, Download, Eye, Check
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";

export default function MediaLibrary() {
  const [showUploadDialog, setShowUploadDialog] = useState(false);
  const [editingMedia, setEditingMedia] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState("all");
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [selectedFiles, setSelectedFiles] = useState([]);

  const queryClient = useQueryClient();

  const { user, isLoadingAuth: isLoadingUser } = useAuth();

  const { data: mediaFiles, isLoading } = useQuery({
    queryKey: ['media-files'],
    queryFn: async () => {
      const { data } = await supabase.from('media_files').select('*').order('created_date', { ascending: false });
      return data || [];
    },
    initialData: [],
  });

  const createMediaMutation = useMutation({
    mutationFn: async (mediaData) => {
      const { data, error } = await supabase.from('media_files').insert(mediaData).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['media-files'] });
    },
  });

  const updateMediaMutation = useMutation({
    mutationFn: async ({ id, data }) => {
      const { data: result, error } = await supabase.from('media_files').update(data).eq('id', id).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['media-files'] });
      setEditingMedia(null);
      toast.success('Media updated successfully');
    },
  });

  const deleteMediaMutation = useMutation({
    mutationFn: async (id) => {
      const { error } = await supabase.from('media_files').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['media-files'] });
      toast.success('Media deleted successfully');
    },
  });

  if (isLoadingUser) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-[#3210FC]/30 border-t-[#3210FC] rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!hasRole(user, 'admin')) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <Card className="d216-glass rounded-2xl p-8 text-center max-w-md w-full">
          <Shield className="w-16 h-16 text-[#727CFF] mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-white mb-2">Access Denied</h1>
          <p className="text-[#727CFF]">Only admins can access the media library.</p>
        </Card>
      </div>
    );
  }

  const handleFileSelect = (e) => {
    const files = Array.from(e.target.files || []);
    setSelectedFiles(files);
  };

  const handleUpload = async () => {
    if (selectedFiles.length === 0) {
      toast.error('Please select files to upload');
      return;
    }

    setUploading(true);
    setUploadProgress(0);

    try {
      for (let i = 0; i < selectedFiles.length; i++) {
        const file = selectedFiles[i];
        
        // Upload file to Supabase Storage
        const fileName = `${Date.now()}-${file.name}`;
        const { data: uploadData, error: uploadError } = await supabase.storage.from('media').upload(fileName, file);
        if (uploadError) throw uploadError;
        const { data: { publicUrl } } = supabase.storage.from('media').getPublicUrl(fileName);
        const file_url = publicUrl;
        
        // Determine file type
        const fileType = file.type.startsWith('image/') ? 'image' : 
                        file.type.startsWith('video/') ? 'video' :
                        file.type.startsWith('audio/') ? 'audio' : 'document';

        // Save to database
        await createMediaMutation.mutateAsync({
          title: file.name,
          file_url,
          file_type: fileType,
          file_size: file.size,
          category: "general"
        });

        // Update progress
        setUploadProgress(Math.round(((i + 1) / selectedFiles.length) * 100));
      }

      toast.success(`${selectedFiles.length} file(s) uploaded successfully!`);
      setShowUploadDialog(false);
      setSelectedFiles([]);
      setUploadProgress(0);
    } catch (error) {
      console.error('Upload error:', error);
      toast.error('Failed to upload files');
    } finally {
      setUploading(false);
    }
  };

  const getFileIcon = (fileType) => {
    switch (fileType) {
      case 'image': return Image;
      case 'video': return Video;
      case 'audio': return Music;
      case 'document': return FileText;
      default: return File;
    }
  };

  const formatFileSize = (bytes) => {
    if (!bytes) return 'Unknown size';
    const kb = bytes / 1024;
    if (kb < 1024) return `${kb.toFixed(1)} KB`;
    const mb = kb / 1024;
    if (mb < 1024) return `${mb.toFixed(1)} MB`;
    const gb = mb / 1024;
    return `${gb.toFixed(1)} GB`;
  };

  const filteredMedia = mediaFiles.filter(media => {
    const matchesSearch = media.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         media.category?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesTab = activeTab === 'all' || media.file_type === activeTab;
    return matchesSearch && matchesTab;
  });

  const getMediaCount = (type) => {
    if (type === 'all') return mediaFiles.length;
    return mediaFiles.filter(m => m.file_type === type).length;
  };

  return (
    <div className="min-h-screen d216-page-bottom">
      {/* Header */}
      <div className="px-4 lg:px-8 pt-8 pb-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-[#3210FC]/15 flex items-center justify-center">
                <Image className="w-7 h-7 text-[#727CFF]" />
              </div>
              <div>
                <p className="text-[#727CFF]/60 text-sm font-medium tracking-[0.15em] uppercase mb-2">ADMIN</p>
                <h1 className="d216-heading text-3xl font-bold text-white mb-2">Media Library</h1>
                <p className="text-white/40 text-[15px]">Manage all media files for District 216</p>
              </div>
            </div>
            <Button
              onClick={() => setShowUploadDialog(true)}
              className="bg-[#3210FC] hover:bg-[#3210FC]/90 text-white font-semibold w-full sm:w-auto"
            >
              <Plus className="w-4 h-4 mr-2" />
              Upload Media
            </Button>
          </div>
        </div>
      </div>

      <div className="px-4 lg:px-8 py-6">
        <div className="max-w-7xl mx-auto">
          {/* Search */}
          <div className="mb-6">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-[#727CFF]" />
              <Input
                placeholder="Search media..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 bg-white/[0.05] border-white/[0.08] text-white placeholder:text-white/25"
              />
            </div>
          </div>

          {/* Tabs */}
          <Tabs value={activeTab} onValueChange={setActiveTab} className="mb-6">
            <TabsList className="bg-white/[0.04] border border-white/[0.06] rounded-xl w-full flex-wrap h-auto p-1">
              <TabsTrigger 
                value="all" 
                className="rounded-lg data-[state=active]:bg-[#3210FC] data-[state=active]:text-white text-white/40 flex-1 min-w-[80px]"
              >
                <File className="w-4 h-4 mr-1" />
                All ({getMediaCount('all')})
              </TabsTrigger>
              <TabsTrigger 
                value="image" 
                className="rounded-lg data-[state=active]:bg-[#3210FC] data-[state=active]:text-white text-white/40 flex-1 min-w-[80px]"
              >
                <Image className="w-4 h-4 mr-1" />
                Images ({getMediaCount('image')})
              </TabsTrigger>
              <TabsTrigger 
                value="video" 
                className="rounded-lg data-[state=active]:bg-[#3210FC] data-[state=active]:text-white text-white/40 flex-1 min-w-[80px]"
              >
                <Video className="w-4 h-4 mr-1" />
                Videos ({getMediaCount('video')})
              </TabsTrigger>
              <TabsTrigger 
                value="audio" 
                className="rounded-lg data-[state=active]:bg-[#3210FC] data-[state=active]:text-white text-white/40 flex-1 min-w-[80px]"
              >
                <Music className="w-4 h-4 mr-1" />
                Audio ({getMediaCount('audio')})
              </TabsTrigger>
              <TabsTrigger 
                value="document" 
                className="rounded-lg data-[state=active]:bg-[#3210FC] data-[state=active]:text-white text-white/40 flex-1 min-w-[80px]"
              >
                <FileText className="w-4 h-4 mr-1" />
                Docs ({getMediaCount('document')})
              </TabsTrigger>
            </TabsList>
          </Tabs>

          {/* Media Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4">
            <AnimatePresence mode="popLayout">
              {filteredMedia.map((media, index) => {
                const IconComponent = getFileIcon(media.file_type);
                return (
                  <motion.div
                    key={media.id}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={{ delay: index * 0.02 }}
                    layout
                  >
                    <Card className="d216-glass rounded-2xl overflow-hidden group hover:border-[#3210FC] transition-all">
                      <div className="relative aspect-square">
                        {media.file_type === 'image' ? (
                          <img src={media.file_url} alt={media.title} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-[#3210FC] to-[#727CFF] flex items-center justify-center">
                            <IconComponent className="w-12 h-12 text-white opacity-70" />
                          </div>
                        )}
                        
                        {/* Hover Actions */}
                        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            className="text-white hover:bg-white/20 h-8 w-8"
                            onClick={() => window.open(media.file_url, '_blank')}
                          >
                            <Eye className="w-4 h-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="text-white hover:bg-white/20 h-8 w-8"
                            onClick={() => setEditingMedia(media)}
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="text-red-400 hover:bg-red-500/20 h-8 w-8"
                            onClick={() => {
                              if (confirm('Delete this media file?')) {
                                deleteMediaMutation.mutate(media.id);
                              }
                            }}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                      <div className="p-2">
                        <p className="text-sm text-white truncate">{media.title}</p>
                        <div className="flex items-center justify-between mt-1">
                          <Badge className="bg-[#3210FC]/50 text-white text-xs">{media.category}</Badge>
                          <span className="text-xs text-[#727CFF]">{formatFileSize(media.file_size)}</span>
                        </div>
                      </div>
                    </Card>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>

          {filteredMedia.length === 0 && !isLoading && (
            <div className="text-center py-20">
              <Image className="w-16 h-16 text-[#727CFF] mx-auto mb-4" />
              <p className="text-white/80 text-lg mb-2">No media files found</p>
              <p className="text-[#727CFF] text-sm">Upload your first media file to get started</p>
            </div>
          )}
        </div>
      </div>

      {/* Upload Dialog */}
      <Dialog open={showUploadDialog} onOpenChange={(open) => {
        if (!uploading) {
          setShowUploadDialog(open);
          if (!open) {
            setSelectedFiles([]);
            setUploadProgress(0);
          }
        }
      }}>
        <DialogContent className="bg-[#0f0a2e] border-white/[0.08] max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-white text-2xl">Upload Media</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-4">
            <div>
              <label className="block text-sm text-[#727CFF] mb-2">Select Files</label>
              <div className="border-2 border-dashed border-white/[0.08] rounded-lg p-8 text-center hover:border-[#3210FC] transition-all">
                <input
                  type="file"
                  onChange={handleFileSelect}
                  multiple
                  disabled={uploading}
                  className="hidden"
                  id="file-upload-input"
                  accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.txt"
                />
                <label htmlFor="file-upload-input" className="cursor-pointer">
                  {uploading ? (
                    <div className="space-y-4">
                      <Upload className="w-12 h-12 text-[#3210FC] mx-auto animate-pulse" />
                      <p className="text-white mb-2">Uploading files...</p>
                      <Progress value={uploadProgress} className="h-2" />
                      <p className="text-[#727CFF] text-sm">{uploadProgress}% complete</p>
                    </div>
                  ) : selectedFiles.length > 0 ? (
                    <div className="space-y-3">
                      <Check className="w-12 h-12 text-green-400 mx-auto" />
                      <p className="text-white mb-2">{selectedFiles.length} file(s) selected</p>
                      <div className="max-h-32 overflow-y-auto space-y-1">
                        {selectedFiles.map((file, idx) => (
                          <div key={idx} className="text-sm text-[#727CFF] flex items-center justify-between bg-white/[0.04] px-3 py-2 rounded">
                            <span className="truncate">{file.name}</span>
                            <span className="text-xs ml-2">{formatFileSize(file.size)}</span>
                          </div>
                        ))}
                      </div>
                      <p className="text-[#727CFF] text-sm">Click to select different files</p>
                    </div>
                  ) : (
                    <div>
                      <Upload className="w-12 h-12 text-[#3210FC] mx-auto mb-4" />
                      <p className="text-white mb-2">Click to upload or drag and drop</p>
                      <p className="text-sm text-[#727CFF]">
                        Images, Videos, Audio, Documents
                      </p>
                      <p className="text-xs text-[#727CFF] mt-2">
                        Supports large files up to 100MB
                      </p>
                    </div>
                  )}
                </label>
              </div>
            </div>

            <div className="flex gap-3 pt-4">
              <Button
                variant="outline"
                onClick={() => {
                  setShowUploadDialog(false);
                  setSelectedFiles([]);
                  setUploadProgress(0);
                }}
                disabled={uploading}
                className="flex-1 border-white/[0.08] text-[#727CFF]"
              >
                Cancel
              </Button>
              <Button
                onClick={handleUpload}
                disabled={uploading || selectedFiles.length === 0}
                className="flex-1 bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
              >
                {uploading ? 'Uploading...' : `Upload ${selectedFiles.length > 0 ? `(${selectedFiles.length})` : ''}`}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      {editingMedia && (
        <Dialog open={!!editingMedia} onOpenChange={() => setEditingMedia(null)}>
          <DialogContent className="bg-[#0f0a2e] border-white/[0.08] max-w-2xl">
            <DialogHeader>
              <DialogTitle className="text-white text-2xl">Edit Media</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-4">
              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Title</label>
                <Input
                  value={editingMedia.title}
                  onChange={(e) => setEditingMedia({...editingMedia, title: e.target.value})}
                  className="bg-white/[0.05] border-white/[0.08] text-white"
                />
              </div>
              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Description</label>
                <Textarea
                  value={editingMedia.description || ''}
                  onChange={(e) => setEditingMedia({...editingMedia, description: e.target.value})}
                  className="bg-white/[0.05] border-white/[0.08] text-white h-24"
                />
              </div>
              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Category</label>
                <Select 
                  value={editingMedia.category} 
                  onValueChange={(value) => setEditingMedia({...editingMedia, category: value})}
                >
                  <SelectTrigger className="bg-white/[0.05] border-white/[0.08] text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="event">Event</SelectItem>
                    <SelectItem value="article">Article</SelectItem>
                    <SelectItem value="logo">Logo</SelectItem>
                    <SelectItem value="marketing">Marketing</SelectItem>
                    <SelectItem value="general">General</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex gap-3 pt-4">
                <Button
                  variant="outline"
                  onClick={() => setEditingMedia(null)}
                  className="flex-1 border-white/[0.08] text-[#727CFF]"
                >
                  Cancel
                </Button>
                <Button
                  onClick={() => updateMediaMutation.mutate({ id: editingMedia.id, data: editingMedia })}
                  className="flex-1 bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
                >
                  Save Changes
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}