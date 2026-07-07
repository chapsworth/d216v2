
import React, { useState } from "react";
import { supabase } from "@/api/supabaseClient";
import { useAuth } from "@/lib/AuthContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  User, Calendar, Video, MessageCircle, LogOut, Sparkles, Crown, 
  Edit, Mail, Shield, ShoppingBag, CreditCard, MapPin, FileText, Download, Settings, Plus, Trash2, Camera, Image as ImageIcon, Heart, Wand2, ExternalLink
} from "lucide-react";
import { format } from "date-fns";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { getRoleLabel, getRoleBadgeColor } from "@/lib/roles";
import ImageUpload from "../components/shared/ImageUpload";


export default function Profile() {
  const { isAuthenticated, isLoadingAuth } = useAuth();
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileData, setProfileData] = useState(null);
  const [activeTab, setActiveTab] = useState("dashboard");
  const [addingAddress, setAddingAddress] = useState(false);
  const [addingPayment, setAddingPayment] = useState(false);
  const [addingGalleryPhoto, setAddingGalleryPhoto] = useState(false);
  const [addingUpdate, setAddingUpdate] = useState(false);
  const [editingProfilePhoto, setEditingProfilePhoto] = useState(false);
  // Auth form state
  const [authMode, setAuthMode] = useState('login'); // login | signup | magic
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [signUpName, setSignUpName] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authMessage, setAuthMessage] = useState(null);
  const [authError, setAuthError] = useState(null);
  
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: user, isLoading } = useQuery({
    queryKey: ['user'],
    queryFn: async () => {
      const { data: { user: authUser } } = await supabase.auth.getUser();
      if (!authUser) return null;
      const { data: profile } = await supabase.from('users').select('*').eq('id', authUser.id).single();
      return { id: authUser.id, email: authUser.email, ...(profile || {}) };
    },
    enabled: isAuthenticated,
  });

  const { data: memberData } = useQuery({
    queryKey: ['member-data'],
    queryFn: async () => {
      if (!user) return null;
      const { data: members } = await supabase.from('members').select('*').eq('created_by', user.email);
      return members?.[0];
    },
    enabled: !!user,
  });

  const { data: subscription } = useQuery({
    queryKey: ['subscription'],
    queryFn: async () => {
      if (!user) return null;
      const { data: subs } = await supabase.from('subscriptions').select('*').eq('user_email', user.email).eq('status', 'active');
      return subs?.[0];
    },
    enabled: !!user,
    initialData: null,
  });

  const { data: orders } = useQuery({
    queryKey: ['orders'],
    queryFn: async () => {
      if (!user) return [];
      const { data } = await supabase.from('orders').select('*').eq('user_email', user.email).order('created_date', { ascending: false }).limit(10);
      return data || [];
    },
    enabled: !!user,
    initialData: [],
  });

  const { data: addresses } = useQuery({
    queryKey: ['addresses'],
    queryFn: async () => {
      if (!user) return [];
      const { data } = await supabase.from('addresses').select('*').eq('user_email', user.email);
      return data || [];
    },
    enabled: !!user,
    initialData: [],
  });

  const { data: paymentMethods } = useQuery({
    queryKey: ['payment-methods'],
    queryFn: async () => {
      if (!user) return [];
      const { data } = await supabase.from('payment_methods').select('*').eq('user_email', user.email);
      return data || [];
    },
    enabled: !!user,
    initialData: [],
  });

  const { data: rsvps } = useQuery({
    queryKey: ['my-rsvps'],
    queryFn: async () => {
      if (!user) return [];
      const { data } = await supabase.from('rsvps').select('*').eq('user_email', user.email).eq('status', 'going');
      return data || [];
    },
    initialData: [],
    enabled: !!user,
  });

  const { data: events } = useQuery({
    queryKey: ['events-for-rsvps'],
    queryFn: async () => {
      const { data } = await supabase.from('events').select('*');
      return data || [];
    },
    initialData: [],
    enabled: rsvps.length > 0,
  });

  const { data: galleryPhotos } = useQuery({
    queryKey: ['gallery-photos', user?.email],
    queryFn: async () => {
      if (!user) return [];
      const { data } = await supabase.from('gallery_photos').select('*').eq('user_email', user.email).order('created_date', { ascending: false });
      return data || [];
    },
    enabled: !!user,
    initialData: [],
  });

  const { data: profileUpdates } = useQuery({
    queryKey: ['profile-updates', user?.email],
    queryFn: async () => {
      if (!user) return [];
      const { data } = await supabase.from('profile_updates').select('*').eq('user_email', user.email).order('created_date', { ascending: false }).limit(20);
      return data || [];
    },
    enabled: !!user,
    initialData: [],
  });

  const { data: videoCount } = useQuery({
    queryKey: ['video-count'],
    queryFn: async () => {
      const { data: videos } = await supabase.from('videos').select('id');
      return (videos || []).length;
    },
    enabled: !!user,
    initialData: 0,
  });

  const { data: messageCount } = useQuery({
    queryKey: ['message-count', user?.email],
    queryFn: async () => {
      if (!user) return 0;
      const { data: messages } = await supabase.from('chat_messages').select('id').eq('user_email', user.email);
      return (messages || []).length;
    },
    enabled: !!user,
    initialData: 0,
  });

  const myEvents = events.filter(e => rsvps.some(r => r.event_id === e.id));

  const updateProfileMutation = useMutation({
    mutationFn: async (data) => {
      const { data: { user: authUser } } = await supabase.auth.getUser();
      if (!authUser) throw new Error('Not authenticated');
      if (data.full_name) await supabase.auth.updateUser({ data: { full_name: data.full_name } });
      const { data: result, error } = await supabase.from('users').update(data).eq('id', authUser.id).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user'] });
      setEditingProfile(false);
      toast.success('Profile updated successfully');
    },
  });

  const updateMemberMutation = useMutation({
    mutationFn: async (data) => {
      if (memberData) {
        const { data: result, error } = await supabase.from('members').update(data).eq('id', memberData.id).select().single();
        if (error) throw error;
        return result;
      } else {
        const { data: result, error } = await supabase.from('members').insert({ ...data, created_by: user.email }).select().single();
        if (error) throw error;
        return result;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['member-data'] });
      setEditingProfile(false);
      toast.success('Profile updated successfully');
    },
  });

  const createAddressMutation = useMutation({
    mutationFn: async (data) => {
      const { data: result, error } = await supabase.from('addresses').insert({ ...data, user_email: user.email }).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['addresses'] });
      setAddingAddress(false);
      toast.success('Address added');
    },
  });

  const deleteAddressMutation = useMutation({
    mutationFn: async (id) => {
      const { error } = await supabase.from('addresses').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['addresses'] });
      toast.success('Address deleted');
    },
  });

  const createPaymentMutation = useMutation({
    mutationFn: async (data) => {
      const { data: result, error } = await supabase.from('payment_methods').insert({ ...data, user_email: user.email }).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payment-methods'] });
      setAddingPayment(false);
      toast.success('Payment method added');
    },
  });

  const deletePaymentMutation = useMutation({
    mutationFn: async (id) => {
      const { error } = await supabase.from('payment_methods').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payment-methods'] });
      toast.success('Payment method deleted');
    },
  });

  const createGalleryPhotoMutation = useMutation({
    mutationFn: async (data) => {
      const { data: result, error } = await supabase.from('gallery_photos').insert({ ...data, user_email: user.email }).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['gallery-photos'] });
      setAddingGalleryPhoto(false);
      toast.success('Photo added to gallery!');
    },
  });

  const deleteGalleryPhotoMutation = useMutation({
    mutationFn: async (id) => {
      const { error } = await supabase.from('gallery_photos').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['gallery-photos'] });
      toast.success('Photo deleted');
    },
  });

  const createProfileUpdateMutation = useMutation({
    mutationFn: async (data) => {
      const { data: result, error } = await supabase.from('profile_updates').insert({
        ...data,
        user_email: user.email,
        user_name: user.full_name,
        likes: 0,
        created_date: new Date().toISOString(),
      }).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['profile-updates'] });
      setAddingUpdate(false);
      toast.success('Update posted!');
    },
  });

  const deleteProfileUpdateMutation = useMutation({
    mutationFn: async (id) => {
      const { error } = await supabase.from('profile_updates').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['profile-updates'] });
      toast.success('Update deleted');
    },
  });

  const likeUpdateMutation = useMutation({
    mutationFn: async ({ id, currentLikes }) => {
      const { data, error } = await supabase.from('profile_updates').update({ likes: currentLikes + 1 }).eq('id', id).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['profile-updates'] });
    },
    onError: (error) => {
      console.error("Failed to like update:", error);
      toast.error("Failed to like update. Please try again.");
    }
  });

  const updateProfilePhotoMutation = useMutation({
    mutationFn: async (photoUrl) => {
      if (memberData) {
        const { data, error } = await supabase.from('members').update({ profile_photo_url: photoUrl }).eq('id', memberData.id).select().single();
        if (error) throw error;
        return data;
      } else {
        const { data, error } = await supabase.from('members').insert({ created_by: user.email, profile_photo_url: photoUrl }).select().single();
        if (error) throw error;
        return data;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['member-data'] });
      setEditingProfilePhoto(false);
      toast.success('Profile photo updated!');
    },
    onError: (error) => {
      console.error("Failed to update profile photo:", error);
      toast.error("Failed to update profile photo. Please try again.");
    }
  });

  const handleEditProfile = () => {
    setProfileData({
      full_name: user?.full_name || '',
      bio: memberData?.bio || '',
      interests: memberData?.interests || [],
    });
    setEditingProfile(true);
  };

  const handleSaveProfile = () => {
    if (profileData.full_name) {
      updateProfileMutation.mutate({ full_name: profileData.full_name });
    }
    
    updateMemberMutation.mutate({
      bio: profileData.bio,
      interests: profileData.interests,
    });
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate(createPageUrl("StaffDashboard"));
  };

  // Auth handlers for unauthenticated state
  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError(null);
    setAuthMessage(null);
    try {
      if (authMode === 'signup') {
        const { error } = await supabase.auth.signUp({
          email: loginEmail,
          password: loginPassword,
          options: { data: { full_name: signUpName } },
        });
        if (error) throw error;
        setAuthMessage('Check your email for a confirmation link.');
      } else if (authMode === 'magic') {
        const { error } = await supabase.auth.signInWithOtp({
          email: loginEmail,
          options: { emailRedirectTo: window.location.origin + '/profile' },
        });
        if (error) throw error;
        setAuthMessage('Check your email for a sign-in link!');
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: loginEmail,
          password: loginPassword,
        });
        if (error) throw error;
      }
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthLoading(true);
    setAuthError(null);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin + '/profile' },
    });
    setAuthLoading(false);
    if (error) setAuthError(error.message);
  };

  const handleForgotPassword = async () => {
    if (!loginEmail) {
      setAuthError('Enter your email first.');
      return;
    }
    setAuthLoading(true);
    setAuthError(null);
    const { error } = await supabase.auth.resetPasswordForEmail(loginEmail, {
      redirectTo: window.location.origin + '/profile',
    });
    setAuthLoading(false);
    if (error) setAuthError(error.message);
    else setAuthMessage('Check your email for a password reset link!');
  };

  if (isLoadingAuth || (isAuthenticated && isLoading)) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-purple-300">Loading...</div>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    const loading = authLoading || isLoadingAuth;
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="w-full max-w-md space-y-8">
          {/* Brand */}
          <div className="text-center">
            <h1 className="text-3xl font-bold bg-gradient-to-r from-[#3210FC] to-[#727CFF] bg-clip-text text-transparent">
              DISTRICT 216
            </h1>
            <p className="mt-2 text-sm text-gray-400">The Psychedelic Social Club</p>
          </div>

          <div className="bg-white/5 border border-white/10 rounded-2xl p-8 backdrop-blur-sm">
            <h2 className="text-xl font-semibold text-white mb-1 text-center">
              {authMode === 'login' ? 'Sign In' : authMode === 'signup' ? 'Create Account' : 'Magic Link'}
            </h2>
            <p className="text-sm text-gray-400 text-center mb-6">
              {authMode === 'signup' ? 'Join District 216' : 'Sign in to your D216 account'}
            </p>

            {authMessage && (
              <div className="mb-4 p-3 rounded-lg bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-sm text-center">
                {authMessage}
              </div>
            )}
            {authError && (
              <div className="mb-4 p-3 rounded-lg bg-red-500/20 border border-red-500/30 text-red-300 text-sm text-center">
                {authError}
              </div>
            )}

            {/* Google Sign-In */}
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="w-full flex items-center justify-center gap-3 py-3 rounded-lg bg-white text-gray-800 font-semibold hover:bg-gray-100 transition-colors disabled:opacity-50 mb-4"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
              </svg>
              Continue with Google
            </button>

            <div className="relative my-4">
              <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-white/10"></div></div>
              <div className="relative flex justify-center text-sm"><span className="px-4 bg-transparent text-gray-500">or</span></div>
            </div>

            <form onSubmit={handleAuthSubmit} className="space-y-4">
              {authMode === 'signup' && (
                <div>
                  <label className="block text-sm text-gray-300 mb-1">Full Name</label>
                  <input
                    type="text"
                    value={signUpName}
                    onChange={(e) => setSignUpName(e.target.value)}
                    required
                    className="w-full px-4 py-3 rounded-lg bg-white/10 border border-white/20 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-[#3210FC]"
                    placeholder="Your name"
                  />
                </div>
              )}

              <div>
                <label className="block text-sm text-gray-300 mb-1">Email</label>
                <input
                  type="email"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  required
                  className="w-full px-4 py-3 rounded-lg bg-white/10 border border-white/20 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-[#3210FC]"
                  placeholder="you@example.com"
                />
              </div>

              {authMode !== 'magic' && (
                <div>
                  <label className="block text-sm text-gray-300 mb-1">Password</label>
                  <input
                    type="password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    required
                    minLength={6}
                    className="w-full px-4 py-3 rounded-lg bg-white/10 border border-white/20 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-[#3210FC]"
                    placeholder="••••••••"
                  />
                </div>
              )}

              {authMode === 'login' && (
                <div className="text-right">
                  <button type="button" onClick={handleForgotPassword} className="text-sm text-[#727CFF] hover:text-[#3210FC] transition-colors">
                    Forgot password?
                  </button>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-lg bg-gradient-to-r from-[#3210FC] to-[#727CFF] text-white font-semibold hover:opacity-90 transition-opacity disabled:opacity-50"
              >
                {loading ? 'Please wait...' : authMode === 'login' ? 'Sign In' : authMode === 'signup' ? 'Create Account' : 'Send Magic Link'}
              </button>
            </form>

            {authMode === 'login' && (
              <button
                type="button"
                onClick={() => { setAuthMode('magic'); setAuthError(null); setAuthMessage(null); }}
                className="mt-4 w-full flex items-center justify-center gap-2 py-2.5 rounded-lg border border-white/10 text-gray-400 text-sm hover:border-white/20 hover:text-gray-300 transition-colors"
              >
                <Wand2 className="w-4 h-4" /> Send me a magic link instead
              </button>
            )}

            <div className="mt-6 text-center text-sm text-gray-400">
              {authMode === 'login' && (
                <button onClick={() => { setAuthMode('signup'); setAuthError(null); setAuthMessage(null); }} className="hover:text-[#727CFF] transition-colors">
                  Don&apos;t have an account? <span className="text-[#727CFF]">Sign up</span>
                </button>
              )}
              {authMode === 'signup' && (
                <button onClick={() => { setAuthMode('login'); setAuthError(null); setAuthMessage(null); }} className="hover:text-[#727CFF] transition-colors">
                  Already have an account? <span className="text-[#727CFF]">Sign in</span>
                </button>
              )}
              {authMode === 'magic' && (
                <button onClick={() => { setAuthMode('login'); setAuthError(null); setAuthMessage(null); }} className="hover:text-[#727CFF] transition-colors">
                  Sign in with password instead
                </button>
              )}
            </div>
          </div>

          <div className="text-center">
            <button onClick={() => navigate(createPageUrl('Memberships'))} className="text-[#727CFF] text-sm hover:text-[#3210FC] transition-colors">
              Become a Member &rarr;
            </button>
          </div>
        </div>
      </div>
    );
  }

  const membershipTiers = {
    online: { name: "Online", color: "from-pink-500 to-purple-600", icon: Sparkles },
    tdh: { name: "TDH", color: "from-blue-500 to-cyan-600", icon: Calendar },
    marquee: { name: "Marquee", color: "from-purple-500 to-pink-600", icon: Crown },
    business: { name: "Business", color: "from-indigo-600 to-purple-700", icon: Crown },
  };

  const tier = subscription?.membership_tier ? membershipTiers[subscription.membership_tier] : null;

  const tabs = [
    { id: "dashboard", label: "Dashboard", icon: User },
    { id: "updates", label: "Updates", icon: MessageCircle },
    { id: "gallery", label: "Gallery", icon: ImageIcon },
    { id: "subscriptions", label: "Subscription", icon: Crown },
    { id: "orders", label: "Orders", icon: ShoppingBag },
    { id: "downloads", label: "Downloads", icon: Download },
    { id: "addresses", label: "Addresses", icon: MapPin },
    { id: "payments", label: "Payments", icon: CreditCard },
    { id: "settings", label: "Settings", icon: Settings },
  ];

  return (
    <div className="d216-page-bottom">
      {/* Profile Header */}
      <div className="px-4 lg:px-8 pt-8 pb-6 max-w-6xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center"
        >
          <div className="relative inline-block mb-5">
            {memberData?.profile_photo_url ? (
              <img 
                src={memberData.profile_photo_url} 
                alt={user?.full_name || 'User'}
                className="w-24 h-24 rounded-2xl object-cover border-2 border-white/[0.08]"
              />
            ) : (
              <div className="w-24 h-24 rounded-2xl bg-gradient-to-br from-[#3210FC] to-[#727CFF] flex items-center justify-center">
                <span className="text-white text-4xl font-bold">
                  {user?.full_name?.charAt(0).toUpperCase()}
                </span>
              </div>
            )}
            <button
              onClick={() => setEditingProfilePhoto(true)}
              className="absolute -bottom-1 -right-1 w-8 h-8 bg-[#3210FC] rounded-xl flex items-center justify-center hover:bg-[#3210FC]/80 transition-all border-2 border-[#0f0a2e]"
              aria-label="Edit profile photo"
            >
              <Camera className="w-4 h-4 text-white" />
            </button>
          </div>
          <h1 className="d216-heading text-2xl font-bold text-white mb-1">{user?.full_name}</h1>
          <div className="flex items-center justify-center gap-2 text-white/40 text-sm mb-4">
            <Mail className="w-3.5 h-3.5" />
            {user?.email}
          </div>
          
          <div className="flex items-center justify-center gap-2">
            {user?.role && user.role !== 'member' && (
              <span className={`inline-flex items-center bg-gradient-to-r ${getRoleBadgeColor(user.role)} text-white text-[10px] font-bold uppercase tracking-wider px-3 py-1 rounded-lg`}>
                <Shield className="w-3 h-3 mr-1" />
                {getRoleLabel(user.role)}
              </span>
            )}
            
            {tier && (
              <span className={`inline-flex items-center bg-gradient-to-r ${tier.color} text-white text-[10px] font-bold uppercase tracking-wider px-3 py-1 rounded-lg`}>
                <tier.icon className="w-3 h-3 mr-1" />
                {tier.name} Member
              </span>
            )}
          </div>
        </motion.div>
      </div>

      {/* Tab Navigation */}
      <div className="px-4 lg:px-8 mb-6 max-w-6xl mx-auto">
        <div className="flex overflow-x-auto gap-1.5 pb-2">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl whitespace-nowrap transition-all text-sm font-medium ${
                activeTab === tab.id
                  ? 'bg-[#3210FC] text-white shadow-lg shadow-[#3210FC]/20'
                  : 'bg-white/[0.04] text-white/40 hover:bg-white/[0.06] hover:text-white/60'
              }`}
            >
              <tab.icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Tab Content */}
      <div className="px-4 lg:px-8 max-w-6xl mx-auto">
        {/* Dashboard Tab */}
        {activeTab === "dashboard" && (
          <div className="space-y-5">
            {/* Stats */}
            <div className="grid grid-cols-3 lg:grid-cols-6 gap-3">
              <div className="d216-glass rounded-2xl p-4 text-center">
                <div className="w-10 h-10 rounded-xl bg-[#3210FC]/15 flex items-center justify-center mx-auto mb-2">
                  <Calendar className="w-5 h-5 text-[#3210FC]" />
                </div>
                <div className="d216-heading text-2xl font-bold text-white">{myEvents.length}</div>
                <div className="text-xs text-white/30">Events</div>
              </div>
              <div className="d216-glass rounded-2xl p-4 text-center">
                <div className="w-10 h-10 rounded-xl bg-blue-500/15 flex items-center justify-center mx-auto mb-2">
                  <Video className="w-5 h-5 text-blue-400" />
                </div>
                <div className="d216-heading text-2xl font-bold text-white">{videoCount}</div>
                <div className="text-xs text-white/30">Videos</div>
              </div>
              <div className="d216-glass rounded-2xl p-4 text-center">
                <div className="w-10 h-10 rounded-xl bg-pink-500/15 flex items-center justify-center mx-auto mb-2">
                  <MessageCircle className="w-5 h-5 text-pink-400" />
                </div>
                <div className="d216-heading text-2xl font-bold text-white">{messageCount}</div>
                <div className="text-xs text-white/30">Messages</div>
              </div>
            </div>

            {/* My Events */}
            {myEvents.length > 0 && (
              <div className="d216-glass rounded-2xl p-5">
                <h2 className="d216-heading text-lg font-bold text-white mb-3">My Upcoming Events</h2>
                <div className="space-y-2">
                  {myEvents.slice(0, 3).map((event) => (
                    <div key={event.id} className="text-sm p-3 bg-white/[0.04] rounded-xl">
                      <p className="text-white font-medium">{event.title}</p>
                      <p className="text-white/30 text-xs mt-1">{format(new Date(event.date), "MMM d, yyyy • h:mm a")}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Account Details */}
            <div className="d216-glass rounded-2xl p-5">
              <h2 className="d216-heading text-lg font-bold text-white mb-4">Account Details</h2>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-white/30">Email</span>
                  <span className="text-white font-medium">{user.email}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-white/30">Member Since</span>
                  <span className="text-white/60">{format(new Date(user.created_date), "MMM yyyy")}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-white/30">Account Type</span>
                  <span className="text-white/60 capitalize">{user.role}</span>
                </div>
                {tier && (
                  <div className="flex justify-between">
                    <span className="text-white/30">Membership Tier</span>
                    <span className="text-white font-medium">{tier.name} Member</span>
                  </div>
                )}
              </div>
              <button 
                className="w-full mt-5 rounded-xl py-2.5 text-sm font-medium border border-white/[0.08] text-white/50 hover:text-white hover:bg-white/[0.04] transition-all flex items-center justify-center gap-2"
                onClick={handleEditProfile}
              >
                <Edit className="w-4 h-4" />
                Edit Profile
              </button>
            </div>

            {/* Bio */}
            {memberData?.bio && (
              <div className="d216-glass rounded-2xl p-5">
                <h2 className="d216-heading text-lg font-bold text-white mb-2">About</h2>
                <p className="text-sm text-white/50 leading-relaxed">{memberData.bio}</p>
              </div>
            )}

            {/* Interests */}
            {memberData?.interests && memberData.interests.length > 0 && (
              <div className="d216-glass rounded-2xl p-5">
                <h2 className="d216-heading text-lg font-bold text-white mb-3">Interests</h2>
                <div className="flex flex-wrap gap-2">
                  {memberData.interests.map((interest) => (
                    <span key={interest} className="text-xs text-[#727CFF] border border-white/[0.08] rounded-lg px-3 py-1.5">
                      {interest}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Circle.so sync card */}
            {memberData?.circle_so_id && (() => {
              const cp = memberData.circle_profile || {};
              const gs = cp.gamification_stats || {};
              const socials = [
                cp.website && { label: "Website", url: cp.website },
                cp.twitter && { label: "Twitter", url: cp.twitter },
                cp.instagram && { label: "Instagram", url: cp.instagram },
                cp.linkedin && { label: "LinkedIn", url: cp.linkedin },
                cp.facebook && { label: "Facebook", url: cp.facebook },
              ].filter(Boolean);
              return (
                <div className="d216-glass rounded-2xl p-5">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-cyan-500/20">
                        <span className="w-2 h-2 rounded-full bg-cyan-400" />
                      </span>
                      <h2 className="d216-heading text-lg font-bold text-white">Circle.so</h2>
                    </div>
                    <a
                      href={cp.profile_url || "https://community.district216.com"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-[#727CFF] hover:text-[#727CFF]/80 text-xs"
                    >
                      <ExternalLink className="w-3 h-3" /> Open profile
                    </a>
                  </div>

                  {/* Stats grid */}
                  <div className="grid grid-cols-4 gap-2 mb-3">
                    <div className="bg-white/[0.04] rounded-lg p-2 text-center">
                      <div className="text-white text-lg font-bold">{cp.posts_count ?? 0}</div>
                      <div className="text-white/40 text-[10px] uppercase">Posts</div>
                    </div>
                    <div className="bg-white/[0.04] rounded-lg p-2 text-center">
                      <div className="text-white text-lg font-bold">{cp.comments_count ?? 0}</div>
                      <div className="text-white/40 text-[10px] uppercase">Comments</div>
                    </div>
                    <div className="bg-white/[0.04] rounded-lg p-2 text-center">
                      <div className="text-cyan-300 text-lg font-bold">L{gs.current_level || 1}</div>
                      <div className="text-white/40 text-[10px] uppercase">Level</div>
                    </div>
                    <div className="bg-white/[0.04] rounded-lg p-2 text-center">
                      <div className="text-amber-300 text-lg font-bold">{gs.total_points ?? 0}</div>
                      <div className="text-white/40 text-[10px] uppercase">Points</div>
                    </div>
                  </div>

                  {/* Profile field rows */}
                  <div className="space-y-1 mb-3 text-xs">
                    {cp.headline && <div className="text-white/70"><span className="text-white/40">Headline:</span> {cp.headline}</div>}
                    {cp.location && <div className="text-white/70"><span className="text-white/40">Location:</span> {cp.location}</div>}
                    {cp.profession && <div className="text-white/70"><span className="text-white/40">Profession:</span> {cp.profession}</div>}
                    {cp.company && <div className="text-white/70"><span className="text-white/40">Company:</span> {cp.company}</div>}
                    {cp.last_seen_at && <div className="text-white/50"><span className="text-white/40">Last active:</span> {format(new Date(cp.last_seen_at), "MMM d, yyyy")}</div>}
                  </div>

                  {socials.length > 0 && (
                    <div className="flex flex-wrap gap-1 mb-3">
                      {socials.map(s => (
                        <a key={s.label} href={s.url} target="_blank" rel="noreferrer" className="text-[10px] bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 text-cyan-300 px-2 py-0.5 rounded">
                          {s.label} ↗
                        </a>
                      ))}
                    </div>
                  )}

                  <p className="text-[10px] text-white/40">
                    Last synced: {memberData.last_sync_date ? format(new Date(memberData.last_sync_date), "MMM d, yyyy h:mm a") : "Never"}
                  </p>
                </div>
              );
            })()}
          </div>
        )}

        {/* Updates Tab */}
        {activeTab === "updates" && (
          <div className="space-y-4">
            <Button 
              onClick={() => setAddingUpdate(true)}
              className="w-full bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
            >
              <Plus className="w-4 h-4 mr-2" />
              Share an Update
            </Button>
            
            {profileUpdates.length > 0 ? (
              profileUpdates.map((update) => (
                <Card key={update.id} className="d216-glass rounded-2xl p-4">
                  <div className="flex gap-3">
                    {memberData?.profile_photo_url ? (
                      <img 
                        src={memberData.profile_photo_url} 
                        alt={user?.full_name || 'User'}
                        className="w-10 h-10 rounded-full object-cover"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#3210FC] to-[#727CFF] flex items-center justify-center flex-shrink-0">
                        <span className="text-white text-sm font-bold">
                          {user?.full_name?.charAt(0).toUpperCase()}
                        </span>
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-2">
                        <div>
                          <p className="text-white font-medium text-sm">{update.user_name}</p>
                          <p className="text-[#727CFF] text-xs">
                            {format(new Date(update.created_date), "MMM d 'at' h:mm a")}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => deleteProfileUpdateMutation.mutate(update.id)}
                          className="text-red-400 hover:text-red-300 h-8 w-8 p-0"
                          aria-label="Delete update"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                      <p className="text-white/80 text-sm mb-3">{update.content}</p>
                      {update.image_url && (
                        <img 
                          src={update.image_url} 
                          alt="Update"
                          className="w-full rounded-lg mb-3"
                        />
                      )}
                      <div className="flex items-center gap-4">
                        <button
                          onClick={() => likeUpdateMutation.mutate({ id: update.id, currentLikes: update.likes })}
                          className="flex items-center gap-1 text-[#727CFF] hover:text-red-400 transition-colors"
                          aria-label={`Like this update. Current likes: ${update.likes}`}
                        >
                          <Heart className="w-4 h-4" />
                          <span className="text-xs">{update.likes || 0}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </Card>
              ))
            ) : (
              <Card className="d216-glass rounded-2xl p-6 text-center">
                <MessageCircle className="w-12 h-12 text-[#727CFF] mx-auto mb-3" />
                <p className="text-white/80">No updates yet</p>
                <p className="text-[#727CFF] text-sm">Share what's on your mind!</p>
              </Card>
            )}
          </div>
        )}

        {/* Gallery Tab */}
        {activeTab === "gallery" && (
          <div className="space-y-4">
            <Button 
              onClick={() => setAddingGalleryPhoto(true)}
              className="w-full bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
            >
              <Plus className="w-4 h-4 mr-2" />
              Add Photo
            </Button>
            
            {galleryPhotos.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                {galleryPhotos.map((photo) => (
                  <Card key={photo.id} className="d216-glass rounded-2xl overflow-hidden group relative">
                    <img 
                      src={photo.photo_url} 
                      alt={photo.caption || 'Gallery photo'}
                      className="w-full aspect-square object-cover"
                    />
                    <div className="p-3">
                      {photo.caption && (
                        <p className="text-white/80 text-sm mb-2">{photo.caption}</p>
                      )}
                      <div className="flex items-center justify-between">
                        <p className="text-[#727CFF] text-xs">
                          {format(new Date(photo.created_date), "MMM d, yyyy")}
                        </p>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => deleteGalleryPhotoMutation.mutate(photo.id)}
                          className="text-red-400 hover:text-red-300 h-6 w-6 p-0"
                          aria-label="Delete photo"
                        >
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            ) : (
              <Card className="d216-glass rounded-2xl p-6 text-center">
                <ImageIcon className="w-12 h-12 text-[#727CFF] mx-auto mb-3" />
                <p className="text-white/80">No photos yet</p>
                <p className="text-[#727CFF] text-sm">Start building your gallery!</p>
              </Card>
            )}
          </div>
        )}

        {/* Subscriptions Tab */}
        {activeTab === "subscriptions" && (
          <div className="space-y-4">
            {subscription ? (
              <Card className="d216-glass rounded-2xl p-4">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="text-xl font-bold text-white capitalize">{subscription.membership_tier} Membership</h3>
                    <p className="text-[#727CFF] text-sm capitalize">{subscription.billing_cycle} billing</p>
                  </div>
                  <Badge className={subscription.status === 'active' ? 'bg-green-600' : 'bg-gray-600'}>
                    {subscription.status}
                  </Badge>
                </div>
                <div className="space-y-2 text-sm mb-4">
                  <div className="flex justify-between">
                    <span className="text-[#727CFF]">Amount:</span>
                    <span className="text-white font-medium">${subscription.amount}/{subscription.billing_cycle === 'monthly' ? 'mo' : 'yr'}</span>
                  </div>
                  {subscription.start_date && (
                    <div className="flex justify-between">
                      <span className="text-[#727CFF]">Started:</span>
                      <span className="text-white">{format(new Date(subscription.start_date), "MMM d, yyyy")}</span>
                    </div>
                  )}
                  {subscription.end_date && (
                    <div className="flex justify-between">
                      <span className="text-[#727CFF]">Renews:</span>
                      <span className="text-white">{format(new Date(subscription.end_date), "MMM d, yyyy")}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-[#727CFF]">Auto-Renew:</span>
                    <span className="text-white">{subscription.auto_renew ? 'Enabled' : 'Disabled'}</span>
                  </div>
                </div>
                <Button variant="outline" className="w-full border-white/[0.08] text-[#727CFF] hover:bg-white/[0.04]">
                  Manage Subscription
                </Button>
              </Card>
            ) : (
              <Card className="d216-glass rounded-2xl p-6 text-center">
                <Crown className="w-12 h-12 text-[#727CFF] mx-auto mb-3" />
                <h3 className="text-lg font-bold text-white mb-2">No Active Subscription</h3>
                <p className="text-[#727CFF] mb-4">Join District 216 to access exclusive content and events</p>
                <Button 
                  className="bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
                  onClick={() => navigate(createPageUrl("Memberships"))}
                >
                  View Memberships
                </Button>
              </Card>
            )}
          </div>
        )}

        {/* Orders Tab */}
        {activeTab === "orders" && (
          <div className="space-y-3">
            {orders.length > 0 ? (
              orders.map((order) => (
                <Card key={order.id} className="d216-glass rounded-2xl p-4">
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <h3 className="text-white font-medium">Order #{order.order_number}</h3>
                      <p className="text-[#727CFF] text-xs">{format(new Date(order.created_date), "MMM d, yyyy")}</p>
                    </div>
                    <Badge className={order.status === 'completed' ? 'bg-green-600' : 'bg-yellow-600'}>
                      {order.status}
                    </Badge>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-[#727CFF] text-sm">Total:</span>
                    <span className="text-white font-bold">${order.total}</span>
                  </div>
                </Card>
              ))
            ) : (
              <Card className="d216-glass rounded-2xl p-6 text-center">
                <ShoppingBag className="w-12 h-12 text-[#727CFF] mx-auto mb-3" />
                <p className="text-white/80">No orders yet</p>
              </Card>
            )}
          </div>
        )}

        {/* Downloads Tab */}
        {activeTab === "downloads" && (
          <Card className="d216-glass rounded-2xl p-6 text-center">
            <Download className="w-12 h-12 text-[#727CFF] mx-auto mb-3" />
            <p className="text-white/80">No downloads available</p>
          </Card>
        )}

        {/* Addresses Tab */}
        {activeTab === "addresses" && (
          <div className="space-y-4">
            <Button 
              onClick={() => setAddingAddress(true)}
              className="w-full bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
            >
              <Plus className="w-4 h-4 mr-2" />
              Add Address
            </Button>
            
            {addresses.length > 0 ? (
              addresses.map((addr) => (
                <Card key={addr.id} className="d216-glass rounded-2xl p-4">
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <p className="text-white font-medium capitalize">{addr.type} Address</p>
                      <p className="text-[#727CFF] text-sm">{addr.street_address}</p>
                      <p className="text-[#727CFF] text-sm">{addr.city}, {addr.state} {addr.zip_code}</p>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => deleteAddressMutation.mutate(addr.id)}
                      className="text-red-400 hover:text-red-300"
                      aria-label="Delete address"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                  {addr.is_default && <Badge className="bg-[#3210FC]">Default</Badge>}
                </Card>
              ))
            ) : (
              <Card className="d216-glass rounded-2xl p-6 text-center">
                <MapPin className="w-12 h-12 text-[#727CFF] mx-auto mb-3" />
                <p className="text-white/80">No addresses saved</p>
              </Card>
            )}
          </div>
        )}

        {/* Payments Tab */}
        {activeTab === "payments" && (
          <div className="space-y-4">
            <Button 
              onClick={() => setAddingPayment(true)}
              className="w-full bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
            >
              <Plus className="w-4 h-4 mr-2" />
              Add Payment Method
            </Button>
            
            {paymentMethods.length > 0 ? (
              paymentMethods.map((pm) => (
                <Card key={pm.id} className="d216-glass rounded-2xl p-4">
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <p className="text-white font-medium capitalize">{pm.brand} {pm.type}</p>
                      <p className="text-[#727CFF] text-sm">•••• {pm.last_four}</p>
                      {pm.expiry_month && pm.expiry_year && (
                        <p className="text-[#727CFF] text-xs">Expires {pm.expiry_month}/{pm.expiry_year}</p>
                      )}
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => deletePaymentMutation.mutate(pm.id)}
                      className="text-red-400 hover:text-red-300"
                      aria-label="Delete payment method"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                  {pm.is_default && <Badge className="bg-[#3210FC]">Default</Badge>}
                </Card>
              ))
            ) : (
              <Card className="d216-glass rounded-2xl p-6 text-center">
                <CreditCard className="w-12 h-12 text-[#727CFF] mx-auto mb-3" />
                <p className="text-white/80">No payment methods saved</p>
              </Card>
            )}
          </div>
        )}

        {/* Settings Tab */}
        {activeTab === "settings" && (
          <div className="space-y-4">
            <Card className="d216-glass rounded-2xl p-4">
              <h3 className="text-lg font-bold text-white mb-4">Account Settings</h3>
              <Button 
                variant="outline" 
                className="w-full border-white/[0.08] text-[#727CFF] hover:bg-white/[0.04] mb-3"
                onClick={handleEditProfile}
              >
                <Edit className="w-4 h-4 mr-2" />
                Edit Profile
              </Button>
              <Button 
                variant="outline" 
                className="w-full border-red-700 text-red-400 hover:bg-red-900/30"
                onClick={handleLogout}
              >
                <LogOut className="w-4 h-4 mr-2" />
                Sign Out
              </Button>
            </Card>
          </div>
        )}
      </div>

      {/* Edit Profile Dialog */}
      {editingProfile && profileData && (
        <Dialog open={editingProfile} onOpenChange={setEditingProfile}>
          <DialogContent className="bg-[#0f0a2e] border-white/[0.08]">
            <DialogHeader>
              <DialogTitle className="text-white">Edit Profile</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Full Name</label>
                <Input
                  value={profileData.full_name}
                  onChange={(e) => setProfileData({...profileData, full_name: e.target.value})}
                  className="bg-white/[0.05] border-white/[0.08] text-white"
                />
              </div>
              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Bio</label>
                <Textarea
                  value={profileData.bio}
                  onChange={(e) => setProfileData({...profileData, bio: e.target.value})}
                  className="bg-white/[0.05] border-white/[0.08] text-white"
                  rows={4}
                />
              </div>
              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Interests (comma separated)</label>
                <Input
                  value={profileData.interests.join(', ')}
                  onChange={(e) => setProfileData({...profileData, interests: e.target.value.split(',').map(i => i.trim()).filter(i => i)})}
                  className="bg-white/[0.05] border-white/[0.08] text-white"
                  placeholder="psychedelics, meditation, art"
                />
              </div>
              <Button
                onClick={handleSaveProfile}
                className="w-full bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
                disabled={updateProfileMutation.isPending || updateMemberMutation.isPending}
              >
                Save Changes
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* Edit Profile Photo Dialog */}
      {editingProfilePhoto && (
        <Dialog open={editingProfilePhoto} onOpenChange={setEditingProfilePhoto}>
          <DialogContent className="bg-[#0f0a2e] border-white/[0.08]">
            <DialogHeader>
              <DialogTitle className="text-white">Update Profile Photo</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <ImageUpload
                value={memberData?.profile_photo_url || ''}
                onChange={(url) => updateProfilePhotoMutation.mutate(url)}
                label="Profile Photo URL"
              />
              <Button
                onClick={() => setEditingProfilePhoto(false)}
                variant="outline"
                className="w-full border-white/[0.08] text-[#727CFF]"
              >
                Done
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* Add Gallery Photo Dialog */}
      {addingGalleryPhoto && (
        <Dialog open={addingGalleryPhoto} onOpenChange={setAddingGalleryPhoto}>
          <DialogContent className="bg-[#0f0a2e] border-white/[0.08]">
            <DialogHeader>
              <DialogTitle className="text-white">Add Photo to Gallery</DialogTitle>
            </DialogHeader>
            <form onSubmit={(e) => {
              e.preventDefault();
              const formData = new FormData(e.target);
              createGalleryPhotoMutation.mutate({
                photo_url: formData.get('photo_url'),
                caption: formData.get('caption') || null // Allow null caption
              });
            }} className="space-y-4">
              <ImageUpload
                value=""
                onChange={(url) => {
                  document.getElementById('photo_url_input').value = url;
                }}
                label="Photo URL"
              />
              <input type="hidden" id="photo_url_input" name="photo_url" required />
              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Caption (Optional)</label>
                <Textarea
                  name="caption"
                  placeholder="Add a caption..."
                  className="bg-white/[0.05] border-white/[0.08] text-white"
                />
              </div>
              <Button type="submit" className="w-full bg-[#3210FC] hover:bg-[#3210FC]/90 text-white" disabled={createGalleryPhotoMutation.isPending}>
                Add to Gallery
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      )}

      {/* Add Update Dialog */}
      {addingUpdate && (
        <Dialog open={addingUpdate} onOpenChange={setAddingUpdate}>
          <DialogContent className="bg-[#0f0a2e] border-white/[0.08]">
            <DialogHeader>
              <DialogTitle className="text-white">Share an Update</DialogTitle>
            </DialogHeader>
            <form onSubmit={(e) => {
              e.preventDefault();
              const formData = new FormData(e.target);
              createProfileUpdateMutation.mutate({
                content: formData.get('content'),
                image_url: formData.get('image_url') || null
              });
            }} className="space-y-4">
              <div>
                <label className="block text-sm text-[#727CFF] mb-2">What's on your mind?</label>
                <Textarea
                  name="content"
                  placeholder="Share your thoughts..."
                  className="bg-white/[0.05] border-white/[0.08] text-white h-24"
                  required
                />
              </div>
              <ImageUpload
                value=""
                onChange={(url) => {
                  document.getElementById('update_image_url').value = url;
                }}
                label="Add Photo (Optional)"
              />
              <input type="hidden" id="update_image_url" name="image_url" />
              <div className="flex gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setAddingUpdate(false)}
                  className="flex-1 border-white/[0.08] text-[#727CFF]"
                >
                  Cancel
                </Button>
                <Button type="submit" className="flex-1 bg-[#3210FC] hover:bg-[#3210FC]/90 text-white" disabled={createProfileUpdateMutation.isPending}>
                  Post Update
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      )}

      {/* Add Address Dialog */}
      {addingAddress && (
        <Dialog open={addingAddress} onOpenChange={setAddingAddress}>
          <DialogContent className="bg-[#0f0a2e] border-white/[0.08]">
            <DialogHeader>
              <DialogTitle className="text-white">Add Address</DialogTitle>
            </DialogHeader>
            <form onSubmit={(e) => {
              e.preventDefault();
              const formData = new FormData(e.target);
              createAddressMutation.mutate({
                type: formData.get('type'),
                street_address: formData.get('street_address'),
                city: formData.get('city'),
                state: formData.get('state'),
                zip_code: formData.get('zip_code'),
                country: formData.get('country') || 'USA',
                is_default: false
              });
            }} className="space-y-4">
              <Select name="type" required>
                <SelectTrigger className="bg-white/[0.05] border-white/[0.08] text-white">
                  <SelectValue placeholder="Address Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="billing">Billing</SelectItem>
                  <SelectItem value="shipping">Shipping</SelectItem>
                </SelectContent>
              </Select>
              <Input name="street_address" placeholder="Street Address" className="bg-white/[0.05] border-white/[0.08] text-white" required />
              <Input name="city" placeholder="City" className="bg-white/[0.05] border-white/[0.08] text-white" required />
              <div className="grid grid-cols-2 gap-4">
                <Input name="state" placeholder="State" className="bg-white/[0.05] border-white/[0.08] text-white" required />
                <Input name="zip_code" placeholder="ZIP" className="bg-white/[0.05] border-white/[0.08] text-white" required />
              </div>
              <Button type="submit" className="w-full bg-[#3210FC] hover:bg-[#3210FC]/90 text-white" disabled={createAddressMutation.isPending}>
                Add Address
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      )}

      {/* Add Payment Dialog */}
      {addingPayment && (
        <Dialog open={addingPayment} onOpenChange={setAddingPayment}>
          <DialogContent className="bg-[#0f0a2e] border-white/[0.08]">
            <DialogHeader>
              <DialogTitle className="text-white">Add Payment Method</DialogTitle>
            </DialogHeader>
            <form onSubmit={(e) => {
              e.preventDefault();
              const formData = new FormData(e.target);
              createPaymentMutation.mutate({
                type: formData.get('type'),
                brand: formData.get('brand'),
                last_four: formData.get('last_four'),
                expiry_month: formData.get('expiry_month'),
                expiry_year: formData.get('expiry_year'),
                is_default: false
              });
            }} className="space-y-4">
              <Select name="type" required>
                <SelectTrigger className="bg-white/[0.05] border-white/[0.08] text-white">
                  <SelectValue placeholder="Payment Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="card">Credit/Debit Card</SelectItem>
                  <SelectItem value="bank_account">Bank Account</SelectItem>
                  <SelectItem value="paypal">PayPal</SelectItem>
                </SelectContent>
              </Select>
              <Input name="brand" placeholder="Brand (e.g., Visa, Mastercard)" className="bg-white/[0.05] border-white/[0.08] text-white" required />
              <Input name="last_four" placeholder="Last 4 Digits" maxLength={4} className="bg-white/[0.05] border-white/[0.08] text-white" required />
              <div className="grid grid-cols-2 gap-4">
                <Input name="expiry_month" placeholder="MM" maxLength={2} className="bg-white/[0.05] border-white/[0.08] text-white" />
                <Input name="expiry_year" placeholder="YYYY" maxLength={4} className="bg-white/[0.05] border-white/[0.08] text-white" />
              </div>
              <Button type="submit" className="w-full bg-[#3210FC] hover:bg-[#3210FC]/90 text-white" disabled={createPaymentMutation.isPending}>
                Add Payment Method
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
