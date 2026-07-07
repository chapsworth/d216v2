import React from "react";
import { supabase } from "@/api/supabaseClient";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Calendar, User } from "lucide-react";
import { format } from "date-fns";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import ReactMarkdown from "react-markdown";
import Breadcrumb from "@/components/shared/Breadcrumb";

export default function ArticleView() {
  const navigate = useNavigate();
  const urlParams = new URLSearchParams(window.location.search);
  const articleId = urlParams.get('id');

  const { data: article, isLoading } = useQuery({
    queryKey: ['article', articleId],
    queryFn: async () => {
      const { data } = await supabase.from('articles').select('*').eq('id', articleId).single();
      return data;
    },
    enabled: !!articleId,
  });

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="max-w-3xl mx-auto w-full px-4 space-y-6 py-12">
          <div className="animate-pulse space-y-4">
            <div className="h-6 w-24 bg-white/[0.06] rounded" />
            <div className="h-10 w-3/4 bg-white/[0.06] rounded" />
            <div className="h-4 w-1/3 bg-white/[0.06] rounded" />
            <div className="h-64 w-full bg-white/[0.06] rounded-2xl" />
          </div>
        </div>
      </div>
    );
  }

  if (!article) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-white/80">Article not found</div>
      </div>
    );
  }

  const categoryColors = {
    research: "bg-blue-600",
    community: "bg-[#3210FC]",
    healing: "bg-green-600",
    policy: "bg-orange-600",
    culture: "bg-pink-600",
    science: "bg-cyan-600"
  };

  return (
    <div className="d216-page-bottom">
      <div className="px-4 lg:px-8 pt-6">
        <Breadcrumb items={[
          { label: 'Journal', href: createPageUrl('Journal') },
          { label: article?.title || 'Article' },
        ]} />
        <Button
          variant="ghost"
          onClick={() => navigate(createPageUrl("Journal"))}
          className="text-[#727CFF] hover:text-white mb-6 hover:bg-white/[0.04]"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Journal
        </Button>

        {article.cover_image_url && (
          <div className="relative h-64 md:h-96 rounded-2xl overflow-hidden mb-8">
            <img 
              src={article.cover_image_url}
              alt={article.title}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0f0a2e] via-transparent to-transparent" />
          </div>
        )}

        <div className="max-w-3xl mx-auto lg:max-w-4xl">
          <div className="mb-6">
            {article.category && (
              <Badge className={`${categoryColors[article.category]} text-white border-0 mb-4`}>
                {article.category}
              </Badge>
            )}
            
            <h1 className="d216-heading text-3xl md:text-4xl font-bold text-white mb-6">
              {article.title}
            </h1>

            <div className="flex flex-wrap items-center gap-4 text-sm text-white/40">
              {article.author_name && (
                <div className="flex items-center gap-2">
                  <User className="w-4 h-4" />
                  {article.author_name}
                </div>
              )}
              {article.published_date && (
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4" />
                  {format(new Date(article.published_date), "MMMM d, yyyy")}
                </div>
              )}
            </div>
          </div>

          <div className="prose prose-invert prose-lg max-w-none">
            <ReactMarkdown
              className="text-white/80 leading-relaxed"
              components={{
                h1: ({children}) => <h1 className="text-3xl font-bold text-white mt-8 mb-4">{children}</h1>,
                h2: ({children}) => <h2 className="text-2xl font-bold text-white mt-6 mb-3">{children}</h2>,
                h3: ({children}) => <h3 className="text-xl font-bold text-white mt-4 mb-2">{children}</h3>,
                p: ({children}) => <p className="text-white/80 mb-4 leading-relaxed">{children}</p>,
                a: ({children, ...props}) => (
                  <a {...props} className="text-[#3210FC] hover:text-[#727CFF] underline" target="_blank" rel="noopener noreferrer">
                    {children}
                  </a>
                ),
                ul: ({children}) => <ul className="list-disc list-inside mb-4 text-white/80 space-y-2">{children}</ul>,
                ol: ({children}) => <ol className="list-decimal list-inside mb-4 text-white/80 space-y-2">{children}</ol>,
                blockquote: ({children}) => (
                  <blockquote className="border-l-4 border-[#3210FC] pl-4 my-4 italic text-[#727CFF]">
                    {children}
                  </blockquote>
                ),
              }}
            >
              {article.content}
            </ReactMarkdown>
          </div>

          {article.tags && article.tags.length > 0 && (
            <div className="mt-12 pt-8 border-t border-white/[0.08]">
              <div className="flex flex-wrap gap-2">
                {article.tags.map(tag => (
                  <Badge key={tag} variant="outline" className="border-[#3210FC] text-[#727CFF]">
                    {tag}
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}