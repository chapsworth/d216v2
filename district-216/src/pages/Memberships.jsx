import React from "react";
import { supabase } from "@/api/supabaseClient";
import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Check, X, Sparkles } from "lucide-react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";

export default function Memberships() {
  const navigate = useNavigate();

  const { data: plans, isLoading } = useQuery({
    queryKey: ['active-subscription-plans'],
    queryFn: async () => {
      const { data } = await supabase.from('subscription_plans').select('*').order('sort_order', { ascending: true });
      const allPlans = data || [];
      return allPlans.filter(p => p.is_active);
    },
    initialData: [],
  });

  const comparisonFeatures = [
    { name: "Online Community", online: true, tdh: true, marquee: true, business: true },
    { name: "Online Curriculum", online: true, tdh: true, marquee: true, business: true },
    { name: "Concierge Service Discount", online: true, tdh: true, marquee: true, business: true },
    { name: "Event Representatives", online: false, tdh: false, marquee: false, business: "3 People" },
    { name: "The District House Events", online: "25% Discount", tdh: true, marquee: true, business: true },
    { name: "The District House (Guest Tickets)", online: false, tdh: "6 / Year", marquee: "8 / Year", business: "12 / Year" },
    { name: "Marquee Events", online: "50% Discount", tdh: "50% Discount", marquee: true, business: true },
    { name: "Marquee Events (Guest Tickets)", online: "50% Discount", tdh: "50% Discount", marquee: "4 / Year", business: "4 / Year" },
    { name: "Featured Journal & Social Media", online: false, tdh: false, marquee: false, business: true },
    { name: "Sponsorship Discount", online: false, tdh: false, marquee: "10%", business: "30%" }
  ];

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-[#727CFF]">Loading plans...</div>
      </div>
    );
  }

  return (
    <div className="d216-page-bottom">
      {/* Header */}
      <div className="px-4 lg:px-8 pt-8 pb-8 text-center max-w-7xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <div className="w-16 h-16 rounded-2xl bg-[#3210FC]/15 flex items-center justify-center mx-auto mb-5">
            <Sparkles className="w-8 h-8 text-[#3210FC]" />
          </div>
          <p className="text-[#727CFF]/60 text-sm font-medium tracking-[0.15em] uppercase mb-2">Memberships</p>
          <h1 className="d216-heading text-3xl md:text-4xl font-bold text-white mb-3">
            Choose Your Experience
          </h1>
          <p className="text-white/40 text-[15px] max-w-md mx-auto">
            Select the membership that aligns with your journey
          </p>
        </motion.div>
      </div>

      {/* Membership Cards */}
      <div className="px-4 lg:px-8 mb-12 max-w-7xl mx-auto grid md:grid-cols-2 xl:grid-cols-4 gap-5">
        {plans.map((plan, index) => {
          const tierColors = { online: '#22c55e', tdh: '#3b82f6', marquee: '#a855f7', business: '#f97316' };
          const tierKey = (plan.tier_id || plan.name || '').toLowerCase();
          const accentColor = tierColors[tierKey] || '#3210FC';
          
          return (
            <motion.div
              key={plan.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
            >
              <div 
                className="d216-card-hover relative overflow-hidden rounded-2xl backdrop-blur-sm"
                style={{
                  background: 'rgba(50, 16, 252, 0.1)',
                  border: `1px solid ${accentColor}40`,
                  borderRadius: 12,
                }}
              >
                {/* Accent top border */}
                <div className="h-1 w-full" style={{ background: `linear-gradient(90deg, ${accentColor}, ${accentColor}80)` }} />

                {plan.is_popular && (
                  <div className="absolute top-4 right-3 z-10">
                    <div className="text-white text-[10px] font-bold px-3 py-1 rounded-full tracking-wider uppercase"
                      style={{ background: `linear-gradient(135deg, ${accentColor}, ${accentColor}cc)` }}>
                      Popular
                    </div>
                  </div>
                )}

                {/* Header with Image */}
                {plan.image_url && (
                  <div className="relative h-36 overflow-hidden">
                    <img 
                      src={plan.image_url} 
                      alt={plan.name}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0d0628] via-[#0d0628]/60 to-transparent" />
                    <div className="absolute bottom-4 left-4 right-4">
                      <div className="d216-heading text-white text-2xl font-bold">{plan.name.split(' ')[0]}</div>
                      <div className="text-white/50 text-sm uppercase tracking-widest">
                        {plan.name.split(' ').slice(1).join(' ')}
                      </div>
                    </div>
                  </div>
                )}

                {/* Pricing */}
                <div className="p-5 border-b" style={{ borderColor: `${accentColor}15` }}>
                  <div className="flex items-baseline gap-2 mb-1">
                    <span className="text-[10px] text-[#727CFF]/60 uppercase tracking-wider font-medium">From</span>
                    <span className="d216-heading text-3xl font-bold" style={{ color: accentColor }}>${plan.monthly_price.toFixed(2)}</span>
                    <span className="text-white/30 text-sm">/ month</span>
                  </div>
                  <div className="text-sm text-white/30">
                    or ${plan.yearly_price.toFixed(2)} / year
                  </div>
                </div>

                {/* Description */}
                {plan.description && (
                  <div className="px-5 py-4 border-b" style={{ borderColor: `${accentColor}15` }}>
                    <p className="text-sm text-white/50">{plan.description}</p>
                  </div>
                )}

                {/* Features */}
                <div className="p-5">
                  {plan.features && plan.features.length > 0 && (
                    <ul className="space-y-3 mb-5">
                      {plan.features.map((feature, i) => (
                        <li key={i} className="flex items-start gap-2.5">
                          <div className="w-5 h-5 rounded-md flex items-center justify-center flex-shrink-0 mt-0.5"
                            style={{ background: `${accentColor}20` }}>
                            <Check className="w-3 h-3" style={{ color: accentColor }} />
                          </div>
                          <span className="text-sm text-white/60">{feature}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="space-y-2.5">
                    <button 
                      className="w-full rounded-xl py-3 text-sm font-semibold text-white transition-all hover:opacity-90"
                      style={{ background: `linear-gradient(135deg, ${accentColor}, ${accentColor}cc)` }}
                      onClick={() => navigate(createPageUrl(`Checkout?tier=${plan.tier_id}&cycle=monthly`))}
                    >
                      Select Monthly — ${plan.monthly_price.toFixed(2)}
                    </button>
                    <button 
                      className="w-full rounded-xl py-3 text-sm font-medium text-white/50 hover:text-white hover:bg-white/[0.04] transition-all"
                      style={{ border: `1px solid ${accentColor}30` }}
                      onClick={() => navigate(createPageUrl(`Checkout?tier=${plan.tier_id}&cycle=yearly`))}
                    >
                      Select Yearly — ${plan.yearly_price.toFixed(2)}
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      {plans.length === 0 && (
        <div className="text-center py-24 px-4">
          <div className="w-16 h-16 rounded-2xl bg-white/[0.04] flex items-center justify-center mx-auto mb-5">
            <Sparkles className="w-8 h-8 text-[#727CFF]" />
          </div>
          <p className="text-white/60 text-lg font-medium mb-2">No membership plans available</p>
          <p className="text-white/30 text-sm">Check back soon!</p>
        </div>
      )}

      {/* Plan Comparison */}
      {plans.length > 0 && (
        <div className="px-4 lg:px-8 mb-8 max-w-7xl mx-auto">
          <div className="text-center mb-6">
            <p className="text-[#727CFF]/60 text-sm font-medium tracking-[0.15em] uppercase mb-2">Compare</p>
            <h2 className="d216-heading text-2xl font-bold text-white">Plan Comparison</h2>
          </div>
          <div className="d216-glass rounded-2xl overflow-hidden" style={{ border: '1px solid rgba(50, 16, 252, 0.3)' }}>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/[0.08]">
                    <th className="text-left p-4 text-white/30 font-medium text-xs uppercase tracking-wider"></th>
                    <th className="p-4 text-center text-xs uppercase tracking-wider font-semibold" style={{ color: '#22c55e' }}>Online</th>
                    <th className="p-4 text-center text-xs uppercase tracking-wider font-semibold" style={{ color: '#3b82f6' }}>TDH</th>
                    <th className="p-4 text-center text-xs uppercase tracking-wider font-semibold" style={{ color: '#a855f7' }}>Marquee</th>
                    <th className="p-4 text-center text-xs uppercase tracking-wider font-semibold" style={{ color: '#f97316' }}>Business</th>
                  </tr>
                </thead>
                <tbody>
                  {comparisonFeatures.map((feature, idx) => (
                    <tr key={idx} className="border-b border-white/[0.05] hover:bg-white/[0.02] transition-colors">
                      <td className="p-4 text-white/60">{feature.name}</td>
                      <td className="p-4 text-center">
                        {typeof feature.online === 'boolean' ? (
                          feature.online ? (
                            <div className="w-5 h-5 rounded-md bg-green-500/15 flex items-center justify-center mx-auto"><Check className="w-3 h-3 text-green-400" /></div>
                          ) : (
                            <X className="w-4 h-4 text-white/15 mx-auto" />
                          )
                        ) : (
                          <span className="text-[#727CFF] text-xs font-medium">{feature.online}</span>
                        )}
                      </td>
                      <td className="p-4 text-center">
                        {typeof feature.tdh === 'boolean' ? (
                          feature.tdh ? (
                            <div className="w-5 h-5 rounded-md bg-green-500/15 flex items-center justify-center mx-auto"><Check className="w-3 h-3 text-green-400" /></div>
                          ) : (
                            <X className="w-4 h-4 text-white/15 mx-auto" />
                          )
                        ) : (
                          <span className="text-[#727CFF] text-xs font-medium">{feature.tdh}</span>
                        )}
                      </td>
                      <td className="p-4 text-center">
                        {typeof feature.marquee === 'boolean' ? (
                          feature.marquee ? (
                            <div className="w-5 h-5 rounded-md bg-green-500/15 flex items-center justify-center mx-auto"><Check className="w-3 h-3 text-green-400" /></div>
                          ) : (
                            <X className="w-4 h-4 text-white/15 mx-auto" />
                          )
                        ) : (
                          <span className="text-[#727CFF] text-xs font-medium">{feature.marquee}</span>
                        )}
                      </td>
                      <td className="p-4 text-center">
                        {typeof feature.business === 'boolean' ? (
                          feature.business ? (
                            <div className="w-5 h-5 rounded-md bg-green-500/15 flex items-center justify-center mx-auto"><Check className="w-3 h-3 text-green-400" /></div>
                          ) : (
                            <X className="w-4 h-4 text-white/15 mx-auto" />
                          )
                        ) : (
                          <span className="text-[#727CFF] text-xs font-medium">{feature.business}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}