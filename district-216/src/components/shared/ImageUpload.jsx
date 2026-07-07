
import React, { useState } from "react";
import { supabase } from "@/api/supabaseClient";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Upload, Image as ImageIcon, Link as LinkIcon, Loader2 } from "lucide-react";
import { toast } from "sonner";

export default function ImageUpload({ value, onChange, label = "Image" }) {
  const [showDialog, setShowDialog] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [imageUrl, setImageUrl] = useState("");

  const { data: mediaFiles } = useQuery({
    queryKey: ['media-files'],
    queryFn: async () => {
      const { data, error } = await supabase.from('media_files').select('*').eq('file_type', 'image');
      if (error) throw error;
      return data;
    },
    initialData: [],
  });

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const fileName = `${Date.now()}-${file.name}`;
      const { data: uploadData, error: uploadError } = await supabase.storage.from('media').upload(fileName, file);
      if (uploadError) throw uploadError;
      const { data: { publicUrl } } = supabase.storage.from('media').getPublicUrl(fileName);
      
      console.log('File uploaded successfully:', publicUrl);
      
      // Save to media library
      try {
        const { error: createError } = await supabase.from('media_files').insert({
          title: file.name,
          file_url: publicUrl,
          file_type: 'image',
          file_size: file.size,
          category: 'general'
        }).select().single();
        if (createError) throw createError;
      } catch (err) {
        console.error('Failed to save to media library:', err);
        // Continue anyway since we have the publicUrl
      }

      onChange(publicUrl);
      setShowDialog(false);
      toast.success('Image uploaded successfully!');
    } catch (error) {
      console.error('Upload error:', error);
      toast.error('Failed to upload image: ' + error.message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div>
      <label className="block text-sm text-[#727CFF] mb-2">{label}</label>
      
      {value && (
        <div className="mb-2 relative group">
          <img src={value} alt="Preview" className="w-full h-32 object-cover rounded-lg" />
          <Button
            size="sm"
            variant="destructive"
            className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity"
            onClick={() => onChange('')}
          >
            Remove
          </Button>
        </div>
      )}

      <Button
        type="button"
        variant="outline"
        className="w-full border-white/[0.08] text-[#727CFF]"
        onClick={() => setShowDialog(true)}
      >
        <ImageIcon className="w-4 h-4 mr-2" />
        {value ? 'Change Image' : 'Select Image'}
      </Button>

      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="bg-[#0f0a2e] border-white/[0.08] max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-white">Select Image</DialogTitle>
          </DialogHeader>

          <Tabs defaultValue="upload" className="w-full">
            <TabsList className="bg-white/[0.05] border border-white/[0.08] w-full">
              <TabsTrigger value="upload" className="flex-1">
                <Upload className="w-4 h-4 mr-2" />
                Upload
              </TabsTrigger>
              <TabsTrigger value="library" className="flex-1">
                <ImageIcon className="w-4 h-4 mr-2" />
                Library
              </TabsTrigger>
              <TabsTrigger value="url" className="flex-1">
                <LinkIcon className="w-4 h-4 mr-2" />
                URL
              </TabsTrigger>
            </TabsList>

            <TabsContent value="upload" className="space-y-4">
              <div className="border-2 border-dashed border-white/[0.08] rounded-lg p-8 text-center">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  disabled={uploading}
                  className="hidden"
                  id="file-upload"
                />
                <label htmlFor="file-upload" className="cursor-pointer">
                  {uploading ? (
                    <Loader2 className="w-12 h-12 text-[#3210FC] mx-auto mb-4 animate-spin" />
                  ) : (
                    <Upload className="w-12 h-12 text-[#3210FC] mx-auto mb-4" />
                  )}
                  <p className="text-white mb-2">Click to upload or drag and drop</p>
                  <p className="text-sm text-[#727CFF]">PNG, JPG, GIF up to 10MB</p>
                </label>
              </div>
            </TabsContent>

            <TabsContent value="library" className="space-y-4">
              <div className="grid grid-cols-3 gap-4">
                {mediaFiles.map((media) => (
                  <div
                    key={media.id}
                    className="relative aspect-square rounded-lg overflow-hidden cursor-pointer group hover:ring-2 hover:ring-[#3210FC]"
                    onClick={() => {
                      onChange(media.file_url);
                      setShowDialog(false);
                    }}
                  >
                    <img src={media.file_url} alt={media.title} className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <p className="text-white text-sm text-center px-2">{media.title}</p>
                    </div>
                  </div>
                ))}
              </div>
              {mediaFiles.length === 0 && (
                <p className="text-center text-[#727CFF] py-8">No images in library</p>
              )}
            </TabsContent>

            <TabsContent value="url" className="space-y-4">
              <div className="flex gap-2">
                <Input
                  placeholder="Paste image URL..."
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && imageUrl) {
                      onChange(imageUrl);
                      setImageUrl('');
                      setShowDialog(false);
                    }
                  }}
                  className="bg-white/[0.05] border-white/[0.08] text-white"
                />
                <Button
                  onClick={() => {
                    if (imageUrl) {
                      onChange(imageUrl);
                      setImageUrl('');
                      setShowDialog(false);
                    }
                  }}
                  disabled={!imageUrl}
                  className="bg-[#3210FC] hover:bg-[#3210FC]/90"
                >
                  Use
                </Button>
              </div>
              {imageUrl && (
                <div className="rounded-lg overflow-hidden border border-white/[0.08]">
                  <img src={imageUrl} alt="Preview" className="w-full h-48 object-cover" onError={(e) => e.target.style.display='none'} />
                </div>
              )}
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>
    </div>
  );
}
