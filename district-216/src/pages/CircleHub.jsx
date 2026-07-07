import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/api/supabaseClient";
import { useAuth } from "@/lib/AuthContext";
import { isAdmin as checkIsAdmin } from "@/lib/roles";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  MessageCircle, Users, Hash, Sparkles, Heart, MessageSquare, Pin,
  ExternalLink, RefreshCw, Search, Lock, Globe, TrendingUp, Filter,
} from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";
import { motion } from "framer-motion";
import { createPageUrl } from "@/utils";
import { toast } from "sonner";

const COMMUNITY_URL = "https://community.district216.com";

function StatBadge({ icon: Icon, label, value, accent = "text-cyan-400 bg-cyan-500/10" }) {
  return (
    <Card className="bg-white/[0.03] border-white/[0.08] p-4">
      <div className="flex items-center gap-3">
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${accent}`}>
          <Icon className="w-5 h-5" />
        </div>
        <div>
          <div className="text-white text-2xl font-bold leading-none">{value}</div>
          <div className="text-white/50 text-xs uppercase tracking-wider mt-1">{label}</div>
        </div>
      </div>
    </Card>
  );
}

function PostCard({ post, onAuthorClick }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="group"
    >
      <Card className="bg-white/[0.03] border-white/[0.08] hover:border-cyan-500/30 hover:bg-white/[0.05] transition-all p-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-cyan-500/30 to-[#3210FC]/30 flex items-center justify-center text-white font-bold text-sm shrink-0 mt-0.5">
            {(post.author_name || "?").trim().charAt(0).toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <button
                onClick={() => onAuthorClick?.(post.author_email)}
                className="text-white text-sm font-semibold hover:text-cyan-400 transition truncate max-w-[200px]"
              >
                {post.author_name || post.author_email || "Unknown"}
              </button>
              <span className="text-white/30 text-xs">in</span>
              <Badge variant="outline" className="bg-white/[0.04] border-white/[0.1] text-white/70 text-[10px]">
                <Hash className="w-2.5 h-2.5 mr-0.5" />
                {post.space_name || "—"}
              </Badge>
              {post.is_pinned && (
                <Badge className="bg-amber-500/15 text-amber-400 border-amber-500/30 text-[10px]">
                  <Pin className="w-2.5 h-2.5 mr-0.5" />
                  Pinned
                </Badge>
              )}
              {post.post_type && post.post_type !== "discussion" && (
                <Badge variant="outline" className="bg-[#3210FC]/15 border-[#3210FC]/30 text-[#727CFF] text-[10px] capitalize">
                  {post.post_type}
                </Badge>
              )}
              {post.published_at && (
                <span className="text-white/40 text-xs ml-auto">
                  {formatDistanceToNow(new Date(post.published_at), { addSuffix: true })}
                </span>
              )}
            </div>
            {post.title && (
              <h3 className="text-white text-base font-semibold mb-1 leading-snug">{post.title}</h3>
            )}
            {post.body_preview && (
              <p className="text-white/60 text-sm leading-relaxed line-clamp-3">
                {post.body_preview}
              </p>
            )}
            <div className="flex items-center gap-4 mt-3 text-white/40 text-xs">
              <span className="flex items-center gap-1">
                <Heart className="w-3.5 h-3.5" />
                {post.likes_count || 0}
              </span>
              <span className="flex items-center gap-1">
                <MessageSquare className="w-3.5 h-3.5" />
                {post.comments_count || 0}
              </span>
              <a
                href={COMMUNITY_URL}
                target="_blank"
                rel="noreferrer"
                className="ml-auto opacity-0 group-hover:opacity-100 transition flex items-center gap-1 text-cyan-400 hover:underline"
              >
                Open in Circle
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        </div>
      </Card>
    </motion.div>
  );
}

function SpaceCard({ space, postCountFromPosts, onClick }) {
  return (
    <Card
      onClick={onClick}
      className="bg-white/[0.03] border-white/[0.08] hover:border-cyan-500/40 transition-all p-4 cursor-pointer"
    >
      <div className="flex items-center gap-3 mb-2">
        <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-cyan-500/30 to-[#3210FC]/30 flex items-center justify-center">
          {space.is_private ? <Lock className="w-5 h-5 text-cyan-300" /> : <Globe className="w-5 h-5 text-cyan-300" />}
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-white text-sm font-semibold truncate">{space.name}</div>
          <div className="text-white/40 text-xs">{space.is_private ? "Private space" : "Public space"}</div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 text-center mt-3">
        <div className="bg-white/[0.04] rounded p-2">
          <div className="text-white text-base font-bold">{space.member_count || 0}</div>
          <div className="text-white/40 text-[10px] uppercase">Members</div>
        </div>
        <div className="bg-white/[0.04] rounded p-2">
          <div className="text-cyan-300 text-base font-bold">{postCountFromPosts ?? space.post_count ?? 0}</div>
          <div className="text-white/40 text-[10px] uppercase">Posts</div>
        </div>
      </div>
    </Card>
  );
}

export default function CircleHub() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isStaff = checkIsAdmin(user);

  const [tab, setTab] = useState("feed");
  const [search, setSearch] = useState("");
  const [spaceFilter, setSpaceFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");

  const { data: posts = [], isLoading: postsLoading } = useQuery({
    queryKey: ["circle-hub-posts"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("circle_posts")
        .select("*")
        .order("published_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data || [];
    },
    enabled: !!isStaff,
    refetchInterval: 60_000,
  });

  const { data: spaces = [] } = useQuery({
    queryKey: ["circle-hub-spaces"],
    queryFn: async () => {
      const { data, error } = await supabase.from("circle_spaces").select("*");
      if (error) throw error;
      return (data || []).sort((a, b) => (Number(b.post_count) || 0) - (Number(a.post_count) || 0));
    },
    enabled: !!isStaff,
    refetchInterval: 5 * 60_000,
  });

  const { data: members = [] } = useQuery({
    queryKey: ["circle-hub-members"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("members")
        .select("id, full_name, email, profile_photo_url, bio, interests, circle_so_id, last_sync_date, circle_profile")
        .not("circle_so_id", "is", null);
      if (error) throw error;
      return data || [];
    },
    enabled: !!isStaff,
    refetchInterval: 5 * 60_000,
  });

  const syncMutation = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke("sync-circle", { body: {} });
      if (error) throw error;
      return data;
    },
    onSuccess: (res) => {
      toast.success(`Circle synced: ${res?.synced ?? 0} members, ${res?.spaces_synced ?? 0} spaces, ${res?.posts_synced ?? 0} posts`);
      queryClient.invalidateQueries({ queryKey: ["circle-hub-posts"] });
      queryClient.invalidateQueries({ queryKey: ["circle-hub-spaces"] });
      queryClient.invalidateQueries({ queryKey: ["circle-hub-members"] });
    },
    onError: (e) => toast.error(`Sync failed: ${e.message}`),
  });

  const postsBySpace = useMemo(() => {
    const map = new Map();
    posts.forEach(p => {
      const sid = String(p.space_id || "");
      map.set(sid, (map.get(sid) || 0) + 1);
    });
    return map;
  }, [posts]);

  const filteredPosts = useMemo(() => {
    const term = search.trim().toLowerCase();
    return posts.filter(p => {
      if (spaceFilter !== "all" && String(p.space_id) !== String(spaceFilter)) return false;
      if (typeFilter !== "all" && (p.post_type || "discussion") !== typeFilter) return false;
      if (!term) return true;
      const hay = `${p.title || ""} ${p.body_preview || ""} ${p.author_name || ""} ${p.space_name || ""}`.toLowerCase();
      return hay.includes(term);
    });
  }, [posts, search, spaceFilter, typeFilter]);

  const stats = useMemo(() => {
    const totalLikes = posts.reduce((s, p) => s + (Number(p.likes_count) || 0), 0);
    const totalComments = posts.reduce((s, p) => s + (Number(p.comments_count) || 0), 0);
    const totalEngagement = totalLikes + totalComments;
    const pinned = posts.filter(p => p.is_pinned).length;
    return { totalLikes, totalComments, totalEngagement, pinned };
  }, [posts]);

  const topAuthors = useMemo(() => {
    const counts = new Map();
    posts.forEach(p => {
      const key = (p.author_email || "").toLowerCase() || p.author_name || "unknown";
      const cur = counts.get(key) || { name: p.author_name || p.author_email || "Unknown", email: p.author_email, posts: 0, likes: 0, comments: 0 };
      cur.posts += 1;
      cur.likes += Number(p.likes_count) || 0;
      cur.comments += Number(p.comments_count) || 0;
      counts.set(key, cur);
    });
    return [...counts.values()].sort((a, b) => (b.posts + b.likes + b.comments) - (a.posts + a.likes + a.comments)).slice(0, 12);
  }, [posts]);

  const postTypeBreakdown = useMemo(() => {
    const counts = new Map();
    posts.forEach(p => {
      const t = (p.post_type || "discussion").toLowerCase();
      counts.set(t, (counts.get(t) || 0) + 1);
    });
    return [...counts.entries()].map(([type, count]) => ({ type, count })).sort((a, b) => b.count - a.count);
  }, [posts]);

  const interestCloud = useMemo(() => {
    const counts = new Map();
    members.forEach(m => {
      (Array.isArray(m.interests) ? m.interests : []).forEach(t => {
        const k = String(t).trim();
        if (!k) return;
        counts.set(k, (counts.get(k) || 0) + 1);
      });
    });
    return [...counts.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count).slice(0, 30);
  }, [members]);

  const lastSync = useMemo(() => {
    const max = members.map(m => m.last_sync_date).filter(Boolean).sort().pop();
    return max ? new Date(max) : null;
  }, [members]);

  const gamificationLeaders = useMemo(() => {
    return members
      .map(m => ({
        m,
        points: Number(m.circle_profile?.gamification_stats?.total_points) || 0,
        level: Number(m.circle_profile?.gamification_stats?.current_level) || 1,
        levelName: m.circle_profile?.gamification_stats?.current_level_name || "",
      }))
      .filter(x => x.points > 0 || x.level > 1)
      .sort((a, b) => b.points - a.points || b.level - a.level)
      .slice(0, 12);
  }, [members]);

  const activeNow = useMemo(() => {
    const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
    return members.filter(m => {
      const ls = m.circle_profile?.last_seen_at;
      return ls && new Date(ls).getTime() > cutoff;
    }).length;
  }, [members]);

  if (!isStaff) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <Card className="bg-white/[0.03] border-white/[0.08] p-8 text-center">
          <h2 className="text-white text-lg font-semibold mb-2">Staff Only</h2>
          <p className="text-white/50 text-sm">The Circle hub is only visible to admins.</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black">
      <div className="max-w-7xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500/30 to-[#3210FC]/30 flex items-center justify-center">
                <MessageCircle className="w-5 h-5 text-cyan-300" />
              </div>
              <h1 className="text-white text-2xl font-bold">Circle Hub</h1>
            </div>
            <p className="text-white/50 text-sm">
              All Circle.so community data{lastSync ? ` · synced ${formatDistanceToNow(lastSync, { addSuffix: true })}` : ""}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button asChild variant="outline" className="bg-white/[0.04] border-white/[0.08] text-white hover:bg-white/[0.08]">
              <a href={COMMUNITY_URL} target="_blank" rel="noreferrer">
                <ExternalLink className="w-4 h-4 mr-2" />
                Open community.district216.com
              </a>
            </Button>
            <Button
              onClick={() => syncMutation.mutate()}
              disabled={syncMutation.isPending}
              className="bg-cyan-500 hover:bg-cyan-600 text-white"
            >
              <RefreshCw className={`w-4 h-4 mr-2 ${syncMutation.isPending ? "animate-spin" : ""}`} />
              {syncMutation.isPending ? "Syncing…" : "Sync now"}
            </Button>
          </div>
        </div>

        {/* Stat strip */}
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3 mb-6">
          <StatBadge icon={Users} label="Synced members" value={members.length} accent="bg-cyan-500/15 text-cyan-300" />
          <StatBadge icon={Hash} label="Spaces" value={spaces.length} accent="bg-emerald-500/15 text-emerald-300" />
          <StatBadge icon={MessageSquare} label="Posts cached" value={posts.length} accent="bg-[#3210FC]/15 text-[#727CFF]" />
          <StatBadge icon={Heart} label="Total likes" value={stats.totalLikes} accent="bg-rose-500/15 text-rose-300" />
          <StatBadge icon={MessageCircle} label="Total comments" value={stats.totalComments} accent="bg-amber-500/15 text-amber-300" />
          <StatBadge icon={Pin} label="Pinned" value={stats.pinned} accent="bg-purple-500/15 text-purple-300" />
        </div>

        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="bg-white/[0.04] border border-white/[0.08] mb-4 flex-wrap h-auto">
            <TabsTrigger value="feed" className="data-[state=active]:bg-cyan-500 data-[state=active]:text-white text-white/60">Feed</TabsTrigger>
            <TabsTrigger value="spaces" className="data-[state=active]:bg-cyan-500 data-[state=active]:text-white text-white/60">Spaces</TabsTrigger>
            <TabsTrigger value="members" className="data-[state=active]:bg-cyan-500 data-[state=active]:text-white text-white/60">Members</TabsTrigger>
            <TabsTrigger value="leaderboard" className="data-[state=active]:bg-cyan-500 data-[state=active]:text-white text-white/60">Leaderboard</TabsTrigger>
            <TabsTrigger value="tags" className="data-[state=active]:bg-cyan-500 data-[state=active]:text-white text-white/60">Tags</TabsTrigger>
          </TabsList>

          {/* Feed */}
          <TabsContent value="feed">
            <div className="flex flex-wrap items-center gap-2 mb-4">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
                <Input
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Search posts, authors, spaces…"
                  className="bg-white/[0.04] border-white/[0.08] text-white pl-9"
                />
              </div>
              <select
                value={spaceFilter}
                onChange={e => setSpaceFilter(e.target.value)}
                className="bg-white/[0.04] border border-white/[0.08] rounded-md text-white text-sm px-3 py-2"
              >
                <option value="all">All spaces</option>
                {spaces.map(s => (
                  <option key={s.circle_space_id || s.id} value={s.circle_space_id || s.id}>
                    {s.name} ({postsBySpace.get(String(s.circle_space_id || s.id)) || 0})
                  </option>
                ))}
              </select>
              <select
                value={typeFilter}
                onChange={e => setTypeFilter(e.target.value)}
                className="bg-white/[0.04] border border-white/[0.08] rounded-md text-white text-sm px-3 py-2"
              >
                <option value="all">All types</option>
                {postTypeBreakdown.map(({ type }) => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>
              <Badge variant="outline" className="bg-white/[0.04] border-white/[0.08] text-white/60">
                <Filter className="w-3 h-3 mr-1" />
                {filteredPosts.length} of {posts.length}
              </Badge>
            </div>

            {postsLoading ? (
              <div className="text-white/40 text-sm text-center py-12">Loading posts…</div>
            ) : filteredPosts.length === 0 ? (
              <Card className="bg-white/[0.03] border-white/[0.08] p-12 text-center">
                <MessageCircle className="w-10 h-10 text-white/20 mx-auto mb-3" />
                <h3 className="text-white text-lg font-semibold mb-1">No posts yet</h3>
                <p className="text-white/50 text-sm mb-4">Run a sync to pull the latest posts from Circle.</p>
                <Button onClick={() => syncMutation.mutate()} className="bg-cyan-500 hover:bg-cyan-600">
                  <RefreshCw className="w-4 h-4 mr-2" />
                  Sync now
                </Button>
              </Card>
            ) : (
              <div className="space-y-3">
                {filteredPosts.map(p => (
                  <PostCard key={p.id || p.circle_post_id} post={p} onAuthorClick={() => {}} />
                ))}
              </div>
            )}
          </TabsContent>

          {/* Spaces */}
          <TabsContent value="spaces">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {spaces.length === 0 ? (
                <Card className="bg-white/[0.03] border-white/[0.08] p-8 text-center col-span-full">
                  <p className="text-white/50 text-sm">No spaces synced yet.</p>
                </Card>
              ) : spaces.map(s => (
                <SpaceCard
                  key={s.id || s.circle_space_id}
                  space={s}
                  postCountFromPosts={postsBySpace.get(String(s.circle_space_id || s.id))}
                  onClick={() => { setSpaceFilter(s.circle_space_id || s.id); setTab("feed"); }}
                />
              ))}
            </div>
          </TabsContent>

          {/* Members */}
          <TabsContent value="members">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {members.length === 0 ? (
                <Card className="bg-white/[0.03] border-white/[0.08] p-8 text-center col-span-full">
                  <p className="text-white/50 text-sm">No Circle members synced yet.</p>
                </Card>
              ) : members.slice(0, 60).map(m => {
                const cp = m.circle_profile || {};
                const gs = cp.gamification_stats || {};
                const lastSeen = cp.last_seen_at ? formatDistanceToNow(new Date(cp.last_seen_at), { addSuffix: true }) : null;
                return (
                <Link
                  key={m.id}
                  to={createPageUrl(`MemberProfile?id=${m.id}`)}
                  className="block"
                >
                  <Card className="bg-white/[0.03] border-white/[0.08] hover:border-cyan-500/30 transition-all p-4">
                    <div className="flex items-start gap-3">
                      {(cp.avatar_url || m.profile_photo_url) ? (
                        <img src={cp.avatar_url || m.profile_photo_url} alt={m.full_name} className="w-11 h-11 rounded-full object-cover shrink-0" />
                      ) : (
                        <div className="w-11 h-11 rounded-full bg-gradient-to-br from-cyan-500/30 to-[#3210FC]/30 flex items-center justify-center text-white font-bold shrink-0">
                          {(m.full_name || "?").charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <div className="text-white text-sm font-semibold truncate">{m.full_name}</div>
                          {gs.current_level && <Badge className="bg-cyan-500/15 text-cyan-300 border-cyan-500/30 text-[9px] px-1.5">L{gs.current_level}</Badge>}
                        </div>
                        {cp.headline && <div className="text-cyan-300/80 text-xs truncate">{cp.headline}</div>}
                        <div className="text-white/40 text-xs truncate">{m.email}</div>
                        {cp.location && <div className="text-white/50 text-[11px] truncate flex items-center gap-1 mt-0.5">📍 {cp.location}</div>}
                        {(cp.profession || cp.company) && (
                          <div className="text-white/50 text-[11px] truncate">{[cp.profession, cp.company].filter(Boolean).join(" · ")}</div>
                        )}
                        <div className="flex items-center gap-3 mt-1.5 text-[11px]">
                          <span className="text-white/60">📝 {cp.posts_count ?? 0}</span>
                          <span className="text-white/60">💬 {cp.comments_count ?? 0}</span>
                          {gs.total_points > 0 && <span className="text-amber-300">⭐ {gs.total_points}</span>}
                          {lastSeen && <span className="text-white/40 ml-auto">{lastSeen}</span>}
                        </div>
                        {Array.isArray(m.interests) && m.interests.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-2">
                            {m.interests.slice(0, 3).map((t, i) => (
                              <span key={i} className="text-[10px] bg-cyan-500/10 text-cyan-300 border border-cyan-500/20 px-1.5 py-0.5 rounded">
                                {t}
                              </span>
                            ))}
                            {m.interests.length > 3 && (
                              <span className="text-[10px] text-white/40">+{m.interests.length - 3}</span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </Card>
                </Link>
                );
              })}
            </div>
            {members.length > 60 && (
              <div className="text-center text-white/40 text-xs mt-4">
                Showing first 60 of {members.length}.{" "}
                <Link to={createPageUrl("StaffPeople")} className="text-cyan-400 hover:underline">
                  View all in Members →
                </Link>
              </div>
            )}
          </TabsContent>

          {/* Leaderboard */}
          <TabsContent value="leaderboard">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <Card className="bg-white/[0.03] border-white/[0.08] p-5">
                <div className="flex items-center gap-2 mb-3">
                  <TrendingUp className="w-4 h-4 text-cyan-400" />
                  <h3 className="text-white text-sm font-semibold uppercase tracking-wide">Top contributors</h3>
                </div>
                {topAuthors.length === 0 ? (
                  <p className="text-white/40 text-sm">No posts yet.</p>
                ) : (
                  <div className="space-y-1">
                    {topAuthors.map((a, i) => (
                      <div key={a.email || a.name} className="flex items-center gap-3 px-2 py-2 rounded hover:bg-white/[0.04]">
                        <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${i < 3 ? "bg-cyan-500/20 text-cyan-300" : "bg-white/[0.06] text-white/60"}`}>
                          {i + 1}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-white text-sm truncate">{a.name}</div>
                          {a.email && <div className="text-white/40 text-[11px] truncate">{a.email}</div>}
                        </div>
                        <div className="text-right">
                          <div className="text-white text-sm font-bold">{a.posts}</div>
                          <div className="text-white/40 text-[10px] uppercase">posts</div>
                        </div>
                        <div className="text-right">
                          <div className="text-rose-300 text-sm font-bold">{a.likes}</div>
                          <div className="text-white/40 text-[10px] uppercase">likes</div>
                        </div>
                        <div className="text-right">
                          <div className="text-amber-300 text-sm font-bold">{a.comments}</div>
                          <div className="text-white/40 text-[10px] uppercase">comments</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <Card className="bg-white/[0.03] border-white/[0.08] p-5">
                <div className="flex items-center gap-2 mb-3">
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  <h3 className="text-white text-sm font-semibold uppercase tracking-wide">Gamification leaderboard</h3>
                  <span className="ml-auto text-[10px] text-white/40">Active 7d: {activeNow}</span>
                </div>
                {gamificationLeaders.length === 0 ? (
                  <p className="text-white/40 text-sm">No gamification data yet.</p>
                ) : (
                  <div className="space-y-1">
                    {gamificationLeaders.map((g, i) => {
                      const cp = g.m.circle_profile || {};
                      return (
                        <Link key={g.m.id} to={createPageUrl(`MemberProfile?id=${g.m.id}`)} className="flex items-center gap-3 px-2 py-2 rounded hover:bg-white/[0.04]">
                          <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${i < 3 ? "bg-amber-500/20 text-amber-300" : "bg-white/[0.06] text-white/60"}`}>
                            {i + 1}
                          </div>
                          {(cp.avatar_url || g.m.profile_photo_url) ? (
                            <img src={cp.avatar_url || g.m.profile_photo_url} alt="" className="w-7 h-7 rounded-full object-cover" />
                          ) : (
                            <div className="w-7 h-7 rounded-full bg-cyan-500/20 text-cyan-300 flex items-center justify-center text-[10px] font-bold">{(g.m.full_name || "?").charAt(0).toUpperCase()}</div>
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="text-white text-sm truncate">{g.m.full_name}</div>
                            <div className="text-white/40 text-[11px] truncate">L{g.level} · {g.levelName}</div>
                          </div>
                          <div className="text-right">
                            <div className="text-amber-300 text-sm font-bold">{g.points}</div>
                            <div className="text-white/40 text-[10px] uppercase">pts</div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </Card>

              <Card className="bg-white/[0.03] border-white/[0.08] p-5">
                <div className="flex items-center gap-2 mb-3">
                  <Pin className="w-4 h-4 text-amber-400" />
                  <h3 className="text-white text-sm font-semibold uppercase tracking-wide">Pinned posts</h3>
                </div>
                {posts.filter(p => p.is_pinned).length === 0 ? (
                  <p className="text-white/40 text-sm">No pinned posts.</p>
                ) : (
                  <div className="space-y-2">
                    {posts.filter(p => p.is_pinned).slice(0, 8).map(p => (
                      <div key={p.id || p.circle_post_id} className="px-3 py-2 rounded bg-white/[0.03] border border-white/[0.06]">
                        <div className="text-white text-sm font-semibold truncate">{p.title || p.body_preview?.slice(0, 60) || "(no title)"}</div>
                        <div className="text-white/50 text-xs mt-0.5">{p.space_name} · by {p.author_name}</div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <Card className="bg-white/[0.03] border-white/[0.08] p-5 lg:col-span-2">
                <div className="flex items-center gap-2 mb-3">
                  <Sparkles className="w-4 h-4 text-[#727CFF]" />
                  <h3 className="text-white text-sm font-semibold uppercase tracking-wide">Post type breakdown</h3>
                </div>
                {postTypeBreakdown.length === 0 ? (
                  <p className="text-white/40 text-sm">No data.</p>
                ) : (
                  <div className="space-y-2">
                    {postTypeBreakdown.map(({ type, count }) => {
                      const pct = posts.length ? Math.round((count / posts.length) * 100) : 0;
                      return (
                        <div key={type} className="flex items-center gap-3">
                          <span className="text-white text-sm capitalize w-32 shrink-0">{type}</span>
                          <div className="flex-1 h-2 bg-white/[0.06] rounded-full overflow-hidden">
                            <div className="h-full bg-cyan-400/70" style={{ width: `${pct}%` }} />
                          </div>
                          <span className="text-white/60 text-sm font-bold w-12 text-right">{count}</span>
                          <span className="text-white/40 text-xs w-10 text-right">{pct}%</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>
            </div>
          </TabsContent>

          {/* Tags */}
          <TabsContent value="tags">
            <Card className="bg-white/[0.03] border-white/[0.08] p-5">
              <div className="flex items-center gap-2 mb-4">
                <Sparkles className="w-4 h-4 text-cyan-400" />
                <h3 className="text-white text-sm font-semibold uppercase tracking-wide">Member interest cloud</h3>
                <span className="ml-auto text-white/40 text-xs">{interestCloud.length} unique tags</span>
              </div>
              {interestCloud.length === 0 ? (
                <p className="text-white/40 text-sm">No interests synced yet.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {interestCloud.map(tag => {
                    const max = interestCloud[0]?.count || 1;
                    const intensity = tag.count / max;
                    const fontSize = 0.75 + intensity * 0.75;
                    return (
                      <button
                        key={tag.name}
                        onClick={() => { setSearch(tag.name); setTab("feed"); }}
                        className="bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 text-cyan-200 rounded-full px-3 py-1.5 transition"
                        style={{ fontSize: `${fontSize}rem`, opacity: 0.55 + intensity * 0.45 }}
                      >
                        {tag.name}
                        <span className="ml-1.5 text-[10px] text-cyan-400/80 font-bold">{tag.count}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
