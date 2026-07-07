-- District 216 — Import Content from district216.com
-- Run this in the Supabase SQL Editor (Dashboard > SQL Editor)
-- This imports journal articles and additional events not already in seed data.
-- ============================================================

-- ── ARTICLES ──────────────────────────────────────────────────────────────

INSERT INTO public.articles (title, content, excerpt, author_name, category, published_date, tags)
VALUES
(
  'The Ritual of Intention: Edward Crowe on High-Dose Psilocybin Ceremonies & Integration',
  E'Edward Crowe joined us at The District House for an unforgettable evening on "High Dose Psilocybin Ceremonies & The Ritual of Intention," exploring what it means to approach psychedelic work not as an escape, but as an intentional rite of passage. With Hannah Jo hosting, the conversation moved with both depth and warmth.\n\nEdward began with a presentation that framed high-dose psilocybin ceremonies as a pathway of preparation, surrender, and renewal. He spoke about how intention acts like a compass in expanded states, helping participants move beyond habitual cognitive loops and into a more honest relationship with self, spirit, and meaning.\n\nA powerful thread throughout the night was Edward''s deep commitment to care. He shared that he has guided 9-gram journeys and that he does not charge money for the work. He offers these experiences out of respect for the mushroom and a desire to support people in learning how to heal on their own.\n\nThe conversation also focused on integration — how revelations become useful only when they''re woven back into daily life. Edward described integration as the real ceremony that continues after the journey ends.\n\nThe audience Q&A was one of the most engaged we''ve seen, with thoughtful questions that reflected genuine curiosity and respect.',
  'Exploring what it means to approach psychedelic work not as an escape, but as an intentional rite of passage.',
  'District216',
  'healing',
  '2026-02-27',
  '["the district house", "interview", "psilocybin", "high dose psilocybin journey", "psychedelic guide", "mushrooms"]'::jsonb
),
(
  'Sound, Intention, and Collective Release at The District House with Becca Solodon',
  E'This week at The District House, we gathered for a deeply immersive sound experience led by Becca Solodon, and the room was filled with a rare sense of collective presence. Every seat was taken, mats lined the floor, and couches held those who settled in for a journey that invited both rest and reflection.\n\nAs the experience unfolded, Becca sang affirmations while simultaneously playing music live, weaving voice and sound together in a way that felt fluid and alive. Participants lay back with eyes closed, allowing the vibrations and melodies to move through the body.\n\nThe gathering also marked a moment of transition. As we closed the Year of the Snake and prepared to enter the Year of the Fire Horse, guests were invited to write down what they were ready to release and let go of in the coming year.\n\nThe experience was grounding and expansive at the same time. It served as a reminder of the power of sound as a tool for reflection, intention-setting, and connection.',
  'A deeply immersive sound experience filled with collective presence, affirmations, and collective release.',
  'District216',
  'community',
  '2026-02-09',
  '["the district house", "workshop", "sound experience", "sound healing", "becca solodon"]'::jsonb
),
(
  'Leonardo Canneto discusses Zendo Stereo, Music as Medicine, Psychedelics, and Consciousness',
  E'Leonardo Canneto, founder of Zendo Stereo, joined us at The District House for a captivating conversation about music as a consciousness-expanding tool. Leonardo shared his journey from traditional music production into the realm of intentional sound design, where frequencies and rhythms are crafted to support therapeutic and psychedelic experiences.\n\nThe evening explored how Zendo Stereo creates immersive audio journeys that complement mindfulness practices, breathwork, and expanded states of consciousness. Leonardo discussed the science behind sound frequencies and their effect on brainwave states, offering the audience a window into how music can serve as medicine.\n\nThe conversation touched on the intersection of art, technology, and healing — themes that resonate deeply with the District216 community.',
  'Exploring music as a consciousness-expanding tool with Zendo Stereo founder Leonardo Canneto.',
  'District216',
  'culture',
  '2026-01-23',
  '["the district house", "interview", "music", "zendo stereo", "consciousness"]'::jsonb
),
(
  'Mindy Lutch: Your Sacred Reboot to Manifest the Year of Your Dreams',
  E'Mindy Lutch brought her unique blend of spiritual wisdom and practical coaching to The District House for an evening focused on sacred intention-setting and manifestation. The conversation explored how to align inner vision with outer action, using ritual, presence, and psychedelic insight as catalysts for transformation.\n\nMindy shared her approach to "sacred rebooting" — a process of clearing old patterns, reconnecting with authentic desires, and creating intentional frameworks for the year ahead. The audience was deeply engaged, asking questions about integration practices, daily rituals, and how to maintain momentum when the initial inspiration fades.\n\nThe evening was a beautiful reminder that manifesting isn''t about magical thinking — it''s about discipline, clarity, and the courage to live in alignment with your highest vision.',
  'An evening focused on sacred intention-setting, manifestation, and clearing old patterns.',
  'District216',
  'healing',
  '2026-01-16',
  '["the district house", "interview", "manifestation", "sacred reboot", "intention setting"]'::jsonb
),
(
  'Scott Polhill and Reconnecting with the Spirit of the Jungle Through Frog Medicine, Kambo, and Indigenous Lineage',
  E'Scott Polhill joined us at The District House to share his deep connection to Kambo — the traditional Amazonian frog medicine used by indigenous peoples for centuries. Scott spoke about his extensive training with indigenous practitioners, the physical and spiritual dimensions of Kambo ceremony, and how this powerful medicine can serve as a reset for body and mind.\n\nThe evening explored themes of indigenous reciprocity, the ethics of working with traditional medicines as Westerners, and the importance of lineage and proper training. Scott emphasized that Kambo is not a psychedelic in the traditional sense but rather a powerful purgative that works on the physical body to release toxins and stagnant energy.\n\nThe audience was captivated by Scott''s stories from the Amazon and his thoughtful approach to bridging indigenous wisdom with modern wellness practices.',
  'Exploring Kambo frog medicine, indigenous reciprocity, and bridging traditional wisdom with modern practices.',
  'District216',
  'healing',
  '2026-01-09',
  '["the district house", "interview", "kambo", "indigenous", "frog medicine", "plant medicine"]'::jsonb
),
(
  '2025 By the Numbers (and What They Really Mean)',
  E'As we close out 2025, we wanted to share a look back at what this community built together — not just in numbers, but in meaning. From dozens of District House evenings and multiple Marquee Events to the launch of our online community on Circle, 2025 was a year of growth, depth, and expanding our reach.\n\nThe numbers tell a story of a community that shows up consistently, engages meaningfully, and continues to grow organically through word of mouth and genuine connection. But behind every number is a conversation that mattered, a speaker who moved the room, a new member who found their people, and a volunteer who gave their time to make it all possible.\n\nWe''re grateful for every single person who walked through the doors of The District House, joined an online discussion, attended a Marquee Event, or simply shared our mission with someone new.',
  'A look back at what the District216 community built together in 2025.',
  'District216',
  'community',
  '2025-12-29',
  '["online community", "year in review", "2025", "community"]'::jsonb
),
(
  'An Open Letter of Gratitude to the District216 Community in 2025 by Jacob Tell',
  E'To the District216 community,\n\nAs I reflect on this past year, I''m overwhelmed with gratitude for what we''ve built together. When I started District216, I envisioned a place where people could gather around ideas bigger than themselves — where consciousness, community, and creativity could intersect in a space that felt both safe and expansive.\n\nWhat I didn''t anticipate was the depth of connection that would emerge. The conversations at The District House have been profound. The Marquee Events have exceeded every expectation. And the online community on Circle has created a bridge for people who can''t be in Santa Barbara but want to be part of this movement.\n\nThank you for showing up. Thank you for being vulnerable. Thank you for asking hard questions and sitting in the discomfort of not having all the answers. That''s what makes this community special — we''re not here for easy answers. We''re here for real growth.\n\nHere''s to 2026 and everything that''s ahead.\n\nWith gratitude,\nJacob Tell\nFounder, District216',
  'A heartfelt letter of gratitude from D216 founder Jacob Tell reflecting on 2025.',
  'Jacob Tell',
  'community',
  '2025-12-17',
  '["the district house", "gratitude", "jacob tell", "founder", "community"]'::jsonb
),
(
  'A Conscious Collective: The Art of Awakening featured by LEFAIR Magazine',
  E'District216 was featured in LEFAIR Magazine''s piece "A Conscious Collective: The Art of Awakening," highlighting the club''s unique approach to community building at the intersection of psychedelics, art, consciousness, and social connection.\n\nThe article explores how District216 has created a model for psychedelic social clubs that prioritizes education, harm reduction, and genuine human connection over commercial interests. It features interviews with founder Jacob Tell and several community members about what makes the D216 experience unique.\n\nWe''re honored to be recognized by LEFAIR Magazine and grateful for the opportunity to share our mission with a broader audience.',
  'District216 featured in LEFAIR Magazine highlighting our unique approach to conscious community building.',
  'District216',
  'culture',
  '2025-12-16',
  '["press", "lefair magazine", "media", "feature"]'::jsonb
),
(
  'Tarot, Timothy Leary, Touch & Transcendence: An Evening with Joshua Milne at The District House',
  E'Joshua Milne brought a truly unique evening to The District House, weaving together the worlds of tarot, the legacy of Timothy Leary, somatic bodywork, and transcendent experience. The conversation explored how these seemingly different modalities share a common thread — they all invite us to step beyond our ordinary perceptions and access deeper layers of understanding.\n\nJoshua shared his personal journey from traditional spirituality to a more expansive practice that incorporates psychedelics, tarot as a tool for self-inquiry, and touch-based healing. The audience was particularly engaged during the discussion of Timothy Leary''s lesser-known contributions to consciousness research and how his work continues to influence modern psychedelic culture.\n\nThe evening concluded with an interactive tarot demonstration that left the room buzzing with insight and curiosity.',
  'Weaving together tarot, Timothy Leary''s legacy, somatic bodywork, and transcendent experience.',
  'District216',
  'culture',
  '2025-12-12',
  '["the district house", "interview", "tarot", "timothy leary", "touch", "transcendence"]'::jsonb
),
(
  'District216 Has a New Digital Home — We''re Now Live on Circle!',
  E'We''re thrilled to announce that District216''s online community has officially moved to Circle! This new platform gives our members a beautiful, dedicated space to connect between events, share resources, engage in discussions, and access exclusive content.\n\nCircle offers a much richer experience than our previous online tools — with dedicated spaces for different topics, direct messaging, events integration, and a mobile-friendly interface that makes it easy to stay connected on the go.\n\nWhether you''re an Online, TDH, Marquee, or Business member, your Circle access is included with your membership. If you haven''t joined yet, log in and introduce yourself — we''d love to see you there!',
  'District216''s online community has officially moved to Circle for a richer member experience.',
  'District216',
  'community',
  '2025-12-08',
  '["online community", "circle", "digital", "announcement"]'::jsonb
),
(
  'Psychedelic Royal-Tea in Las Vegas: A Day of Connection, Curiosity & Conscious Community',
  E'District216 traveled to Las Vegas for a special off-site event — the Psychedelic Royal-Tea — bringing together conscious community members from across the Southwest for an afternoon of connection, curiosity, and elevated conversation.\n\nThe event featured a curated tea ceremony, facilitated discussions on psychedelic culture and wellness, and networking opportunities for those working in the psychedelic space. It was a beautiful demonstration that the D216 spirit travels well beyond Santa Barbara.\n\nWe''re excited to continue hosting off-site events in select communities nationwide, bringing the District216 experience to new audiences while maintaining the intimate, intentional atmosphere that defines our gatherings.',
  'A special off-site gathering bringing conscious community to Las Vegas.',
  'District216',
  'community',
  '2025-12-05',
  '["off site events", "las vegas", "tea ceremony", "community"]'::jsonb
),
(
  'Bridging Science and Demand: Jacob Tell Shares District216''s Vision at MJBizCon 2025',
  E'District216 founder Jacob Tell took the stage at MJBizCon 2025 in Las Vegas to share the vision behind the psychedelic social club model and how District216 is bridging the gap between scientific research and consumer demand in the psychedelic space.\n\nJacob''s presentation explored the unique challenges and opportunities of building a membership-driven community at the intersection of psychedelics, wellness, and social connection. He shared insights on how District216 has grown organically through genuine community building, and discussed the potential for the social club model to scale to other cities.\n\nThe talk was well-received by an audience of cannabis and psychedelic industry leaders, researchers, and entrepreneurs, many of whom expressed interest in the District216 model for their own communities.',
  'Jacob Tell presents the D216 psychedelic social club model at MJBizCon 2025.',
  'District216',
  'community',
  '2025-12-03',
  '["off site events", "mjbizcon", "jacob tell", "conference", "speaking"]'::jsonb
),
(
  'Beth McDonald on the Art of a Good Death: Astrology, Ritual & the Healing We Still Have Time For',
  E'Beth McDonald brought a tender and thought-provoking evening to The District House, exploring the intersection of death, astrology, ritual, and psychedelic healing. Her presentation invited the audience to consider death not as an ending to be feared, but as a transition to be honored and prepared for.\n\nBeth shared her work as an astrologer and death doula, weaving together the cosmic and the deeply personal. She discussed how astrological transits can serve as guideposts for understanding our relationship to mortality, and how ritual and psychedelic experiences can help us face death with greater peace and presence.\n\nThe Q&A portion was deeply moving, with audience members sharing personal stories of loss and transformation. It was one of those evenings that reminded everyone why The District House exists — to hold space for the conversations that matter most.',
  'Exploring death, astrology, ritual, and psychedelic healing as pathways to peace and presence.',
  'District216',
  'healing',
  '2025-11-21',
  '["the district house", "interview", "death", "astrology", "ritual", "death doula"]'::jsonb
),
(
  'A Night of Medicine, Music & Movement with Shine Rilling at The District House',
  E'Shine Rilling brought an extraordinary evening of medicine, music, and movement to The District House. The evening blended live musical performance with guided movement practices, creating an immersive experience that invited participants to explore the relationship between sound, body, and expanded consciousness.\n\nShine''s approach emphasizes the healing potential of music as a form of medicine — not just metaphorically, but as a tangible practice for nervous system regulation, emotional release, and spiritual connection. The audience was invited to move, breathe, and vocalize throughout the experience.\n\nThe evening was a powerful reminder of how transformative it can be to simply show up, be present in your body, and allow sound to guide you somewhere new.',
  'An immersive evening blending live music, guided movement, and healing at The District House.',
  'District216',
  'culture',
  '2025-11-14',
  '["the district house", "interview", "music", "movement", "medicine", "shine rilling"]'::jsonb
),
(
  'The Art of Psychedelic Hospitality: Lessons from Erica Siegal',
  E'Erica Siegal joined us at The District House to explore the emerging field of psychedelic hospitality — the art and science of creating spaces where people feel safe, held, and inspired during psychedelic experiences and community gatherings.\n\nErica shared her background in hospitality management and how she''s applied those principles to psychedelic retreat centers and therapeutic settings. The conversation covered everything from physical space design and lighting to interpersonal dynamics and the subtle art of making people feel welcome.\n\nThe audience was fascinated by the parallels between traditional hospitality and psychedelic facilitation, and many left with practical ideas for creating more intentional spaces in their own lives and practices.',
  'Exploring the emerging field of psychedelic hospitality and creating held spaces.',
  'District216',
  'community',
  '2025-11-07',
  '["the district house", "interview", "hospitality", "psychedelic retreat", "space design"]'::jsonb
),
(
  'I Am The Breath: A Somatic Micro Experience with Ella & Christian Light',
  E'Ella and Christian Light guided The District House through a deeply somatic evening called "I Am The Breath" — a micro-experience designed to reconnect participants with their bodies, breath, and inner landscape.\n\nThe evening combined breathwork, gentle movement, and guided visualization to create a safe space for emotional release and self-discovery. Unlike more intense breathwork practices, this "micro experience" was designed to be accessible to everyone, including those new to somatic practices.\n\nParticipants reported feeling a profound sense of calm and connection after the session, with many describing it as one of the most grounding experiences they''ve had at The District House.',
  'A gentle somatic micro-experience reconnecting participants with breath, body, and inner landscape.',
  'District216',
  'healing',
  '2025-10-31',
  '["the district house", "workshop", "breathwork", "somatic", "ella light", "christian light"]'::jsonb
),
(
  'Hacking the K-Hole: Hypnosis Meets Ketamine with Dr. Steven Roth',
  E'Dr. Steven Roth brought a fascinating and clinically informed presentation to The District House, exploring the intersection of clinical hypnosis and ketamine-assisted therapy. His talk, "Hacking the K-Hole," examined how hypnotic techniques can be used to enhance and direct the therapeutic potential of ketamine experiences.\n\nDr. Roth shared case studies and research demonstrating how combining hypnosis with ketamine can lead to more targeted therapeutic outcomes, including treatment for depression, anxiety, PTSD, and addiction. The presentation balanced scientific rigor with accessibility, making complex neuroscience concepts understandable for the lay audience.\n\nThe Q&A was particularly robust, with attendees asking detailed questions about the clinical protocols, safety considerations, and the future of combination therapies in psychedelic medicine.',
  'Exploring how clinical hypnosis can enhance ketamine-assisted therapy.',
  'District216',
  'science',
  '2025-10-24',
  '["the district house", "interview", "ketamine", "hypnosis", "dr steven roth", "therapy"]'::jsonb
),
(
  'Unlocking Energetic Healing with Pearly Montagu: A Night of Awakening at The District House',
  E'Pearly Montagu brought her expertise in energetic healing to The District House for a night of awakening and exploration. The evening combined presentation, demonstration, and interactive exercises to help attendees understand and experience the principles of energy work.\n\nPearly discussed how energetic blockages can manifest as physical symptoms, emotional patterns, and mental loops, and how various healing modalities — including psychedelic experiences — can help release these patterns. She offered live demonstrations of energy reading and clearing, which left many audience members visibly moved.\n\nThe evening was a beautiful blend of the mystical and the practical, with Pearly grounding esoteric concepts in everyday language and actionable practices.',
  'Exploring energetic healing, blockages, and how psychedelic experiences can support release.',
  'District216',
  'healing',
  '2025-10-17',
  '["the district house", "interview", "energy healing", "pearly montagu", "awakening"]'::jsonb
),
(
  'Marquee Event Recap: Death & Psychedelics — The Three Faces of Death',
  E'Our latest Marquee Event, "Death & Psychedelics: The Three Faces of Death," brought together over 200 community members for an evening that was equal parts profound, moving, and transformative.\n\nThe event featured a panel of experts exploring the intersection of death, dying, and psychedelic experience from three distinct perspectives: the clinical (end-of-life psilocybin therapy), the philosophical (what psychedelic experiences teach us about the nature of consciousness and mortality), and the personal (stories of near-death experiences and psychedelic encounters with death).\n\nThe venue was transformed with art installations, ambient lighting, and immersive sound design that created an atmosphere of reverence and openness. Guests enjoyed curated food and elixirs while engaging in deep conversation before and after the panel.\n\nThis was one of our most powerful Marquee Events to date, and we''re grateful to every speaker, volunteer, and attendee who made it possible.',
  'A profound Marquee Event exploring death, dying, and psychedelic experience from three perspectives.',
  'District216',
  'community',
  '2025-10-03',
  '["marquee events", "death", "psychedelics", "panel", "recap"]'::jsonb
),
(
  'Painting in Community: Bryan Siever''s Art-Making Workshop at The District House',
  E'Bryan Siever led an incredible art-making workshop at The District House, inviting attendees to pick up brushes and create alongside one another in a supportive, judgment-free environment. The workshop was designed to be accessible to all skill levels — from complete beginners to experienced artists.\n\nBryan guided participants through a series of exercises designed to bypass the inner critic and access a more intuitive, expressive mode of creation. The results were stunning, with each participant producing unique artwork that reflected their individual experience and emotional state.\n\nThe evening demonstrated the powerful connection between creative expression and psychedelic culture — both inviting us to see the world through fresh eyes and embrace the beauty of the unknown.',
  'An accessible art-making workshop inviting all skill levels to create in community.',
  'District216',
  'culture',
  '2025-10-02',
  '["the district house", "workshop", "art", "painting", "bryan siever", "creative expression"]'::jsonb
)
ON CONFLICT DO NOTHING;


-- ── PAGE 2 ARTICLES (older, May–Sep 2025) ─────────────────────────────────

INSERT INTO public.articles (title, content, excerpt, author_name, category, published_date, tags)
VALUES
(
  'Finding Your Guide: What to Look for in a Psychedelic Facilitator with Jessalyn Maguire & Denise Rue',
  E'This week at District216, we welcomed Jessalyn Maguire, LMSW, and Denise Rue, LCSW, for an essential and timely conversation about how to choose a psychedelic facilitator in an increasingly crowded and confusing landscape.\n\nWith facilitator trainings on the rise and more people becoming "certified," many in our community are asking deeper questions: What does that certification really mean? How do you know if someone can safely hold space for your experience? And what qualities matter beyond a resume or website?\n\nThese questions shaped Finding Your Guide: What to Look for in a Psychedelic Facilitator, a thoughtful, grounded discussion hosted by Hannah Jo, whose steady presence and well-placed questions helped guide the evening with care, curiosity, and nuance.\n\nRather than offering a simple checklist, the conversation invited us to slow down and look beneath the surface. Together, we explored why certification alone does not equal readiness or safety, the importance of embodied presence over performative expertise, how consent, power dynamics, and relational repair show up in psychedelic spaces, what it truly means to co-create a healing container, and how intuition, discernment, and education work together when choosing a guide.\n\nA core theme emerged again and again: choosing a facilitator isn''t about finding the best guide — it''s about finding the right guide for you, your nervous system, and your intentions.\n\nJessalyn shared from the intersection of social work, somatics, creative expression, and collective liberation — speaking to healing as non-linear, relational, and deeply human. Their reflections emphasized sovereignty, consent, and the importance of a facilitator''s self-awareness, values, and capacity for repair.\n\nDenise brought the grounded perspective of a clinician and retreat leader who has overseen more than 1,500 psilocybin sessions and countless integration circles. She spoke candidly about responsibility, boundaries, and the profound trust practitioners are given when people bring their most vulnerable inner material into a psychedelic space.\n\nWhat stood out most about this evening wasn''t just the depth of expertise — it was the tone. There was no hierarchy, no guru energy, and no shortcuts. Instead, there was humility, accountability, and a shared respect for the weight of this work.\n\nAs psychedelics continue to move into broader cultural conversation, gatherings like this serve as important anchors — reminding us that healing is relational, safety is foundational, and the relationship itself is often the medicine.',
  'An essential conversation about how to choose a psychedelic facilitator in an increasingly crowded landscape.',
  'District216',
  'healing',
  '2025-09-26',
  '["the district house", "interview", "psychedelic guide", "guide vetting", "psychedelic facilitator"]'::jsonb
),
(
  'District216 featured in Montecito Journal''s Lifestyle & Culture',
  E'District216 was featured in the Montecito Journal''s Lifestyle & Culture section, with journalist Steven Libowitz profiling the psychedelic social club and its founder Jacob Tell.\n\nThe article explores how Tell, who founded the Oniracom brand strategy and marketing agency in Santa Barbara in 2001, created LoDo Studios out of his nearly empty headquarters during the pandemic, which eventually led to the founding of District216 in late 2022.\n\n"We started the place out of the isolation and loneliness epidemic, and the need to build more community and connection," explained Tell. The concept was to create a membership-driven psychedelic social club centered around community, healing, learning, and consciousness expansion through art, music, cannabis, and psychedelics.\n\nThe article highlights the weekly Wednesday events at The District House, ranging from workshops to roundtable discussions to interviews and film screenings. Tell curates the events, vetting presenters for experience and engagement as well as alignment with District216''s values.\n\n"We want to do something tactile and engaging where you interact with the people around you, something cool and special and unique," he said. Each event starts with 90 minutes of social networking and ends with another hour of post-presentation connection.\n\nThe piece also covers the upcoming "Death & Psychedelics" Marquee Event, the tenth since D216''s founding in January 2023. "We''re missing a lot of the conversation around death and dying in our culture," Tell said. "We''re hoping that this gives people some tools and perspectives so they can approach the subject of death more proactively with less fear."',
  'District216 profiled in the Montecito Journal highlighting the club''s mission, events, and founder Jacob Tell.',
  'District216',
  'culture',
  '2025-09-23',
  '["press", "montecito journal", "psychedelics", "social club", "santa barbara"]'::jsonb
),
(
  'Death, Psychedelics & Rebirth: Interview & Workshop with Dream Mullick',
  E'This past week at The District House, our community gathered for an evening that was both profound and deeply healing. We were honored to welcome Dream Mullick, who traveled from Hawai''i to share her wisdom and presence with us here in Santa Barbara.\n\nThe night began with an intimate interview led by Hannah Jo, where Dream explored the relationship between death and psychedelics. With compassion and clarity, she spoke about death as a teacher — one that invites us to live with more courage, love, and presence — and about psychedelics as allies in dissolving fear and opening us to the mystery.\n\nFrom conversation, we moved into experience. Dream then guided us through a 60-minute meditative journey of death and rebirth, supported by a gifted sound healer who filled the space with intuitive layers of sound. From gongs and chimes to the sounds of flowing water, wind, and the natural world, the music wove perfectly with Dream''s guidance.\n\nParticipants lay down on mats or rested on couches, eyes closed, as the room became a sanctuary for release and renewal. Together, we traveled through cycles of letting go, dissolution, and return — a practice that felt especially powerful in the container of community.\n\nThe evening was more than a meditation; it was a collective remembering. In facing death together, we opened to life more fully. In listening to the sounds of nature and cosmos, we found ourselves mirrored in their rhythms.\n\nAt District216, we believe in the power of community, art, and psychedelics to transform how we live and relate to one another. Nights like this remind us why we gather: to heal, to connect, and to expand consciousness in safe, supportive ways.',
  'A profoundly healing evening exploring death as a teacher through interview and guided meditative journey.',
  'District216',
  'healing',
  '2025-09-12',
  '["the district house", "interview", "workshop", "death and psychedelics", "death and dying", "death and rebirth", "death"]'::jsonb
),
(
  'Video: Welcome to District216, Your Psychedelic Social Club',
  E'Enjoy the District216 Introduction Video, welcoming you to your psychedelic social club. Founded in Santa Barbara in 2022, this membership driven club is dedicated to connection, healing, learning, and expanding consciousness through art, music, cannabis, and psychedelics. Our community is for Thinkers, Creators & Trailblazers.',
  'The official District216 introduction video welcoming you to the psychedelic social club.',
  'District216',
  'culture',
  '2025-09-11',
  '["district216", "promo", "video", "promo video"]'::jsonb
),
(
  'Psychedelics, TBIs & The Healing Journey of Athletes: Recap of Athletes Journey Home Film Screening & Panel',
  E'What happens after the final bell rings? After the last wave is surfed? After the stadium lights fade and the crowd goes home? For many professional athletes, the real battle begins once the sport ends — especially for those who''ve suffered traumatic brain injuries (TBIs).\n\nAt District216, we recently had the honor of exploring this often-hidden truth through a deeply moving and revelatory evening: the screening of Athletes Journey Home, followed by a live panel with some of the brave athletes behind the movement.\n\nDirected by and starring Ian McCall, a retired MMA fighter turned psychedelic integration coach, Athletes Journey Home is a short documentary that shines a light on the neuro-emotional toll of high-impact sports — and how psychedelics are helping athletes heal, reset, and find purpose after trauma.\n\nAfter the screening, we welcomed a powerful trio to the stage for an intimate, no-holds-barred panel discussion and audience Q&A:\n\nIan McCall — Former UFC fighter, now leading the charge with The McCall Method and Athletes Journey Home. Ian shared his raw personal journey — from addiction and despair to psychedelic healing and advocacy.\n\nMark "The Shark" Irwin — Bare-knuckle boxing world champion and Hall of Fame inductee, Mark shocked the crowd with his story of fighting every match on high-dose psilocybin mushrooms. His belief in the healing power of psychedelics is now fueling his mission to bring research, funding, and awareness to this space.\n\nGiorgio Gomez — Pro surfer who spoke vulnerably about the brain trauma endured in the waves. Surfing might not look like a high-contact sport, but Giorgio reminded us that smashing down on reefs and hard water at high speeds can absolutely cause TBIs.\n\nAthletes Journey Home is now conducting psychedelic research studies on TBI and trauma recovery, bringing scientific rigor to what many have already experienced firsthand: these medicines work.',
  'A revelatory film screening and panel exploring how psychedelics are helping athletes heal from traumatic brain injuries.',
  'District216',
  'science',
  '2025-08-29',
  '["the district house", "film screening", "filmmaker interview", "tbi", "traumatic brain injury", "athletes", "MMA", "bare knuckle boxing", "surfing"]'::jsonb
),
(
  'Industry Self-Regulation & Safe Access to Medicine: A Conversation with Joe Robinson of PsiloSafe',
  E'This past Wednesday at The District House, we welcomed Joe Robinson, Founder of PsiloSafe, for an in-depth interview with Hannah Jo. Together, they tackled one of the most urgent issues in the psychedelic movement today: how do we keep people safe in an unregulated, prohibition-era marketplace?\n\nJoe, a 20-year healthcare veteran who once held executive positions at leading pharmaceutical companies, knows the stakes firsthand. After transitioning into earth-based medicines through his company CC Brands, he founded PsiloSafe to set standards where none yet exist.\n\nIn the U.S., psilocybin remains a Schedule I substance, and legal change is moving slowly. Meanwhile, public interest is accelerating. Consumers are purchasing mushroom products through "traditional" underground channels, where quality, safety, and transparency are inconsistent at best.\n\nJoe emphasized that we don''t have time to wait for the powers that be to overhaul federal or state laws. The grey market is here now, and with it comes the responsibility to protect those who are seeking healing and transformation.\n\nPsiloSafe is an industry self-regulating organization (SRO) working to establish safety standards for psilocybin products. Their mission includes establishing safety standards, supporting responsible producers with self-regulation that promotes transparency and quality control, and believing in the profound potential of Earth Based Medicine to heal and transform lives.\n\nPsiloSafe operates by working with responsible partners and producers to build a framework that positions outcomes over profits. Their work centers on good manufacturing practices, consistent testing for purity and potency, accurate labeling and dosing information, and risk mitigation practices for producers and consumers alike.\n\nAs Joe Robinson reminded us at The District House: "The time for oversight is now, and we can do it ourselves."',
  'Tackling one of the most urgent issues in the psychedelic movement: keeping people safe in an unregulated marketplace.',
  'District216',
  'community',
  '2025-08-15',
  '["the district house", "interview", "PsiloSafe", "alternatives to pharmaceuticals", "safety standards", "self-regulating organization", "safe access"]'::jsonb
),
(
  'Kambo, Wilka, Mushrooms, Ayahuasca, 5-MeO & more: An Evening of Earth Medicines with Heather Mack',
  E'The District House transformed into a sacred space of remembrance, connection, and shared wisdom.\n\nFacilitator Heather Mack — ceremonialist, Kambo & Earth Medicine practitioner, and contributing author in the #1 bestselling book Triumphs of Transformation — welcomed us into a circle to explore the profound healing power of nature''s most sacred medicines: Kambo, Wilka, Mushrooms, Ayahuasca, and 5-MeO.\n\nHeather began by sharing her own story — how a life-altering experience during her father''s illness set her on a path away from corporate America and toward a life of ceremony, healing, and service. She spoke with deep reverence about the teachers she''s met along the way: the plants, the animals, the spirits, and the people who walk the medicine path with integrity and care.\n\nThroughout the evening, participants were encouraged to ask questions in real time. The dialogue flowed organically — touching on preparation, integration, safety, and the unique ways these medicines can guide us back to our truest selves.\n\nWe learned about the purifying and cleansing effects of Kambo, the visionary realms of Wilka, the gentle yet profound teachings of Mushrooms, the deep heart-opening of Ayahuasca, and the boundary-dissolving expansion of 5-MeO. But beyond the facts and traditions, Heather''s greatest gift of the night was the reminder that these medicines are part of a larger relationship with the natural world — a relationship rooted in respect, reciprocity, and remembrance.\n\nThere were no cameras, no recordings — only presence. Every insight, every question, every shared moment was held within the circle, making the experience feel rare and intimate.',
  'An immersive circle exploring the healing power of Kambo, Wilka, Mushrooms, Ayahuasca, and 5-MeO.',
  'District216',
  'healing',
  '2025-08-08',
  '["the district house", "workshop", "Kambo", "Wilka", "Mushrooms", "Ayahuasca", "5-MeO", "earth medicines"]'::jsonb
),
(
  'Startups, Serotonin, & Serendipity: An Evening with Dr. Adam Klein at The District House',
  E'This week, The District House welcomed Dr. Adam Klein, Psychedelic Neuroscientist and Senior Scientist at Gilgamesh Pharmaceuticals, for an evening that blended science, humor, and meaningful dialogue. The event, hosted by Hannah Jo, drew a packed house eager to explore the frontier of psychedelic medicine.\n\nDr. Klein''s presentation, "Startups, Serotonin, & Serendipity," dove into how companies like Gilgamesh are developing psychedelic and psychedelic-inspired compounds with the goal of achieving FDA approval. His expertise as a neuropsychopharmacologist shone through as he explained the process of drug discovery and clinical trials, while also addressing the mental health crisis driving this wave of innovation.\n\nOne moment that stood out was Dr. Klein''s take on the term "plant medicine." He noted that the phrase can unintentionally exclude many compounds with healing potential, preferring instead to simply call it all medicine. With a smile, he introduced the audience to the concept of "pharma-chauvinism" — jokingly described as, "my drugs are better than your drugs."\n\nThe audience was fully engaged, with a lively Q&A session that sparked thoughtful conversations about the most promising novel psychedelic compounds in development, how clinical trials are structured to ensure safety and efficacy, what the future of mental health treatment could look like if these therapies are approved, and the challenges of balancing scientific rigor with the urgency of today''s mental health crisis.\n\nDr. Klein not only answered with depth and clarity, but also emphasized the importance of collaboration between scientists, clinicians, and communities to bring these treatments to life.',
  'A packed evening blending science, humor, and dialogue about the frontier of psychedelic medicine.',
  'District216',
  'science',
  '2025-08-01',
  '["the district house", "interview", "Neuroscientist", "Pharmaceuticals", "Startups", "Serotonin", "pharma-chauvinism"]'::jsonb
),
(
  'Workshop Night: Embracing the Sacred Divine Feminine with Dr. Kathy Gruver',
  E'This week at The District House, our community gathered for a powerful evening with Dr. Kathy Gruver, who guided us through an immersive Sacred Divine Feminine Workshop. The night was a celebration of connection, reflection, and awakening — a space where participants felt safe to explore the wisdom and strength of the divine feminine within.\n\nFrom the very first moment, the energy in the room was vibrant and open. Dr. Gruver invited us into practices that were not only deeply reflective but also highly interactive, encouraging everyone to share, participate, and connect. Laughter, thoughtful conversation, and heartfelt exchanges flowed throughout the evening, creating a circle of trust and empowerment.\n\nWhat stood out most was the engagement of the audience. This wasn''t a passive workshop — it was a living, breathing exchange of stories, insights, and energy. Together, we explored how embodying the divine feminine can bring greater balance, compassion, and creativity into our lives, while also reminding us of the importance of nurturing ourselves and our communities.\n\nEvenings like these remind us why we gather at District216 — to connect, to grow, and to support one another on our paths of healing and awakening.',
  'An immersive workshop exploring the wisdom and strength of the divine feminine within.',
  'District216',
  'healing',
  '2025-07-25',
  '["the district house", "interactive workshop", "sacred feminine", "Divine Feminine", "Sacred Divine Feminine"]'::jsonb
),
(
  'District216 Chief Dreamer Jacob Tell featured on High Times',
  E'District216 founder Jacob Tell was featured in High Times magazine''s article "Not Your Average Myco Bros: 15 Entrepreneurs Building The Future Of Mushrooms Around The World" by Dennis Walker of the Mycopreneur Podcast.\n\nThe article highlights Jacob Tell as one of 15 entrepreneurs shaping the global mushroom movement. It describes District216 as a membership-driven psychedelic social club whose family has produced numerous sold-out events in multiple cities and made a huge statement by drawing 1,500 people to the recent Psychedelic Playhouse event.\n\nThe piece notes that in a space still largely in legal limbo, social clubs like District216 offer a way for people to connect with other mushroom entrepreneurs and psychedelic activists in a safe and highly curated setting that includes live music, expert presenters, and an impeccable atmosphere.\n\nThe broader article celebrates five years of the Mycopreneur movement, which has exploded globally alongside skyrocketing public interest in psilocybin mushrooms and applied mycology. After more than 200 long-form interviews with mushroom entrepreneurs from 40 countries, the author recognizes those who drive meaningful change by offering valuable services and creating useful products.',
  'Jacob Tell featured in High Times as one of 15 entrepreneurs building the future of mushrooms worldwide.',
  'District216',
  'culture',
  '2025-07-22',
  '["press", "high times", "entrepreneurship", "jacob tell", "district216"]'::jsonb
),
(
  'Self Introspection + Healing on Large Canvas: A Psychedelic Saturday with Bryan Siever',
  E'This past Saturday, we hosted something truly special at The District House — a sun-soaked afternoon that blended art, breath, community, and self-discovery in ways only District216 can.\n\nLed by the incredible Bryan Siever of Foot Fourword, who specializes in facilitating workshops for individuals and small groups, this immersive experience invited us to explore our inner worlds and bring them vividly to life on canvas.\n\nThe July sun bathed the parking lot of LoDo Studios in bright light as we gathered to co-create. Easels stood ready, bright paints were laid out, and the group buzzed with anticipation after Bryan''s breath-work and mantra creation process set up our expectations.\n\nWe split into three groups, each collaborating on a large communal canvas themed around one of these natural themes: Fire, Water, and Space. As paint met canvas, each piece evolved into something wildly unique, psychedelic, and deeply expressive. It was incredible to watch strangers become co-creators, blending colors and intentions into shared masterpieces.\n\nMeanwhile, everyone also had the chance to paint their own smaller canvases — personal portals for private exploration and expression.\n\nIndoors Bryan led us through grounding breath-work and a beautiful mantra-writing circle. Together, we paused, tuned inward, and let the power of conscious breath guide us deeper.\n\nThis was more than an art workshop. It was a truly embodied experience; tactile, hands-on, creative, meditative, and deeply mindful. We explored emotional boundaries, personal history, and identity through color, texture, breath, and language.',
  'A sun-soaked afternoon blending art, breathwork, community, and self-discovery on large canvas.',
  'District216',
  'culture',
  '2025-07-15',
  '["the district house", "interactive workshop", "workshop", "art making", "painting", "breathwork", "mantras", "mantra creation"]'::jsonb
),
(
  'District216 featured in "Conscious capitalism and frontier research at Psychedelic Science 2025"',
  E'The Psychedelic Science conference (PS25), organized by the Multidisciplinary Association for Psychedelic Studies (MAPS), returned to Denver from June 16 to 20, drawing an estimated 8,000 people from all walks of life and around the world to celebrate groundbreaking psychedelic research, culture, and community.\n\nThe most important psychedelic gathering of our times convened a "who''s who" of esteemed clinical researchers, venture capitalists, Indigenous representatives, combat veterans, politicians, and more to engage in a spirited exchange of science, advocacy, and "conscious capitalism" at the vanguard of the psychedelic world.\n\nWhile the conference was large enough to merit a repeat occupation of the mammoth Colorado Convention Center, there was a noticeably reduced turnout and much less overall pomp and circumstance than the event''s previous iteration two years ago. But what the conference lacked in hoopla, it more than made up for in community spirit.\n\nDenver decriminalized five powerful natural psychoactive substances in 2022, creating a backdrop of social acceptance and legal protection for the psychedelic community.\n\nDistrict216 produced the breakout event of the week with the Psychedelic Playhouse, a "conference within a conference" that drew over 1,500 people across two days and nights, and ended with a packed dance floor bopping to beats laid down by DJ Kat Walsh.',
  'District216 produced the breakout event at Psychedelic Science 2025 with the Psychedelic Playhouse drawing 1,500+ people.',
  'District216',
  'culture',
  '2025-06-30',
  '["press", "psychedelic science 2025", "Psychedelic Science", "psychedelic playhouse", "maps", "maps psychedelic science 2025"]'::jsonb
),
(
  'Psychedelic Playhouse - Wednesday at Jonas Brothers Bldg., Denver',
  E'Wednesday night, the Psychedelic Playhouse leveled up. We sold out, with over 1,100 people! We transformed the iconic Jonas Bros Building into a full-spectrum playground of mind, body, and soul. Six dynamic discussion panels. Two immersive workshops. A powerful fireside chat. Breakout rooms buzzing with meetups and connection.\n\nOver 20 tables showcasing sponsors, vendors, and community partners. Food, elixirs, samples, and hands-on experiences kept the energy flowing. Art took center stage — live painters, body artists, digital installations, and projection mapping brought the space to life.\n\nAnd the music? Four DJs kept us moving all night long, culminating in a high-vibe Kat Walsh set that had the entire 3rd floor bouncing in unison. It wasn''t just an event — it was a mycelial network in motion.\n\nA celebration of conscious community, shared vision, and psychedelic possibility. This is what happens when the movement shows up in full force.\n\nSpecial thanks to Christian Gray, Jacob Tell, Carly Dutch Greene of Studiodelic, Jonathan Cherkoss of Denver Shroom Fest, MC Dennis of Mycoprenuer, Kat Walsh of The Kat''s Meow, Kyle Rosner of Reality Sandwich, Matt Ritchey of Inner Circle, Cesar Marin of Cultivating Wisdom, George Monty of TrueLife, Henry Winslow of Tricycle Day, Joe Moore of Psychedelics Today, Jennifer Love, the 23 speakers, the dozen Community Partners, Adam Miezio for managing sponsors & vendors, and to Susan Perry and her 20+ amazing volunteers.',
  'Over 1,100 people at the sold-out Psychedelic Playhouse at the iconic Jonas Brothers Building in Denver.',
  'District216',
  'community',
  '2025-06-23',
  '["psychedelic playhouse", "jonas brothers bldg", "maps", "maps psychedelic science 2025", "psychedelic science 2025", "denver"]'::jsonb
),
(
  'Psychedelic Playhouse - Tuesday at Plant Magic Cafe, Denver',
  E'Tuesday night, we stepped into the portal. The Psychedelic Playhouse at Plant Magic Cafe was pure magic — lush lighting, a live painter, sponsors, community partners, and the vibe guided by Kat Walsh and DJ Rev that invited us all to soften and expand.\n\nUpstairs, the ceremony room was standing room only for the Psych-Tank pitch event, where three startups competed for a cash prize and mentorship by the judges.\n\nDiego Ugalde''s Warriorside followed with powerful personal stories from first responders & veterans; and Carly Dutch-Greene''s Psychedelic Networking Hour brought deep connection to close out the room.\n\nMeanwhile, down on the porch, Brent Pella had a packed crowd laughing to his psychedelic comedy set. The energy came alive at Plant Magic Cafe.\n\nThis wasn''t just a party — it was a choose-your-own-adventure of sound, soul, and community. Guests arrived curious and left lit up, connected, and fully expressed. And this was only the beginning.',
  'The Psychedelic Playhouse launches at Plant Magic Cafe in Denver with pitch events, comedy, music, and deep connection.',
  'District216',
  'community',
  '2025-06-23',
  '["psychedelic playhouse", "denver", "maps", "maps psychedelic science 2025", "psychedelic science 2025", "plant magic cafe"]'::jsonb
),
(
  'Remembering Our Kinship and Eco-Consciousness — An Evening with Dr. Brian Stafford',
  E'What does it mean to awaken ecologically? To not just understand nature, but to remember that we are of it?\n\nDr. Brian Stafford, wilderness guide, eco-therapist, and poetic thinker, joined us at The District House to explore that very question. In conversation with Hannah Jo, and in deep dialogue with our community, Brian invited us into a truth so fundamental it''s often forgotten: we are nature. And the forgetting is not universal — it is cultural.\n\nWestern culture, he explained, is unique in its rupture from the natural world. Children are born with an innate ecological consciousness, a felt sense of kinship with the land, the animals, the elements. But this knowing is slowly eroded — by schooling, by economic systems, by family constructs shaped by disconnection and dominance.\n\nIn contrast, Indigenous and nature-based cultures never lose this ecological bond. They don''t speak about the Earth. They speak with it. To be in kin with fire, water, plants, and animals is not poetry — it''s lived reality.\n\nBrian reminded us that what many in the West call an "ecological awakening" is, in truth, a response to a culture that has systematically suppressed our relational knowing. Awakening to nature is not a new discovery — it''s a return.\n\nThe conversation moved beyond psychedelics as a tool for awakening — though Brian acknowledged their power — and into the wider field of reconnection. Dreams. Grief. Stillness. Time on the land. All of these are portals. All are valid. What matters is how we listen. And whether we''re willing to let go of the illusion of separateness.\n\nAudience members shared their own stories — encounters with nature that shifted their perception, moments of stillness that dissolved boundaries, realizations that came not through words but through the body, the soil, the wind. There was laughter. There were tears. There was a collective sense of something ancient returning to the room.',
  'Exploring ecological awakening and the remembrance that we are not separate from nature.',
  'District216',
  'healing',
  '2025-06-13',
  '["the district house", "interview", "eco-conscious", "kinship", "indigenous knowledge", "ecology", "ecological awakening"]'::jsonb
),
(
  'Sacred Fire Ceremony with Dr. Tom Pinkson: A Night of Transformation',
  E'Last week, 35 of us gathered under the stars in Santa Barbara for a powerful and intimate ceremony — The Sacred Fire Ritual led by the beloved Dr. Tom Pinkson, Ph.D. A trailblazer in transpersonal psychology and shamanic healing, Tom brought his decades of experience and luminous heart to our circle, guiding us through an unforgettable evening of ritual, silence, and spirit connection.\n\nWe circled around the fire — not just as individuals, but as a community of seekers. With reverence, we listened as Tom spoke of Tatewari, the Grandfather Fire Spirit, a sacred force in Huichol tradition that burns away what no longer serves and illuminates what is most essential.\n\nEach person was invited to place a stick into the fire — a symbolic release of something we were ready to surrender. Old stories, limiting beliefs, grief, habits — all returned to the flame, alchemized by sacred intention.\n\nFollowing this, we sat in silence for 30 minutes. No phones. No distractions. Just the fire, the night air, and the silent teachings of Tatewari. In this stillness, many of us received visions, feelings, and insights that couldn''t be found in words.\n\nWhen the silence lifted, we went back around the circle — not to speak of what we let go, but to share what we received. What are we grateful for? What did the fire whisper to our hearts? Vulnerability, courage, and truth poured out of us like water.\n\nTom closed the evening with a reading from his newest book, Psychedelic Shaman: Wisdom Warrior Path to Transformation. Tom''s presence — at 80 years young — is living proof that the path of wisdom and love only deepens with time.',
  'A powerful fire ceremony under the stars with shamanic elder Dr. Tom Pinkson.',
  'District216',
  'healing',
  '2025-06-06',
  '["the district house", "workshop", "sacred fire", "sacred fire ceremony", "indigenous knowledge", "indigenous wisdom"]'::jsonb
),
(
  'Surviving Chronic Pain Through Psychedelic Therapy: An Interactive Evening with Paul Forster',
  E'The evening began in a circle. Two, actually. Chairs arranged in concentric rings set the stage for a dynamic and intimate start. Participants paired off, rotated, and explored powerful prompts about pain — its presence, its impact, and what life looks like when pain becomes a constant companion.\n\nThis opening exercise laid the foundation for a night of deep resonance.\n\nAfter the final rotation, the room fell into a quiet hum as Paul Forster picked up his acoustic guitar and played a few tender melodies, softening the space and grounding us in the moment. Then, with gentle candor and piercing honesty, he began to share his story.\n\nChronic pain, as Paul described, came out of nowhere — and yet it brought everything into focus. After a lifetime of psychedelic journeys, spiritual teachings, global service, and creative expression, it was pain that truly cracked him open. This was no ordinary suffering. This was the kind that demands surrender, presence, and the kind of resilience that transforms a person down to their cells.\n\nPaul''s story was not just about pain — it was about devotion. To healing, to being of service, and to sharing the hard-won wisdom of what it means to walk through fire and come out softer, clearer, more connected.\n\nHannah Jo then took the stage to guide an interview with Paul, weaving his life journey into a greater narrative of healing, consciousness, and the gifts that arise from adversity. The evening closed with an open Q&A, where the audience — now bonded by shared vulnerability — asked questions that deepened the collective insight.\n\nThis gathering was a reminder: pain isolates, but storytelling unites. And through psychedelic therapy, community, and courage, even the most persistent pain can become a portal to profound transformation.',
  'A deeply interactive evening exploring chronic pain, psychedelic therapy, and the healing power of storytelling.',
  'District216',
  'healing',
  '2025-05-30',
  '["the district house", "music performance", "Chronic Pain", "Psychedelic Therapy", "storytelling"]'::jsonb
),
(
  'Podcast Spotlight: Jacob Tell on TrueLife — A Digital Dionysus in the Age of Illusion',
  E'In a world saturated with soundbites and spiritual bypassing, the TrueLife Podcast is a howl from the underground — a battlefield of ideas where conformity dies and consciousness is forged in fire. And on May 20, 2025, our Chief Dreamer Jacob Tell stepped into the fire with host George for an episode that''s part ritual, part rebellion, and fully unforgettable.\n\nEpisode Title: Jacob Tell — Digital Dionysus Drenched in Roses\n\nThe TrueLife Podcast isn''t for the faint of heart. It''s for the seekers and misfits, the rebels and philosophers, the edge-walkers who rage against the machine not for chaos — but for clarity. George describes it as a "counterattack against the programmed mediocrity of our times."\n\nFrom his roots touring the globe with Jack Johnson, to launching District216 as a psychedelic sanctuary for conscious connection, Jacob has always been a storyweaver. George calls him a "media mystic" and "chaos conductor" — part poet, part technologist, part time-traveling bard.\n\nTogether they explore the mythic role of technology in the psychedelic renaissance, digital space as a new kind of sacred ceremony, how branding can be weaponized for liberation rather than manipulation, the transformation of feedback loops into fractal consciousness, and what happens when you build systems like they''re sacred groves, not storefronts.\n\nOver the hour-long, high-voltage dialogue, Jacob and George explored what District216 really is: a psychedelic social club and an evolving community guided by member voices, holding roundtables, integration circles, weekly Wednesday meetups, and large Marquee events that blend education and entertainment. They also discussed branding as ritual, bridging generations through psychedelics, and the intersection of AI and psychedelics.',
  'Jacob Tell joins TrueLife podcast for a deep-dive into psychedelics, branding as ritual, and conscious technology.',
  'Jacob Tell',
  'culture',
  '2025-05-24',
  '["press", "podcast", "Jacob tell", "psychedelics", "district216"]'::jsonb
),
(
  'Sonic Stillness: A Music Meditation Study with Jeremy Bieber at The District House',
  E'This week at The District House, we slowed way down. Some of us laid out on yoga mats, others sat quietly in chairs, and together we sank into a shared field of stillness.\n\nGuided by musician and consciousness researcher Jeremy Bieber, the evening was part of a doctoral dissertation study exploring the effects of music on meditation. Volunteers were asked to have at least two years of meditation practice, and what unfolded was a beautiful, contemplative journey inward.\n\nWe began with a 15-minute silent meditation, eyes closed, attention inward. The stillness hung in the air like incense — soft, grounding, subtle. After a short break, we dropped into a second 15-minute meditation, this time accompanied by gentle, ambient music composed by Jeremy himself. The shift was palpable: breath deepened, emotions stirred, and subtle awareness bloomed.\n\nFollowing the meditations, we were invited to reflect through written surveys and open discussion. What emerged was a chorus of insights — some about the contrast between silence and sound, others about the emotional textures that music brought to the inner landscape.\n\nAfterwards, no one rushed out the door. We lingered, chatted, and shared experiences. It was more than a study — it was a space of genuine connection, collective presence, and sonic healing.',
  'A contemplative doctoral dissertation study exploring the effects of music on meditation practice.',
  'District216',
  'culture',
  '2025-05-23',
  '["the district house", "music meditation", "meditation", "survey", "Music Meditation Study", "workshop"]'::jsonb
),
(
  'Mental Wellness Reimagined: An Evening of Psychedelic Insight at 9th Marquee Event',
  E'Saturday night at LoDo Studios wasn''t just an event — it was an ecosystem. A living, breathing activation of art, healing, science, and celebration. Our 9th Marquee Event, themed Mental Wellness & Psychedelics, brought together every element of District216''s vision: elevated experiences, conscious community, and transformative insight.\n\nGuests arrived to the scent of warm food, flickering candles, and the sounds of relaxed connection. Dinner in the outdoor courtyard set the tone — a grounding moment of shared nourishment.\n\nAs the sun set, Jacob Tell, Chief Dreamer of District216, took the stage and lit the spark. With passion, precision, and poetic presence, Jacob reframed the evening''s purpose — not just as a gathering, but as a movement. Through carefully selected video clips, he introduced the power of LSD, MDMA, and Ibogaine in treating trauma, depression, and addiction.\n\nGuests flowed into a cozy fireside space where speakers shared personal stories and answered audience questions. This wasn''t scripted — it was raw, real, and incredibly intimate.\n\nA brilliant, grounded panel of therapists, facilitators, and thought leaders dove deeper into the therapeutic use of psychedelics. They broke down the science and the soul — discussing what''s working, what''s evolving, and what''s still needed.\n\nMr. EOS (with special guest Father Atlas) delivered a high-vibe, multi-instrumental set that moved the crowd from thought to feeling. Later, DJ Kat Walsh dropped into a delicious downtempo groove, holding space for integration through movement and ecstatic release.\n\nInside the venue, our curated vendor village featured conscious brands, educators, and creators. Upstairs, workshops offered smaller group settings for embodied learning. Shiftwave neuro chairs were a fan-favorite, and the outdoor Terpene Lounge was a fragrant haven.\n\nThis night wasn''t something we put on for you. It was something we co-created with you.',
  'The 9th Marquee Event brought together art, healing, science, and celebration around Mental Wellness & Psychedelics.',
  'District216',
  'community',
  '2025-05-17',
  '["marquee event", "mental wellness", "psychedelics", "discussion panel", "fireside chat", "sound healing", "healing modalities"]'::jsonb
)
ON CONFLICT DO NOTHING;


-- ── ADDITIONAL EVENTS (not already in seed) ───────────────────────────────

INSERT INTO public.events (title, description, event_type, category, date, location, venue, speaker_names)
VALUES
(
  'The District House: Conscious Connections Roundtable — "Through The Dark Night"',
  E'Topic: "Through The Dark Night: Trusting the Unraveling"\n\nMembers are Free to attend The District House evenings. Guests Welcome to purchase $15 tickets.\n\nFormat: Networking & Roundtable Conversation.',
  'district_house',
  'roundtable',
  '2026-04-08T17:00:00-07:00',
  '216 E. Gutierrez Street, Santa Barbara, CA 93101',
  'The District House',
  '[]'::jsonb
),
(
  'The District House with Howard Steinberg — "My Journey Through Plant Medicine"',
  E'Topic: "My Journey Through Plant Medicine: From Fear to Healing"\n\nMembers are Free to attend The District House evenings. Guests Welcome to purchase $25 tickets.\n\nSpeaker: Howard Steinberg',
  'district_house',
  'interview',
  '2026-04-15T17:00:00-07:00',
  '216 E. Gutierrez Street, Santa Barbara, CA 93101',
  'The District House',
  '["Howard Steinberg"]'::jsonb
),
(
  'The District House with Shane Mauss: Trips — First Dose + Q&A',
  E'Topic: "Shane Mauss: Trips - First Dose" + Q&A\n\nMembers are Free to attend The District House evenings. Guests Welcome to purchase $35 tickets.\n\nFilmmaker: Shane Mauss',
  'district_house',
  'screening',
  '2026-04-22T17:00:00-07:00',
  '216 E. Gutierrez Street, Santa Barbara, CA 93101',
  'The District House',
  '["Shane Mauss"]'::jsonb
),
(
  'The District House with Beverly Hur — "Sober; Of Sound Mind"',
  E'Topic: "Sober; Of Sound Mind. Going Beyond The Program & Finding Real Healing with Plant Medicine"\n\nMembers are Free to attend The District House evenings. Guests Welcome to purchase $25 tickets.\n\nSpeaker: Beverly Hur',
  'district_house',
  'interview',
  '2026-04-29T17:00:00-07:00',
  '216 E. Gutierrez Street, Santa Barbara, CA 93101',
  'The District House',
  '["Beverly Hur"]'::jsonb
),
(
  'The District House: Interactive Workshop — "BELTANE: IGNITE THE FIRE"',
  E'Interactive Workshop: BELTANE: IGNITE THE FIRE - A Tantric Embodiment Ceremony\n\nGuests Welcome to pre-purchase $55 tickets. Day of Tickets are $75.\n\nFacilitator: Dr. Willow Brown',
  'district_house',
  'workshop',
  '2026-05-01T18:30:00-07:00',
  '216 E. Gutierrez Street, Santa Barbara, CA 93101',
  'The District House',
  '["Dr. Willow Brown"]'::jsonb
),
(
  'Psychedelic Singles Mixer!',
  E'A playful, heart-centered gathering for psychedelic souls ready to spark and connect! Join 6 psychedelic communities, including District216.\n\nWomen and Men welcome to purchase $55 tickets.',
  'district_house',
  'experience',
  '2026-05-17T16:00:00-07:00',
  '5481 Santa Monica Boulevard, Los Angeles, CA 90029',
  'Thymele Arts',
  '[]'::jsonb
),
(
  'The District House with Christian Rasmussen — "The Forgotten Sacrament"',
  E'Topic: "The Forgotten Sacrament: Amanita Muscaria & The Human Story"\n\nMembers are Free to attend The District House evenings. Guests Welcome to purchase $25 tickets.\n\nSpeaker: Christian Rasmussen',
  'district_house',
  'interview',
  '2026-06-10T17:00:00-07:00',
  '216 E. Gutierrez Street, Santa Barbara, CA 93101',
  'The District House',
  '["Christian Rasmussen"]'::jsonb
)
ON CONFLICT DO NOTHING;
