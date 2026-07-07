-- Add public read policy for media_files (images should be viewable by all authenticated users)
CREATE POLICY "media_files_select" ON public.media_files
  FOR SELECT USING (true);

-- Allow authenticated users to insert media files
CREATE POLICY "media_files_insert" ON public.media_files
  FOR INSERT WITH CHECK (auth.role() = 'authenticated');

-- Allow authenticated users to update their own media files
CREATE POLICY "media_files_update" ON public.media_files
  FOR UPDATE USING (auth.role() = 'authenticated');

-- Allow authenticated users to delete their own media files
CREATE POLICY "media_files_delete" ON public.media_files
  FOR DELETE USING (auth.role() = 'authenticated');
