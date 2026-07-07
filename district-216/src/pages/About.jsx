import React from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Users, Target, Eye, Heart, Lightbulb, Globe } from "lucide-react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";

export default function About() {
  const manifestoPoints = [
    { 
      title: "PRESENCE", 
      text: "Be here now and fully experience life. Turn off your mind, relax, and float downstream." 
    },
    { 
      title: "COMMUNITY", 
      text: "Show up fully and join in wholeheartedly, for the sum of us is greater than each of us alone, and we all belong here." 
    },
    { 
      title: "AWARENESS", 
      text: "Move with curiosity to explore within and without for greater wisdom." 
    },
    { 
      title: "AUTHENTICITY", 
      text: "Allow identity constructs to melt away so we can each reveal our true self." 
    },
    { 
      title: "HONOR", 
      text: "Know who and what have come before – cultures, traditions, and lifeways – and carry their wisdom into the future." 
    },
    { 
      title: "ART & SCIENCE", 
      text: "Unravel the most effective answers at the intersection of intuition and data." 
    },
    { 
      title: "DISRUPTION", 
      text: "Challenge the status quo to inspire our greater good." 
    },
    { 
      title: "NATURAL SELECTION", 
      text: "Evolve through constant refinement, looking to nature for answers while recognizing the imperfection of human systems." 
    },
    { 
      title: "EXPANSION", 
      text: "Escape the feedback loop of our own bubble with diverse perspectives that dissolve preconceptions and usher new ideas, networks, and people into our lives." 
    },
    { 
      title: "PATIENCE", 
      text: "Pause, as it is the silence between the notes that makes music." 
    },
    { 
      title: "PLAY", 
      text: "Channel your inner child's lighthearted wonder, curiosity, and thirst for fun to create elevated experiences and solutions." 
    },
    { 
      title: "ONENESS", 
      text: "Look to the stars to honor our cosmic blueprint; gravity's got ahold of us all, and we are all starstuff." 
    },
    { 
      title: "LOVE", 
      text: "Open your heart to the people, experiences, ideas, and vulnerabilities that show up." 
    },
    { 
      title: "COURAGE", 
      text: "Transmute fear to courageous acts of consciousness expansion." 
    },
    { 
      title: "LET IT BE", 
      text: "Leave judgment at the door; what will be revealed, is. It's all understood." 
    }
  ];

  return (
    <div className="d216-page-bottom">
      {/* Hero Section */}
      <div className="relative h-80 md:h-96 overflow-hidden mb-12">
        <img 
          src="/images/header-banner.png"
          alt="About District216"
          className="w-full h-full object-cover scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0f0a2e]/40 via-[#0f0a2e]/60 to-[#0f0a2e]" />
        <div className="absolute inset-0 flex flex-col items-center justify-center px-4">
          <p className="text-[#727CFF]/60 text-sm font-medium tracking-[0.2em] uppercase mb-3">Who We Are</p>
          <h1 className="d216-heading text-4xl md:text-6xl font-bold text-white text-center mb-4">
            ABOUT DISTRICT216
          </h1>
          <div className="w-16 h-1 rounded-full bg-gradient-to-r from-[#3210FC] to-[#727CFF]" />
        </div>
      </div>

      {/* Mission & Vision */}
      <section className="px-4 lg:px-8 mb-16">
        <div className="max-w-6xl mx-auto grid md:grid-cols-2 gap-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="d216-glass rounded-2xl p-8 h-full">
              <div className="w-14 h-14 rounded-2xl bg-[#3210FC]/15 flex items-center justify-center mb-5">
                <Target className="w-7 h-7 text-[#3210FC]" />
              </div>
              <div className="w-10 h-1 rounded-full bg-gradient-to-r from-[#3210FC] to-[#727CFF] mb-4" />
              <h2 className="d216-heading text-2xl font-bold text-white mb-4">OUR MISSION</h2>
              <p className="text-white/60 text-[15px] leading-relaxed">
                Cultivate lively communities of psychedelics pioneers that exchange ideas, explore health innovations, author new policies, and grow the ecosystem into a mindful industry.
              </p>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            <div className="d216-glass rounded-2xl p-8 h-full">
              <div className="w-14 h-14 rounded-2xl bg-[#727CFF]/15 flex items-center justify-center mb-5">
                <Eye className="w-7 h-7 text-[#727CFF]" />
              </div>
              <div className="w-10 h-1 rounded-full bg-gradient-to-r from-[#727CFF] to-[#3210FC] mb-4" />
              <h2 className="d216-heading text-2xl font-bold text-white mb-4">OUR VISION</h2>
              <p className="text-white/60 text-[15px] leading-relaxed">
                Advance the full legalization and normalization of healthy psychedelics use in our daily lives, worldwide.
              </p>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Why District216 */}
      <section className="relative py-16 px-4 mb-16 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-[#3210FC]/20 to-[#727CFF]/10" />
        <div className="absolute inset-0 bg-[#0f0a2e]/40" />
        <div className="relative max-w-6xl mx-auto">
          <p className="text-[#727CFF]/60 text-sm font-medium tracking-[0.2em] uppercase text-center mb-3">The Why</p>
          <h2 className="d216-heading text-3xl md:text-4xl font-bold text-white text-center mb-10">
            WHY DISTRICT216?
          </h2>
          <div className="space-y-8 text-white/70 text-[15px]">
            <p className="leading-relaxed max-w-3xl mx-auto text-center">
              The prohibition on cannabis and psychedelics has stunted society for decades. As laws catch up, consciousness expansion gives hope to our future. Clinical trials are finally bringing psychedelics back to mainstream mental health, continuing to prove to be effective alternatives to traditional pharmaceutical treatments.
            </p>
            <div className="grid md:grid-cols-3 gap-4">
              {[
                { icon: Lightbulb, text: "We are a forward thinking space for such dialogue, information sharing, policy making, and futurism." },
                { icon: Heart, text: "Meaningful relationships are the foundation of co-creation and rich community." },
                { icon: Globe, text: "And with over 25% of all professional jobs now being work-from-home, a deep sense of place and community is desired." }
              ].map((item, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.1 }}
                  className="d216-glass rounded-2xl p-6 text-center"
                >
                  <div className="w-12 h-12 rounded-xl bg-white/[0.06] flex items-center justify-center mx-auto mb-4">
                    <item.icon className="w-6 h-6 text-[#727CFF]" />
                  </div>
                  <p className="text-white/60 text-sm leading-relaxed">{item.text}</p>
                </motion.div>
              ))}
            </div>
            <p className="leading-relaxed font-medium pt-2 text-center text-white/80 text-base">
              Make meaningful connections, take healing into your own hands, learn & grow, share & build, explore consciousness, and expand.
            </p>
          </div>
        </div>
      </section>

      {/* Manifesto */}
      <section className="px-4 lg:px-8 mb-16">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-10">
            <p className="text-[#727CFF]/60 text-sm font-medium tracking-[0.2em] uppercase mb-3">Our Guiding Principles</p>
            <h2 className="d216-heading text-3xl md:text-4xl font-bold text-white mb-4">
              DISTRICT216 MANIFESTO
            </h2>
            <div className="w-16 h-1 rounded-full bg-gradient-to-r from-[#3210FC] to-[#727CFF] mx-auto" />
          </div>
          
          <div className="d216-glass rounded-2xl p-6 md:p-10 mb-8">
            <p className="text-white/60 text-[15px] leading-relaxed mb-6">
              Humans are in the midst of a confluence of paradigm shifts: political, technological, spiritual, and medical. The dogmatic systems that have ruled the land – dictating what to believe and how to behave on each of these fronts – are constraining our collective consciousness. Psychedelics are the key to break free from these old, ingrained patterns of thought.
            </p>
            <p className="text-[#727CFF]/70 text-sm leading-relaxed italic">
              The District216 Manifesto lays out guideposts for our community as we come together to pursue these new pathways. It encourages us to surrender to the flow and bridge the gap between what has been and what will be.
            </p>
          </div>
            
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {manifestoPoints.map((point, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.04 }}
                className="d216-glass rounded-xl p-5 border-l-4 border-[#3210FC] hover:border-[#727CFF] transition-colors"
              >
                <h3 className="d216-heading text-white font-bold text-lg mb-1.5">
                  <span className="text-[#3210FC] mr-2">{String(index + 1).padStart(2, '0')}</span>
                  {point.title}
                </h3>
                <p className="text-white/50 text-sm leading-relaxed pl-8">
                  {point.text}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="px-4">
        <div className="max-w-2xl mx-auto text-center">
          <div className="d216-glass-strong rounded-2xl p-10 relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-br from-[#3210FC]/20 to-[#727CFF]/10" />
            <div className="relative">
              <div className="w-16 h-16 rounded-2xl bg-white/[0.06] flex items-center justify-center mx-auto mb-5">
                <Users className="w-8 h-8 text-white" />
              </div>
              <h3 className="d216-heading text-2xl font-bold text-white mb-3">
                Join Our Community
              </h3>
              <p className="text-white/50 text-[15px] mb-8 max-w-md mx-auto">
                Become part of a movement dedicated to consciousness expansion, healing, and building a mindful psychedelic industry.
              </p>
              <Link to={createPageUrl("Memberships")}>
                <button className="d216-btn-primary rounded-xl px-10 py-4 text-base font-semibold">
                  BECOME A MEMBER
                </button>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}