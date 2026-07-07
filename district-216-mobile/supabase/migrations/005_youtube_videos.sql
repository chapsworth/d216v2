-- Add unique constraint if not exists
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'videos_video_url_key') THEN
    ALTER TABLE public.videos ADD CONSTRAINT videos_video_url_key UNIQUE (video_url);
  END IF;
END $$;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 - "High Dose Psilocybin Ceremonies & The Ritual of Intention" with Edward Crowe', '✨ "High Dose Psilocybin Ceremonies & The Ritual of Intention" with Edward Crowe ✨

Date: Wednesday, February 25, 2026

Change Your Lens Series — The District House, Santa Barbara, CA

In this talk, Edward Crowe explores high-dose psilocybin ceremonies as intentional rites of passage, emphasizing preparation, ritual, and the power of intention as catalysts for deep inner exploration. He will discuss the stages of expanded awareness that can emerge in ceremonial work, how to move beyond habitual cognitive loops, and why reverence and respect for this sacred medicine are essential. The conversation will also focus on integration—how insights and psycho-spiritual revelations become a living map for daily life, and how giving back through intentional action allows the teachings of the mushroom to continue guiding us between experiences.

🌙 About the Speaker 🌙

Speaker: Edward Crowe - Music Business Executive, High Dose Psilocybin Ceremonialist

Edward Crowe’s path has been shaped by resilience, creativity, and a lifelong curiosity about consciousness. Fascinated from an early age by the mysterious and otherworldly sparked by stories and books shared by his grandmother, Edward first expressed this curiosity through performance, excelling as a close-up and stage magician in his teens.

At sixteen, his life took a dramatic turn when he was diagnosed with Guillain-Barré syndrome, leaving him temporarily paralyzed and on life support. The long and difficult recovery that followed became a crucible for inner transformation. Discipline rebuilt his body, but creativity and spirituality reshaped his perception—marking a transition from magician to mystic.

Alongside a successful 20+ year career in the music industry, rising from roadie to tour manager, artist manager, and internationally published photographer, Edward turned toward the study of sacred plant medicine and psychedelic practice. Ceremonial work became a way to re-center amid the intensity of life on the road, offerin', 'https://www.youtube.com/watch?v=KDW7K42UPMg', 'https://i.ytimg.com/vi/KDW7K42UPMg/maxresdefault.jpg', 75, 11454, '2026-03-05')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 - Psychedelic Playhouse 2025 Testimonials', 'Psychedelic Playhouse
Jonas Brothers Building, Denver, CO 
Wednesday, June 18, 2025

Wednesday night, the Psychedelic Playhouse leveled up. We sold out, with over 1100 people! We transformed the iconic Jonas Bros Building into a full-spectrum playground of mind, body, and soul. Six dynamic discussion panels. Two immersive workshops. A powerful fireside chat. Breakout rooms buzzing with meetups and connection. 

Over 20 tables showcasing sponsors, vendors, and community partners. Food, elixirs, samples, and hands-on experiences kept the energy flowing. Art took center stage—live painters, body artists, digital installations, and projection mapping brought the space to life. 

And the music? 🔥 Four DJs kept us moving all night long, culminating in a high-vibe Kat Walsh set that had the entire 3rd floor bouncing in unison. It wasn’t just an event—it was a mycelial network in motion. 

A celebration of conscious community, shared vision, and psychedelic possibility. This is what happens when the movement shows up in full force. 

Special thanks to Christian Gray, Jacob Tell, Carly Dutch Greene of Studiodelic, Jonathan Cherkoss of Denver Shroom Fest, MC Dennis of Mycoprenuer, Kat Walsh of The Kat’s Meow, Kyle Rosner of Reality Sandwich, Matt Ritchey of Inner Circle, Cesar Marin of Cultivating Wisdom, George Monty of TrueLife, Henry Winslow of Tricycle Day, Joe Moore of Psychedelics Today, Jennifer Love, the 23 speakers that graced our A Room + B Room + C Room, the dozen Community Partners that brought their communities, Adam Miezio for managing our dynamic sponsors & vendors, and to the epic Susan Perry and her 20+ amazing volunteers for all their dedication and amazing work. 💜', 'https://www.youtube.com/watch?v=3mwMpz_FpCc', 'https://i.ytimg.com/vi/3mwMpz_FpCc/hqdefault.jpg', 1, 22, '2026-03-04')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 - "Journey Inward - A Sacred Sound Ceremony" with Becca Solodon', '✨ "Journey Inward - A Sacred Sound Ceremony" with Becca Solodon ✨

Date: Wednesday, February 4, 2026

Change Your Lens Series — The District House, Santa Barbara, CA

You are invited to an evening of gentle sound at The District House, designed to support deep rest, reflection, and mindful awareness. Guided by the resonant tones of singing bowls and the intuitive use of voice, this immersive sound experience creates a calming, supportive atmosphere for slowing down and turning inward. As the music moves through the body, it helps the nervous system soften, quiets the mind, and creates space for subtle emotional and spiritual renewal.

🌙 About the Performer 🌙

Performer: Becca Solodon

Becca Solodon is a Santa Barbara native and lifelong musician whose relationship with sound healing began at a young age. After a personal battle with cancer as a teenager that resulted in the amputation of the lower part of her leg, she turned to songwriting and recording music as both a creative outlet and a source of inner healing. Music became a way to process difficult experiences, reconnect with herself, and find meaning during a formative time in her life.

For the past 20 years, Becca has worked in the nonprofit sector, bringing compassion, presence, and care into her work. Her path to sound healing deepened years later while supporting her mother through her own cancer journey. During this time, she began regularly attending sound baths and found them to be a transformative and restorative practice that soothed the nervous system and created space for quiet reflection and inward connection.

Inspired by the depth of her experiences, Becca completed a comprehensive Sound Sage training and offers immersive sound journeys using crystal and Tibetan bowls and soothing vocal toning.

Her offerings are guided by presence, heart, and deep listening, creating a sacred yet grounded space for participants to slow down, turn inward, and reconnect with their inner wisdom. Through sound and', 'https://www.youtube.com/watch?v=iqLLQmw9q64', 'https://i.ytimg.com/vi/iqLLQmw9q64/maxresdefault.jpg', 74, 83, '2026-03-03')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 - "From Microdosing to Amazonian Ceremony: How Plant Medicine..." with Shine Rilling', '✨ "From Microdosing to Amazonian Ceremony: How Plant Medicine Can Assist the Experience of Being Human and Open Us to the Authentic Source of Life" with Shine Rilling ✨

Date: Wednesday, November 12, 2025

Change Your Lens Series — The District House, Santa Barbara, CA

Plant medicines have been honored for centuries as allies in healing, creativity, and awakening. In this talk, Shine Rilling will explore how these medicines—from the subtle guidance of microdosing to the profound teachings of ayahuasca—can support the human journey. Together, we will examine how plant medicine helps us reconnect with the authentic source of life, restore well-being, and open to greater love, presence, and creativity. In a modern world filled with distractions and disconnection, these sacred tools offer a pathway to our natural vitality and authentic expression.


🌙 About the Speaker

Speaker: Shine Rilling, Life Force Ally

Shine Rilling is a visionary, public speaker, teacher, healer, musician, and Earth ally livicated to human transformation and planetary healing. He is the founder of World Peace Tribe, Peace Sticks, Bee Magic Sacred Chocolate, Shining Lion Music, and the Uni Kawa Shipibo Center for World Peace. With a background in biology (honors degree, University of San Diego) and minors in psychology, philosophy, and Spanish, Shine integrates both scientific and spiritual perspectives into his work. He is also a devoted father, committed to the well-being of children and future generations.

Raised in a family that grew medicinal gardens and practiced herbal healing, Shine’s path with plants began in childhood. Early exposure to Native American ceremonies deepened his connection to spirit, nature, and ancestral ways of knowing. His lifelong love of surfing, ecology, movement, and indigenous wisdom traditions has taken him to over 15 countries, where he has studied Taoism, Yoga, Capoeira, and trained with shamans from the Americas, Africa, Hawaii, and Indonesia.

Through his i', 'https://www.youtube.com/watch?v=99d9xVfDIsg', 'https://i.ytimg.com/vi/99d9xVfDIsg/maxresdefault.jpg', 93, 30, '2025-11-25')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 - Martian Circus 5D Live Experience (Live Music)', 'An Extra-Ordinary Terrestrial Experience invaded Santa Barbara! 

• Live original music by Martian Circus
• The 5D Starship Stage and 5D Art exploration
• Uplifting 5D Experience
• Multi-sensory 5D activation and cosmic dance party in blacklight
• Interactive performances featuring special guests
• Intentional gathering and connection
• Close the portal with a 5D Sound Bath

https://www.martiancircus.com/', 'https://www.youtube.com/watch?v=BymBKEVs2_M', 'https://i.ytimg.com/vi/BymBKEVs2_M/hqdefault.jpg', 1, 14, '2025-11-20')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 Memberships Explained', '🎥 District216 Memberships Explained | Join the Movement 💜

Welcome to District216 — a membership-driven psychedelic social club for thinkers, creators, and trailblazers. Based in Santa Barbara, CA, we’re building conscious community through art, music, cannabis, and psychedelics — creating spaces for connection, healing, learning, and expanding awareness. 🌈

In this video, we break down the different membership tiers and how you can become part of the movement to normalize psychedelics in daily life:

🌐 Online Membership – $19.99/month
Access our online community & curriculum, plus get exclusive discounts on all District216 events.

🏠 TDH Membership (The District House) – $64.99/month
Attend select in-person gatherings at The District House, connect deeply with members, and enjoy 50% off Marquee Events.

🌟 Marquee Membership – $140/month
Get unlimited access to The District House, priority admission to all Marquee Events, and the opportunity to co-create an evening experience.

💼 Business Membership – $299/month
Designed for conscious entrepreneurs and organizations who want to sponsor, host, and amplify psychedelic community events while gaining visibility within our network.

💬 Whether you’re here to learn, heal, collaborate, or lead—District216 is your home for conscious connection and cultural evolution.

👉 Become a Member: https://district216.com/memberships
👉 Explore Upcoming Events: https://district216.com

#District216 #Psychedelics #Community #Consciousness #Healing #Art #Music #SantaBarbara #PsychedelicCommunity #ExpandYourMind #PsychedelicRenaissance 💜', 'https://www.youtube.com/watch?v=xT6wn0z3gmY', 'https://i.ytimg.com/vi/xT6wn0z3gmY/maxresdefault.jpg', 3, 77, '2025-10-27')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 - "Death And  Psychedelics" Marquee Event (09/27/2025)', '00:00 INTRODUCTION by Kat Walsh
10:43 D216 INTRO VIDEO with Jacob Tell
13:05 OPENING CHANT by Jon Vasu Seskevich
17:41 FIRESIDE CHAT: "The Art of Good Endings: Apprenticing with Everyday Death"
31:35 MICHAEL VIDEO 
35:00 FIRESIDE CHAT: "Sacred Passage: Psychedelics as Guides Through Death and Dying"
56:39 DROPS OF WATER VIDEO
59:45 DISCUSSION PANEL: "Death & Psychedelics"
District216 Marquee Event: Death & Psychedelics

This powerful evening brought our community together to explore the most universal psychedelic journey of all: the mystery of death, the art of good endings, and the healing potential that emerges when we confront impermanence with openness and reverence.

Featured Conversations

FIRESIDE CHAT — “The Art of Good Endings: Apprenticing with Everyday Death”
with Jaclyn Vouthouris & Jacob Tell

FIRESIDE CHAT — “Sacred Passage: Psychedelics as Guides Through Death and Dying”
with Jacqueline Lopez & Amy Slonaker

DISCUSSION PANEL — “Death & Psychedelics”
Featuring:
• Jon Vasu Seskevich — Spiritual Seeker, Healer, Retired RN, BSN, BA
• Christine Caldwell — Founder/Executive Director, End of Life Psychedelic Care
• Mary Telliano — Death Doula; Founder, The Anam Cara Academy
Moderated by Kat Walsh (Trip On This Podcast)

Note: Live Music by DJ Megi & Kat’s Meow with visuals by Michael Strauss is not included in this video.

About Marquee Events

District216’s Marquee Events bring the psychedelic renaissance to life through:
✨ Fireside Chats
✨ Expert Panels
✨ Dinner & Elixirs
✨ Immersive Experiences
✨ Music & Art
✨ Conscious Community

Hosted at LoDo Studios, Santa Barbara, CA.

📸 JOURNAL POST (FULL RECAP + PHOTOS)

https://www.district216.com/journal/marquee-event-recap-death-psychedelics-the-three-faces-of-death

ABOUT DISTRICT216

District216 is a members-only psychedelic social club in Santa Barbara, CA for thinkers, creators, and trailblazers. Our mission is to cultivate vibrant communities of psychedelic pioneers who explore new ideas, expand consciousne', 'https://www.youtube.com/watch?v=7MGlVAUVooU', 'https://i.ytimg.com/vi/7MGlVAUVooU/maxresdefault.jpg', 106, 32, '2025-10-23')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 - "Death & Psychedelics" Marquee Event Recap', '💀✨ DEATH & PSYCHEDELICS — OUR 10TH MARQUEE EVENT! ✨💀

#10 baby!! WOW. What. A. Night. 🌈

From sacred chants to fire dancers, from elixirs & mocktails to deep conversations about death, ego dissolution, and what it means to die well — Death & Psychedelics was an unforgettable journey of healing, art, and community. 🕯️🔥🍄

We laughed. We cried. We danced. We let go.
Together, we explored the three faces of death:
• everyday letting go
• ego death
• and the sacred transition at the end of life 💜

Deep gratitude to our speakers, performers, sponsors, and this beautiful community who continue to show up with open hearts and curious minds. You make District216 what it is.

📸 Journal Recap:
https://www.district216.com/journal/marquee-event-recap-death-psychedelics-the-three-faces-of-death

💜 Become a Member:
https://app.district216.com/

#District216 #DeathAndPsychedelics #MarqueeEvent #EgoDissolution #PsychedelicHealing #ConsciousCommunity #SantaBarbaraEvents #LoDoStudios 💜', 'https://www.youtube.com/watch?v=DSHjGFtucpU', 'https://i.ytimg.com/vi/DSHjGFtucpU/hqdefault.jpg', 2, 51, '2025-10-15')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('Welcome to District216: Your Psychedelic Social Club', '🌌 Welcome to District216 — your psychedelic social club based in Santa Barbara.

Founded in 2022, we’re a membership-driven community dedicated to connection, healing in community, learning, and expanding consciousness through art, music, cannabis, and psychedelics.

At District216, we work to:
✨ Destigmatize psychedelics and normalize safe, responsible use.
✨ Create spaces for open dialogue where vulnerability is welcome.
✨ Build a cultural movement rooted in creativity, compassion, and community.

As a member, you’ll unlock:
🌿 Weekly gatherings at The District House
🌌 Quarterly Marquee Events with immersive experiences
🎥 Our Change Your Lens video library of talks and panels
🌀 Access to our Psychedelic Concierge service
💬 An online hub to connect, share, and grow together

This is a space for thinkers, creators, and trailblazers to come together and expand what’s possible. 💜

👉 Learn More: https://district216.com
👉 Become A Member: https://app.district216.com', 'https://www.youtube.com/watch?v=Fu1pQXc17tE', 'https://i.ytimg.com/vi/Fu1pQXc17tE/maxresdefault.jpg', 2, 150, '2025-09-11')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 - "Psychotropic Activations of the Human Energy Body" with Robert J. Gilbert, PhD', 'Topic: "Psychotropic Activations of the Human Energy Body: Key Methods & Patterns"

Speaker: Robert J. Gilbet, PhD

Date: Wednesday, January 24, 2024

The District216 "Change Your Lens Series" is filmed during evenings at The District House in Santa Barbara, CA. Members and guests comprise the audience. 

Speaker Bio: Robert J. Gilbert, PhD

Robert J. Gilbert Ph.D. is the founder of the Vesica Institute for Holistic Studies. He is a former U.S. Marine Corps instructor in the field of Nuclear-Biological-Chemical Warfare Defense. Dr. Gilbert holds a doctorate in International Studies, and has conducted original research for over 30 years into the energy and consciousness development practices of traditions around the world. Dr. Gilbert has an extensive background in ancient and modern holistic health methods. He was the first person outside of Egypt to be certified as an instructor in the new energy science of BioGeometry. Dr. Gilbert recently completed his television series on the Gaia network entitled Sacred Geometry & Spiritual Science, and his presentations with the Oxford University Psychedelic Society were recently posted online. For more information on his work and to access his online and live trainings, see https://vesica.org


ABOUT DISTRICT216
District216 is a members only psychedelic social club based in Santa Barbara, CA for thinkers, creators & trailblazers. Our mission is to cultivate lively communities of psychedelics pioneers that exchange ideas, explore health innovations, author new policies, and grow the ecosystem into a thriving industry. Our longterm vision is to advance the full legalization and normalization of psychedelics use in our daily lives, worldwide.

Become A Member Today: https://www.district216.com/member-application', 'https://www.youtube.com/watch?v=Qvk_43xGbkw', 'https://i.ytimg.com/vi/Qvk_43xGbkw/maxresdefault.jpg', 105, 8944, '2025-08-23')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 - "Art + Science of Ketamine-Assisted-Therapy" with Dr. Elizabeth Wolfson & Samantha Lau', 'Topic: "Mixing up the Medicine: Art + Science of Ketamine-Assisted-Therapy and Getting the Most from the Process"

Speakers: Dr. Elizabeth Wolfson & Samantha Lau

Description: Ketamine Assisted Therapy (KAP) offers a unique experience insofar as it combines the psycho-biological effects of medicine on our mind-body system within a psychotherapy process. But is psychotherapy an art or a science? This time-tested question has not yet been answered as research studies largely conclude that while any number of therapy approaches and techniques are effective, positive outcome resides at its heart, within the therapeutic alliance. If so, how do we know what to look for when seeking a professional facilitator? Moreover, once we enter therapy, how can we trust the process with its promise of positive outcomes?

Date: Wednesday, February 5, 2025

The District216 "Change Your Lens Series" is filmed during evenings at The District House in Santa Barbara, CA. Members and guests comprise the audience. 


Speakers: Dr. Elizabeth Wolfson & Samantha Lau

Dr. Elizabeth Wolfson has been a licensed, psychotherapist practicing for over twenty years in Santa Barbara. Currently, she integrates Ketamine-Assisted Psychotherapy and Psychedelic- Supportive Psychotherapy into her practice and is also a consultant to psychedelic companies. In addition to her academic degrees, her training includes Certification in Psychedelic-Assisted Therapy and Research from California Institute of Integral Studies, MDMA Therapy Training from Multidisciplinary Association for Psychedelic Studies (MAPS) and Ketamine-Assisted Psychotherapy from the Ketamine Training Center. Additionally, she is trained and certified in Embodied Leadership and Integrative Somatic Trauma Therapy. From 2020-2023 she served as Vice President of Clinical Services for Field Trip Health, an international Ketamine-Assisted Psychotherapy company. Dr. Wolfson has published and presented on Psychedelic-Supportive Psychotherapy, Ketamine-', 'https://www.youtube.com/watch?v=GMzFApv846o', 'https://i.ytimg.com/vi/GMzFApv846o/maxresdefault.jpg', 79, 75, '2025-07-28')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 - Kate Wysocki Clip "Spiritual Surrender"', '', 'https://www.youtube.com/watch?v=hHN-uY-SnbA', 'https://i.ytimg.com/vi/hHN-uY-SnbA/maxresdefault.jpg', 3, 7, '2025-07-15')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 - Kate Wysocki Clip "Knowing Yourself"', '', 'https://www.youtube.com/watch?v=KEI8Xf46lg0', 'https://i.ytimg.com/vi/KEI8Xf46lg0/maxresdefault.jpg', 3, 21, '2025-07-15')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 - Kate Wysocki Clip "Importance of Connection"', '', 'https://www.youtube.com/watch?v=CqZgNwEJ7BA', 'https://i.ytimg.com/vi/CqZgNwEJ7BA/maxresdefault.jpg', 1, 5, '2025-07-15')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('Psychedelic Playhouse "Leveled Up" in Denver 2025', 'District216 Psychedelic Social Club went from Startup in Santa Barbara to Full Scale Psychedelic Playhouse Event in Denver at the MAPS Psychedelic Science Conference!

#psychedelic #psychedelics', 'https://www.youtube.com/watch?v=bBpWQkce03Q', 'https://i.ytimg.com/vi/bBpWQkce03Q/maxresdefault.jpg', 1, 1169, '2025-07-01')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('Psychedelic Playhouse 2025 - Wednesday at Jonas Brothers Bldg, Denver, CO', 'Wednesday June 18th, 2025, the Psychedelic Playhouse leveled up. We sold out, with over 1100 people! We transformed the iconic Denver based Jonas Bros Building into a full-spectrum playground of mind, body, and soul. Six dynamic discussion panels. Two immersive workshops. A powerful fireside chat. Breakout rooms buzzing with meetups and connection. Over 20 tables showcasing sponsors, vendors, and community partners. Food, elixirs, samples, and hands-on experiences kept the energy flowing. Art took center stage—live painters, body artists, digital installations, and projection mapping brought the space to life. And the music? 🔥 Four DJs kept us moving all night long, culminating in a high-vibe Kat Walsh set that had the entire 3rd floor bouncing in unison. It wasn’t just an event—it was a mycelial network in motion. A celebration of conscious community, shared vision, and psychedelic possibility. This is what happens when the movement shows up in full force. 

Special thanks to Christian Gray, Jacob Tell, Carly Dutch Greene of Studiodelic, Jonathan Cherkoss of Denver Shroom Fest, MC Dennis of Mycoprenuer, Kat Walsh of The Kat’s Meow, Kyle Rosner of Reality Sandwich, Matt Ritchey of Inner Circle, Cesar Marin of Cultivating Wisdom, George Monty of TrueLife, Henry Winslow of Tricycle Day, Joe Moore of Psychedelics Today, Jennifer Love, the 23 speakers that graced our A Room + B Room + C Room, the dozen Community Partners that brought their communities, Adam Miezio for managing our dynamic sponsors & vendors, and to the epic Susan Perry and her 20+ amazing volunteers for all their dedication and amazing work. 💜', 'https://www.youtube.com/watch?v=KHhSGbXYKSE', 'https://i.ytimg.com/vi/KHhSGbXYKSE/maxresdefault.jpg', 2, 51, '2025-06-29')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('Psychedelic Playhouse 2025 - Tuesday at Plant Magic Cafe, Denver, CO', 'Tuesday, June 17, we stepped into the portal. The Psychedelic Playhouse at Denver based Plant Magic Cafe was pure magic—lush lighting, a live painter, sponsors, community partners, and the vibe guided by Kat Walsh and DJ Rev that invited us all to soften, and expand. Upstairs, the ceremony room was standing room only for the Psych-Tank pitch event, where three startups competed for a cash prize and mentorship by the judges. Diego Ugalde’s Warriorside followed with powerful personal stories from first responders & veterans; and Carly Dutch-Greene’s Psychedelic Networking Hour brought deep connection to close out the room. Meanwhile, down on the porch, Brent Pella had a packed crowd laughing to his psychedelic comedy set. The energy came alive at Plant Magic Cafe. This wasn’t just a party—it was a choose-your-own-adventure of sound, soul, and community. Guests arrived curious and left lit up, connected, and fully expressed. And this… was only the beginning. 💜', 'https://www.youtube.com/watch?v=WUsgy8T_PEg', 'https://i.ytimg.com/vi/WUsgy8T_PEg/maxresdefault.jpg', 1, 78, '2025-06-29')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 Homepage Video (2025) 4K', 'A nice looping video for the home page of District216.com', 'https://www.youtube.com/watch?v=ujyYLNkPnKo', 'https://i.ytimg.com/vi/ujyYLNkPnKo/maxresdefault.jpg', 1, 6, '2025-05-13')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 "Sexual Wellness & Psychedelics" Marquee Event Promo (3/1/2025)', 'District216 Marquee Event: "Sexuall Wellness & Psychedelics"

Date: Saturday, March 1, 2025

Marquee Events feature Psychedelics Fireside Chat • Discussion Panel • Live Music • Dinner & Elixirs • Networking • Immersive Experiences • Community.  Hosted at LoDo Studios in Santa Barbara, CA. 

FIRESIDE CHAT SPEAKERS: 
Hannah Jo & Yossef Sagi on Sexual Healing

DISCUSSION PANEL: 
Susannah Stokes, Parham Farsi, Alisa Marie, and moderator Kat Walsh (Trip on This Podcast)

JOURNAL POST WITH PHOTOS:
https://www.district216.com/journal/becoming-the-bridge-a-night-of-sexual-healing-amp-psychedelics-for-8th-district216-marquee-event


ABOUT DISTRICT216
District216 is a membership driven psychedelic social club based in Santa Barbara, CA for thinkers, creators & trailblazers. Centered around community, healing, learning, and consciousness expansion through art, music, cannabis, and psychedelics. Our mission is to cultivate lively communities of psychedelics pioneers that exchange ideas, explore health innovations, author new policies, and grow the ecosystem into a mindful industry. Our long term vision is to advance the full legalization and normalization of healthy psychedelics use in our daily lives, worldwide.

Become A Member Today: https://app.district216.com', 'https://www.youtube.com/watch?v=z6B0Isai-yo', 'https://i.ytimg.com/vi/z6B0Isai-yo/maxresdefault.jpg', 1, 9, '2025-04-16')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 - Full Program "Sexual Healing & Psychedelics" Marquee Event (03/01/2025)', 'District216 Marquee Event: "Sexual Healing & Psychedelics"

1. INTRODUCTION by Kat Walsh

2. BREATHWORK by Alisa Marie

3. D216 INTRODUCTION: District216 founder and Chief Dreamer Jacob Tell shares Dr. Robert Gilbert Tribute Video, and the WHY behind this Sexual Healing & Psychedelics -- "Becoming the Bridge."

4. FIRESIDE CHAT: Hannah Jo & Yossef Sagi

5. SACRED DANCE by KiaOra

6. DISCUSSION PANEL: Susannah Stokes, Parham Farsi, Alisa Marie, Moderator: Kat Walsh

7. (not included in this video) LIVE MUSIC by KiaOra, Sam Sherman + CTLN, and Kat Walsh with Visuals by Michael Strauss

Marquee Events feature Psychedelics Fireside Chat • Discussion Panel • Live Music • Dinner & Elixirs • Networking • Immersive Experiences • Community.  Hosted at LoDo Studios in Santa Barbara, CA. 

JOURNAL POST WITH PHOTOS
https://www.district216.com/journal/becoming-the-bridge-a-night-of-sexual-healing-amp-psychedelics-for-8th-district216-marquee-event

ABOUT DISTRICT216
District216 is a members only psychedelic social club based in Santa Barbara, CA for thinkers, creators & trailblazers. Our mission is to cultivate lively communities of psychedelics pioneers that exchange ideas, explore health innovations, author new policies, and grow the ecosystem into a thriving industry. Our longterm vision is to advance the full legalization and normalization of psychedelics use in our daily lives, worldwide.

Become A Member Today: http://app.district216.com/

00:10 Kat Walsh Welcome
10:26 Breathwork by Alisa Marie
13:46 Dr. Robert Gilbert Tribute 
17:37 "Becoming the Bridge" by Jacob Tell
28:44 Fireside Chat with
49:56 Sacred Dance by KiaOra 
57:33 Discussion Panel', 'https://www.youtube.com/watch?v=rHMwZeqc85o', 'https://i.ytimg.com/vi/rHMwZeqc85o/maxresdefault.jpg', 116, 59, '2025-04-08')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 - Dr. Robert Gilbert Tribute', 'Dr. Robert Gilbert, PhD sadly passed through in February 2025. We are grateful he was able to grace The District House for an enriching evening back in January 2024. This proved to be our most packed house evening at The District House to date. We love and miss Robert.

We screened this tribute at our 8th Marquee Event, "Sexual Healing & Psychedelics" here at LoDo Studios in Santa Barbara, CA on Saturday, March 1, 2025.  The crowd responded beautifully to this tribute of Robert.', 'https://www.youtube.com/watch?v=zhEzjC6G9Gs', 'https://i.ytimg.com/vi/zhEzjC6G9Gs/maxresdefault.jpg', 3, 560, '2025-03-03')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 - Full Program "Art & Psychedelics" Marquee Event (11/16/2024)', 'District216 Marquee Event: "Art & Psychedelics"

1. D216 INTRODUCTION: District216 founder and Chief Dreamer Jacob Tell shares the WHY behind this Music & Psychedelics: at the intersection of healing and creativity.

2. FIRESIDE CHAT SPEAKERS: Sam Sharman, Artist & Musician + Dave Zaboski, Illustrator & Animator

3. MUSIC PERFORMANCE by Sam Sharman

4. PANELISTS: Orielle Anais, Painter & Sculptor, Marco Pinter, MindClay, JoAnn Kuchera-Morin, Media Artist/Composer, Carlos Grasso, Painter & Mixed Media, Moderator: Kat Walsh, (Trip on This Podcast)

5. (not included in this video) LIVE MUSIC by Torkom Ji &  DJ Kat Walsh with Visuals by Michael Strauss

Marquee Events feature Psychedelics Fireside Chat • Discussion Panel • Live Music • Dinner & Elixirs • Networking • Immersive Experiences • Community.  Hosted at LoDo Studios in Santa Barbara, CA. 

JOURNAL POST WITH PHOTOS
COMING SOON

ABOUT DISTRICT216
District216 is a members only psychedelic social club based in Santa Barbara, CA for thinkers, creators & trailblazers. Our mission is to cultivate lively communities of psychedelics pioneers that exchange ideas, explore health innovations, author new policies, and grow the ecosystem into a thriving industry. Our longterm vision is to advance the full legalization and normalization of psychedelics use in our daily lives, worldwide.

Become A Member Today: https://www.district216.com/member-application

0:00 Kat Walsh Welcomes to our Marquee Event
10:54 Jacob Tell''s District216 Presentation 
21:00 Fireside Chat with Dave & Sam
40:35 Music Performance by Sam Sharman
55:29 Discussion Panel', 'https://www.youtube.com/watch?v=z30vEcF9ro8', 'https://i.ytimg.com/vi/z30vEcF9ro8/maxresdefault.jpg', 100, 26, '2024-12-30')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 "Art & Psychedelics" Marquee Event Recap (11/16/2024)', 'District216 Marquee Event: "Art & Psychedelics"

Date: Saturday, November 16, 2024

Marquee Events feature Psychedelics Fireside Chat • Discussion Panel • Live Music • Dinner & Elixirs • Networking • Immersive Experiences • Community.  Hosted at LoDo Studios in Santa Barbara, CA. 

FIRESIDE CHAT SPEAKERS: 
Sam Sharman, Artist & Musician
Dave Zaboski, Illustrator & Animator

DISCUSSION PANEL: 
Orielle Anais, Painter & Sculptor
Marco Pinter, MindClay
JoAnn Kuchera-Morin, Media Artist/Composer
Carlos Grasso, Painter & Mixed Media
Moderator: Kat Walsh, (Trip on This Podcast)

JOURNAL POST WITH PHOTOS
TBD

ABOUT DISTRICT216
District216 is a membership driven psychedelic social club based in Santa Barbara, CA for thinkers, creators & trailblazers. Centered around community, healing, learning, and consciousness expansion through art, music, cannabis, and psychedelics. Our mission is to cultivate lively communities of psychedelics pioneers that exchange ideas, explore health innovations, author new policies, and grow the ecosystem into a mindful industry. Our long term vision is to advance the full legalization and normalization of healthy psychedelics use in our daily lives, worldwide.

Become A Member Today: https://app.district216.com', 'https://www.youtube.com/watch?v=lWLXDQddGxE', 'https://i.ytimg.com/vi/lWLXDQddGxE/maxresdefault.jpg', 2, 47, '2024-11-26')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 - "Healing Beyond the Diagnosis: Moving From Darkness to Light" with Kate Wysocki', 'Topic: “Healing Beyond the Diagnosis: Reclaiming Your Power & Moving From Darkness to Light”

Speaker: Kate Wysocki, Yoga Teacher & Wellness Mentor

Description: In the summer of 2019, I hit rock bottom...hard. After a lifetime of fighting through the pain, mastering the art of smiling on the outside no matter how dark I felt on the inside, I didn''t believe I had the strength to continue living in that way (a life that included narcissistic abuse from both family members & my now ex-husband) and chose to attempt to end my life through my addiction to alcohol - ultimately deciding to drink myself to death instead of continuing this life filled with confliction between what I expressed outside and what I felt inside. Fortunately, the universe had other plans for me and my attempts at annihilation were thwarted...

Date: Wednesday, November 6, 2024

The District216 "Change Your Lens Series" is filmed during evenings at The District House in Santa Barbara, CA. Members and guests comprise the audience. 

Speaker Bio: Kate Wysocki, Yoga Teacher & Wellness Mentor

Kate is a Yoga Teacher & Wellness Mentor living in Santa Barbara, California. She is a Midwestern girl, born & raised in Michigan, attending University of Michigan from 2007-2011 (where she majored in Economics) and then moving to Chicago to work in advertising for Ogilvy & Mather from 2011-2020. Kate is fully aware she did not choose a life dedicated to living in service and supporting those through wellness & recovery, but rather that she got a second chance at life and this life chose her. Kate has spent the past 4.5 years embarking on a journey of self discovery - a journey that took her around the globe, where she explored the corners of the Earth to find insights that would help her reclaim her soul. From the Sacred Valley of Peru, to the beaches of Indonesia, the mountains of Japan to the remote islands of Portugal, Kate has collected a personal toolbox that she can''t wait to share with her students & co', 'https://www.youtube.com/watch?v=E86SJH5mnq8', 'https://i.ytimg.com/vi/E86SJH5mnq8/maxresdefault.jpg', 86, 75, '2024-11-22')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('KA! Empathogenics at District216', 'During an Evening at The District House featuring Stephanie Karzon (MS CLIN PHARM) & Jane Garnett (LMFT) they spoke about @KA.Empathogenics kanna extract product, and shared it with the crowd.

Date: June 5, 2024
Topic: “MDMA: Bridging the Gap Between Healing and Joy”
Location: LoDo Studios - Santa Barbara, CA

Stephanie Karzon''s career as a clinical pharmacologist and researcher transcends traditional boundaries. Just as the laboratory bench symbolizes her educational roots, her journey has extended further, blending clinical excellence with strategic mindset, and entrepreneurship with artistry. Stephanie explores the intersections of psychedelic and plant medicine with neurology, as well as women''s health, and rehabilitative therapies. She conducts research with the Neurology Centre of Toronto and advises the Microdosing Collective. Through her consultancy, Beyond the Bench, her goal is to provide comprehensive guidance and expert advice to clinics and plant medicine/ natural product companies, offer open access education, conduct research, and support initiatives seeking to make a positive impact. Beyond healthcare, Stephanie has ventured into creating communities centered around music (Public Secret), philanthropy (The Last6), and the fantastic world of fungi (Mt Mushmore, Higher Elevations).

Jane Garnett is an Oxford-educated Marriage and Family Therapist, EMDR practitioner, and host of the podcast “Sex, Psychics & Psychedelics.” Jane has produced several films including executive producing “The Illusionist,” Co-producing “Of Night and Light: The story of Iboga and Ibogaine” and advising on the Michael Pollen series “How to Change your Mind.”

ABOUT DISTRICT216
District216 is a membership driven psychedelic social club based in Santa Barbara, CA for thinkers, creators & trailblazers. Centered around community, healing, learning, and consciousness expansion through art, music, cannabis, and psychedelics. Our mission is to cultivate lively communities of psych', 'https://www.youtube.com/watch?v=fgWH2MEtOY8', 'https://i.ytimg.com/vi/fgWH2MEtOY8/maxresdefault.jpg', 2, 46, '2024-06-21')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 "Music & Psychedelics" Marquee Event Recap (05/18/2024)', 'District216 Marquee Event: "Music & Psychedelics"

Date: Saturday, May 18, 2024

Marquee Events feature Psychedelics Fireside Chat • Discussion Panel • Live Music • Dinner & Elixirs • Networking • Immersive Experiences • Community.  Hosted at LoDo Studios in Santa Barbara, CA. 

FIRESIDE CHAT SPEAKERS: Torkom Ji (Quantum Harmonix), Brandon Deroche (PORTAL / Propeller)

PANELISTS: Raghu Markus (Ram Dass''s Love Serve Remember Foundation), Matt Philips (Silverback Management & Cali Vibes Festival), Isaac Sabu (Biotune), and Moderator: Kat Walsh (Trip on This Podcast)

JOURNAL POST WITH PHOTOS
https://www.district216.com/journal/sb-independents-the-therapeutic-power-of-sound-and-psychedelics

ABOUT DISTRICT216
District216 is a membership driven psychedelic social club based in Santa Barbara, CA for thinkers, creators & trailblazers. Centered around community, healing, learning, and consciousness expansion through art, music, cannabis, and psychedelics. Our mission is to cultivate lively communities of psychedelics pioneers that exchange ideas, explore health innovations, author new policies, and grow the ecosystem into a mindful industry. Our long term vision is to advance the full legalization and normalization of healthy psychedelics use in our daily lives, worldwide.

Become A Member Today: https://app.district216.com', 'https://www.youtube.com/watch?v=xFmMTtZQcEs', 'https://i.ytimg.com/vi/xFmMTtZQcEs/maxresdefault.jpg', 1, 12, '2024-06-14')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 - Fireside Chat + Sound Meditation "Music & Psychedelics" Marquee Event (05/18/2024)', 'District216 Marquee Event: "Music & Psychedelics"

1. D216 INTRODUCTION: https://youtu.be/GT7ECDQxPw0

2. FIRESIDE CHAT SPEAKERS: Torkom Ji (Quantum Harmonix), Brandon Deroche (PORTAL / Propeller)
+
SOUND MEDITATION with Torkom Ji (Quantum Harmonix)

3. DISCUSSION PANEL: https://youtu.be/ioLhJrDPzVo

Date: Saturday, May 18, 2024

Marquee Events feature Psychedelics Fireside Chat • Discussion Panel • Live Music • Dinner & Elixirs • Networking • Immersive Experiences • Community.  Hosted at LoDo Studios in Santa Barbara, CA. 

JOURNAL POST WITH PHOTOS
https://www.district216.com/journal/sb-independents-the-therapeutic-power-of-sound-and-psychedelics

ABOUT DISTRICT216
District216 is a members only psychedelic social club based in Santa Barbara, CA for thinkers, creators & trailblazers. Our mission is to cultivate lively communities of psychedelics pioneers that exchange ideas, explore health innovations, author new policies, and grow the ecosystem into a thriving industry. Our longterm vision is to advance the full legalization and normalization of psychedelics use in our daily lives, worldwide.

Become A Member Today: https://www.district216.com/member-application', 'https://www.youtube.com/watch?v=_j6Hga2MI74', 'https://i.ytimg.com/vi/_j6Hga2MI74/maxresdefault.jpg', 24, 16, '2024-06-10')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 - Jacob''s Intro "Music & Psychedelics" Marquee Event (05/18/2024)', 'District216 Marquee Event: "Music & Psychedelics"

1. D216 INTRODUCTION: District216 founder and Chief Dreamer Jacob Tell shares the WHY behind this Music & Psychedelics: at the intersection of healing and creativity.

2. FIRESIDE CHAT + SOUND MEDITATION: https://youtu.be/_j6Hga2MI74

3. DISCUSSION PANEL: https://youtu.be/ioLhJrDPzVo

Date: Saturday, May 18, 2024

Marquee Events feature Psychedelics Fireside Chat • Discussion Panel • Live Music • Dinner & Elixirs • Networking • Immersive Experiences • Community.  Hosted at LoDo Studios in Santa Barbara, CA. 

JOURNAL POST WITH PHOTOS
https://www.district216.com/journal/sb-independents-the-therapeutic-power-of-sound-and-psychedelics

ABOUT DISTRICT216
District216 is a members only psychedelic social club based in Santa Barbara, CA for thinkers, creators & trailblazers. Our mission is to cultivate lively communities of psychedelics pioneers that exchange ideas, explore health innovations, author new policies, and grow the ecosystem into a thriving industry. Our longterm vision is to advance the full legalization and normalization of psychedelics use in our daily lives, worldwide.

Become A Member Today: https://www.district216.com/member-application', 'https://www.youtube.com/watch?v=GT7ECDQxPw0', 'https://i.ytimg.com/vi/GT7ECDQxPw0/maxresdefault.jpg', 11, 15, '2024-06-10')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 Clip - "Beyond Soul Loses Part 2" with Debra Meehl', 'Topic: "Healing Trauma: Soul Retrieval, Shamanism & Psychedelics"
Clip: "Beyond Soul Loses Part 2" 

Speaker: Debra Meehl

Date: Wednesday, February 21, 2024

The District216 "Change Your Lens Series" is filmed during evenings at The District House in Santa Barbara, CA. Members and guests comprise the audience. 

Speaker Bio: Debra Meehl

Shamanism is healing practice that accepts and fits within all creeds, faiths, and religions. It has existed across every continent in the world and developed in every culture we know of before the advent of organized religion. The echoes of Shamanism still linger in many modern religious practices today, giving it a unique fluidity and relevance not seen in other spiritual modalities and providing a universal pathway for the integration of Earth consciousness and elemental healing into ANY lifestyle or belief system.

Traumatic events often leave you feeling scarred mentally and emotionally, but there is a more insidious effect on the soul that is often overlooked. The ROOT of lingering trauma, and the secret to healing, is hidden in the spiritual imprints that are left on your soul, and your etheric body. Soul Retrieval transforms the mind and body and heals the soul by erasing these imprints... fundamentally changing the way you encounter spirit and experience the story of your life.


ABOUT DISTRICT216
District216 is a members only psychedelic social club based in Santa Barbara, CA for thinkers, creators & trailblazers. Our mission is to cultivate lively communities of psychedelics pioneers that exchange ideas, explore health innovations, author new policies, and grow the ecosystem into a thriving industry. Our longterm vision is to advance the full legalization and normalization of psychedelics use in our daily lives, worldwide.

Become A Member Today: https://www.district216.com/member-application', 'https://www.youtube.com/watch?v=H7wWKHsTZ6Y', 'https://i.ytimg.com/vi/H7wWKHsTZ6Y/maxresdefault.jpg', 4, 12, '2024-05-18')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 Clip - "Beyond Soul Loses" with Debra Meehl', 'Topic: "Healing Trauma: Soul Retrieval, Shamanism & Psychedelics"
Clip: "Beyond Soul Loses" 

Speaker: Debra Meehl

Date: Wednesday, February 21, 2024

The District216 "Change Your Lens Series" is filmed during evenings at The District House in Santa Barbara, CA. Members and guests comprise the audience. 

Speaker Bio: Debra Meehl

Shamanism is healing practice that accepts and fits within all creeds, faiths, and religions. It has existed across every continent in the world and developed in every culture we know of before the advent of organized religion. The echoes of Shamanism still linger in many modern religious practices today, giving it a unique fluidity and relevance not seen in other spiritual modalities and providing a universal pathway for the integration of Earth consciousness and elemental healing into ANY lifestyle or belief system.

Traumatic events often leave you feeling scarred mentally and emotionally, but there is a more insidious effect on the soul that is often overlooked. The ROOT of lingering trauma, and the secret to healing, is hidden in the spiritual imprints that are left on your soul, and your etheric body. Soul Retrieval transforms the mind and body and heals the soul by erasing these imprints... fundamentally changing the way you encounter spirit and experience the story of your life.


ABOUT DISTRICT216
District216 is a members only psychedelic social club based in Santa Barbara, CA for thinkers, creators & trailblazers. Our mission is to cultivate lively communities of psychedelics pioneers that exchange ideas, explore health innovations, author new policies, and grow the ecosystem into a thriving industry. Our longterm vision is to advance the full legalization and normalization of psychedelics use in our daily lives, worldwide.

Become A Member Today: https://www.district216.com/member-application', 'https://www.youtube.com/watch?v=zOT9xeH_OuQ', 'https://i.ytimg.com/vi/zOT9xeH_OuQ/maxresdefault.jpg', 5, 7, '2024-05-18')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 Clip - "Cave Of Contracts" with Debra Meehl', 'Topic: "Healing Trauma: Soul Retrieval, Shamanism & Psychedelics"
Clip: "Cave Of Contracts" 

Speaker: Debra Meehl

Date: Wednesday, February 21, 2024

The District216 "Change Your Lens Series" is filmed during evenings at The District House in Santa Barbara, CA. Members and guests comprise the audience. 

Speaker Bio: Debra Meehl

Shamanism is healing practice that accepts and fits within all creeds, faiths, and religions. It has existed across every continent in the world and developed in every culture we know of before the advent of organized religion. The echoes of Shamanism still linger in many modern religious practices today, giving it a unique fluidity and relevance not seen in other spiritual modalities and providing a universal pathway for the integration of Earth consciousness and elemental healing into ANY lifestyle or belief system.

Traumatic events often leave you feeling scarred mentally and emotionally, but there is a more insidious effect on the soul that is often overlooked. The ROOT of lingering trauma, and the secret to healing, is hidden in the spiritual imprints that are left on your soul, and your etheric body. Soul Retrieval transforms the mind and body and heals the soul by erasing these imprints... fundamentally changing the way you encounter spirit and experience the story of your life.


ABOUT DISTRICT216
District216 is a members only psychedelic social club based in Santa Barbara, CA for thinkers, creators & trailblazers. Our mission is to cultivate lively communities of psychedelics pioneers that exchange ideas, explore health innovations, author new policies, and grow the ecosystem into a thriving industry. Our longterm vision is to advance the full legalization and normalization of psychedelics use in our daily lives, worldwide.

Become A Member Today: https://www.district216.com/member-application', 'https://www.youtube.com/watch?v=Ku3k16-comQ', 'https://i.ytimg.com/vi/Ku3k16-comQ/maxresdefault.jpg', 3, 6, '2024-05-18')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 Clip - "TBD Clip 1" with Debra Meehl', 'Topic: "Healing Trauma: Soul Retrieval, Shamanism & Psychedelics"
Clip: "TBD Clip 1"

Speaker: Debra Meehl

Date: Wednesday, February 21, 2024

The District216 "Change Your Lens Series" is filmed during evenings at The District House in Santa Barbara, CA. Members and guests comprise the audience. 

Speaker Bio: Debra Meehl

Shamanism is healing practice that accepts and fits within all creeds, faiths, and religions. It has existed across every continent in the world and developed in every culture we know of before the advent of organized religion. The echoes of Shamanism still linger in many modern religious practices today, giving it a unique fluidity and relevance not seen in other spiritual modalities and providing a universal pathway for the integration of Earth consciousness and elemental healing into ANY lifestyle or belief system.

Traumatic events often leave you feeling scarred mentally and emotionally, but there is a more insidious effect on the soul that is often overlooked. The ROOT of lingering trauma, and the secret to healing, is hidden in the spiritual imprints that are left on your soul, and your etheric body. Soul Retrieval transforms the mind and body and heals the soul by erasing these imprints... fundamentally changing the way you encounter spirit and experience the story of your life.


ABOUT DISTRICT216
District216 is a members only psychedelic social club based in Santa Barbara, CA for thinkers, creators & trailblazers. Our mission is to cultivate lively communities of psychedelics pioneers that exchange ideas, explore health innovations, author new policies, and grow the ecosystem into a thriving industry. Our longterm vision is to advance the full legalization and normalization of psychedelics use in our daily lives, worldwide.

Become A Member Today: https://www.district216.com/member-application', 'https://www.youtube.com/watch?v=eGlrQBYT0vE', 'https://i.ytimg.com/vi/eGlrQBYT0vE/maxresdefault.jpg', 5, 12, '2024-05-18')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 Clip - "TBD Clip 2" with Debra Meehl', 'Topic: "Healing Trauma: Soul Retrieval, Shamanism & Psychedelics"
Clip: "TBD Clip 2" 

Speaker: Debra Meehl

Date: Wednesday, February 21, 2024

The District216 "Change Your Lens Series" is filmed during evenings at The District House in Santa Barbara, CA. Members and guests comprise the audience. 

Speaker Bio: Debra Meehl

Shamanism is healing practice that accepts and fits within all creeds, faiths, and religions. It has existed across every continent in the world and developed in every culture we know of before the advent of organized religion. The echoes of Shamanism still linger in many modern religious practices today, giving it a unique fluidity and relevance not seen in other spiritual modalities and providing a universal pathway for the integration of Earth consciousness and elemental healing into ANY lifestyle or belief system.

Traumatic events often leave you feeling scarred mentally and emotionally, but there is a more insidious effect on the soul that is often overlooked. The ROOT of lingering trauma, and the secret to healing, is hidden in the spiritual imprints that are left on your soul, and your etheric body. Soul Retrieval transforms the mind and body and heals the soul by erasing these imprints... fundamentally changing the way you encounter spirit and experience the story of your life.


ABOUT DISTRICT216
District216 is a members only psychedelic social club based in Santa Barbara, CA for thinkers, creators & trailblazers. Our mission is to cultivate lively communities of psychedelics pioneers that exchange ideas, explore health innovations, author new policies, and grow the ecosystem into a thriving industry. Our longterm vision is to advance the full legalization and normalization of psychedelics use in our daily lives, worldwide.

Become A Member Today: https://www.district216.com/member-application', 'https://www.youtube.com/watch?v=cxvpZoHiagc', 'https://i.ytimg.com/vi/cxvpZoHiagc/maxresdefault.jpg', 5, 15, '2024-05-18')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 Clip - "Cave Of The Deep Self" with Debra Meehl', 'Topic: "Healing Trauma: Soul Retrieval, Shamanism & Psychedelics"
Clip: "Cave Of The Deep Self" 

Speaker: Debra Meehl

Date: Wednesday, February 21, 2024

The District216 "Change Your Lens Series" is filmed during evenings at The District House in Santa Barbara, CA. Members and guests comprise the audience. 

Speaker Bio: Debra Meehl

Shamanism is healing practice that accepts and fits within all creeds, faiths, and religions. It has existed across every continent in the world and developed in every culture we know of before the advent of organized religion. The echoes of Shamanism still linger in many modern religious practices today, giving it a unique fluidity and relevance not seen in other spiritual modalities and providing a universal pathway for the integration of Earth consciousness and elemental healing into ANY lifestyle or belief system.

Traumatic events often leave you feeling scarred mentally and emotionally, but there is a more insidious effect on the soul that is often overlooked. The ROOT of lingering trauma, and the secret to healing, is hidden in the spiritual imprints that are left on your soul, and your etheric body. Soul Retrieval transforms the mind and body and heals the soul by erasing these imprints... fundamentally changing the way you encounter spirit and experience the story of your life.


ABOUT DISTRICT216
District216 is a members only psychedelic social club based in Santa Barbara, CA for thinkers, creators & trailblazers. Our mission is to cultivate lively communities of psychedelics pioneers that exchange ideas, explore health innovations, author new policies, and grow the ecosystem into a thriving industry. Our longterm vision is to advance the full legalization and normalization of psychedelics use in our daily lives, worldwide.

Become A Member Today: https://www.district216.com/member-application', 'https://www.youtube.com/watch?v=9UyfKXYx1AU', 'https://i.ytimg.com/vi/9UyfKXYx1AU/maxresdefault.jpg', 5, 10, '2024-05-18')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 Clip - "Soul Retrieval" with Debra Meehl', 'Topic: "Healing Trauma: Soul Retrieval, Shamanism & Psychedelics"
Clip: "Soul Retrieval" 

Speaker: Debra Meehl

Date: Wednesday, February 21, 2024

The District216 "Change Your Lens Series" is filmed during evenings at The District House in Santa Barbara, CA. Members and guests comprise the audience. 

Speaker Bio: Debra Meehl

Shamanism is healing practice that accepts and fits within all creeds, faiths, and religions. It has existed across every continent in the world and developed in every culture we know of before the advent of organized religion. The echoes of Shamanism still linger in many modern religious practices today, giving it a unique fluidity and relevance not seen in other spiritual modalities and providing a universal pathway for the integration of Earth consciousness and elemental healing into ANY lifestyle or belief system.

Traumatic events often leave you feeling scarred mentally and emotionally, but there is a more insidious effect on the soul that is often overlooked. The ROOT of lingering trauma, and the secret to healing, is hidden in the spiritual imprints that are left on your soul, and your etheric body. Soul Retrieval transforms the mind and body and heals the soul by erasing these imprints... fundamentally changing the way you encounter spirit and experience the story of your life.


ABOUT DISTRICT216
District216 is a members only psychedelic social club based in Santa Barbara, CA for thinkers, creators & trailblazers. Our mission is to cultivate lively communities of psychedelics pioneers that exchange ideas, explore health innovations, author new policies, and grow the ecosystem into a thriving industry. Our longterm vision is to advance the full legalization and normalization of psychedelics use in our daily lives, worldwide.

Become A Member Today: https://www.district216.com/member-application', 'https://www.youtube.com/watch?v=7ZMWqCWcn_U', 'https://i.ytimg.com/vi/7ZMWqCWcn_U/maxresdefault.jpg', 5, 11, '2024-05-18')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('Third Wave, Lucid Therapeutics & District216 present - "Applied Practice in Psychedelics"', 'Third Wave(@TheThirdWave ), Lucid Therapeutics (@thelucidlife ) & District216 (@district216official ) present...

Topic: "Applied Practice in Psychedelics: Mental Health and Performance"

Speakers: Dr. Remi Drozd, CEO at Lucid Therapeutics, Dr. Kathy Gruver, an award-winning author & speaker, Facilitated by Paul F. Austin founder of Third Wave

Date: Sunday, April 28, 2024

The District216 "Change Your Lens Series" is filmed during evenings at The District House in Santa Barbara, CA. Members and guests comprise the audience. 

Speaker Bios: 

Dr. Remi Drozd (Lucid Therapeutics) - Dr. Remi Drozd, a board-certified physician with a decade and a half of practice dedicated to enhancing patient health, has witnessed the transformative potential of psychedelics firsthand. Trained as a Ketamine practitioner, he has explored the therapeutic benefits of these substances within clinical contexts. Dissatisfied with the conventional symptom-focused approach of western medicine during his tenure in hospital settings, Dr. Drozd advocates for a holistic method centered on understanding each patient''s unique circumstances. He contends that addressing the root causes of illness and tailoring treatments accordingly is the most effective and sustainable path to wellness. Through ongoing research, he posits that psychedelic therapies offer a vital component in achieving restored well-being for many individuals.
https://thelucid.life/

Dr. Kathy Gruver (Author & Speaker) - Dr. Kathy Gruver is an award-winning author, professional speaker, hypnotherapist, and ACC certified coach with over 30 years of experience in mind/body medicine and human behavior. Kathy does a lot of work with Internal Family Systems and assists individuals with prep and integration with psychedelic experiences. With a West Coast mentality and an East Coast delivery her humorous, down to earth, and engaging style has captivated hundreds of audiences on four continents, three cruise ships and a handful of islands. I', 'https://www.youtube.com/watch?v=ItEaZLd6FCw', 'https://i.ytimg.com/vi/ItEaZLd6FCw/maxresdefault.jpg', 96, 169, '2024-05-12')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('Third Wave + Lucid + District216 - "Applied Practice in Psychedelics: Mental Health and Performance"', '@TheThirdWave  @thelucidlife  @district216official presents 
"Applied Practice in Psychedelics: Mental Health and Performance"

Sunday, April 28, 2024
LoDo Studios, Santa Barbara, CA

Speakers: 
Dr. Remi Drozd, CEO at Lucid Therapeutics
Dr. Kathy Gruver, an award-winning author & speaker
Facilitated by Paul F. Austin founder of Third Wave

Invited is anyone who has a personal or professional interest in how psychedelics can be intentionally utilized to accelerate the healing and transformational process. If you''re a therapist, doctor, coach, facilitator, guide, or simply a curious individual who wants to work with these potent medicines, this event is for you.

Become a Member Today:
https://www.district216.com/membership-plans', 'https://www.youtube.com/watch?v=Fl4sd2EANL0', 'https://i.ytimg.com/vi/Fl4sd2EANL0/maxresdefault.jpg', 9, 17, '2024-04-29')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('🔮✨ Throwback to our electrifying “Sex & Psychedelics” Marquee Event! 💫 🌀', '🔮✨ Throwback to our electrifying “Sex & Psychedelics” Marquee Event! Dive back into the riveting discussion with moderator Kat Walsh (@lifewithkatwalsh ) and panelist Steph Karzon (@steph__k ) as they unravel the fascinating intersection of hormones, women’s health, and psychedelics. 💫 Don’t miss out on this mind-expanding conversation that pushes boundaries and sparks new perspectives!

Full discussion panel available for members in our online platform. #Hormones #SexAndPsychedelics #MindBodyConnection 🌈🌀', 'https://www.youtube.com/watch?v=lgMV2_EJ1pY', 'https://i.ytimg.com/vi/lgMV2_EJ1pY/maxresdefault.jpg', 1, 43, '2024-04-07')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 - Jacob''s Intro "Veterans, PTSD & Psychedelics" Marquee Event', 'District216 Marquee Event: "Veterans PTSD & Psychedelics 

District216 founder and Chief Dreamer Jacob Tell shares the WHY behind this Veterans & First Responder driven event.

Date: Saturday, January 20, 2024

Marquee Events feature Psychedelics Panel • Comedy • Live Music • Food & Drink • Networking • Interactive Demos • Community.  Hosted at LoDo Studios in Santa Barbara, CA. 

JOURNAL POST WITH PHOTOS
https://www.district216.com/journal/marquee-event-recap-veterans-ptsd-psychedelics-share-vulnerable-stories

ABOUT DISTRICT216
District216 is a members only psychedelic social club based in Santa Barbara, CA for thinkers, creators & trailblazers. Our mission is to cultivate lively communities of psychedelics pioneers that exchange ideas, explore health innovations, author new policies, and grow the ecosystem into a thriving industry. Our longterm vision is to advance the full legalization and normalization of psychedelics use in our daily lives, worldwide.

Become A Member Today: https://www.district216.com/member-application', 'https://www.youtube.com/watch?v=kZ_ssSIdA1s', 'https://i.ytimg.com/vi/kZ_ssSIdA1s/maxresdefault.jpg', 8, 16, '2024-02-28')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 - Fireside Chat "Veterans, PTSD & Psychedelics" Marquee Event', 'District216 Marquee Event: "Veterans PTSD & Psychedelics 

FIRESIDE CHAT SPEAKERS: Susannah Rose Stokes (House of Embodied Metamorphosis), and Michael "Punky" Higgs (The Honor Foundation)

Date: Saturday, January 20, 2024

Marquee Events feature Psychedelics Panel • Comedy • Live Music • Food & Drink • Networking • Interactive Demos • Community.  Hosted at LoDo Studios in Santa Barbara, CA. 

JOURNAL POST WITH PHOTOS
https://www.district216.com/journal/marquee-event-recap-veterans-ptsd-psychedelics-share-vulnerable-stories

ABOUT DISTRICT216
District216 is a members only psychedelic social club based in Santa Barbara, CA for thinkers, creators & trailblazers. Our mission is to cultivate lively communities of psychedelics pioneers that exchange ideas, explore health innovations, author new policies, and grow the ecosystem into a thriving industry. Our longterm vision is to advance the full legalization and normalization of psychedelics use in our daily lives, worldwide.

Become A Member Today: https://www.district216.com/member-application', 'https://www.youtube.com/watch?v=fIwx4hJLQVg', 'https://i.ytimg.com/vi/fIwx4hJLQVg/maxresdefault.jpg', 20, 48, '2024-02-28')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 "Veterans, PTSD & Psychedelics" Marquee Event Recap (01/20/2024)', 'District216 Marquee Event: "Veterans, PTSD & Psychedelics"

Date: Saturday, January 20, 2024

Marquee Events feature Psychedelics Fireside Chat • Discussion Panel • Live Music • Dinner & Elixirs • Networking • Immersive Experiences • Community.  Hosted at LoDo Studios in Santa Barbara, CA. 

FIRESIDE CHAT SPEAKERS: 
Susannah Rose Stokes (House of Embodied Metamorphosis), and Michael "Punky" Higgs (The Honor Foundation)

DISCUSSION PANEL: 
Diego Ugalde (The Trident Approach), Chad McLean (Mental Joe Apparel), Martin Polanco (The Mission Within), Terry Blevins (Law Enforcement Action Partnership), and moderator Kat Walsh (Trip on This Podcast)

JOURNAL POST WITH PHOTOS:
https://www.district216.com/journal/veterans-ptsd-amp-psyechedelics-marquee-event

Santa Barbara Independent Article: https://www.independent.com/2024/01/25/veterans-ptsd-and-psychedelics-cross-paths-at-santa-barbaras-psychedelic-social-club/

ABOUT DISTRICT216
District216 is a membership driven psychedelic social club based in Santa Barbara, CA for thinkers, creators & trailblazers. Centered around community, healing, learning, and consciousness expansion through art, music, cannabis, and psychedelics. Our mission is to cultivate lively communities of psychedelics pioneers that exchange ideas, explore health innovations, author new policies, and grow the ecosystem into a mindful industry. Our long term vision is to advance the full legalization and normalization of healthy psychedelics use in our daily lives, worldwide.

Become A Member Today: https://app.district216.com', 'https://www.youtube.com/watch?v=N3EtN-xLHwY', 'https://i.ytimg.com/vi/N3EtN-xLHwY/maxresdefault.jpg', 2, 78, '2024-02-21')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('PTSD Veteran Success Story with Psychedelics (feat. Chad McLean)', 'Chad McLean from https://MentalJoe.com speaks about success stories of Veterans with PTSD using Psychedelics.

District216 "Veterans, PTSD & Psychedelics" Marquee Event 
January 20, 2024
LoDo Studios, Santa Barbara, CA

Become A Member of District216 -', 'https://www.youtube.com/watch?v=D5MGPYU3-As', 'https://i.ytimg.com/vi/D5MGPYU3-As/maxresdefault.jpg', 1, 20, '2024-02-13')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 - "The Musical Dimensions of Psychedelic Psychotherapy" with Mark Shortt & Matt Baldwin', 'Topic: "The Musical Dimensions of Psychedelic Psychotherapy"

Speaker: Mark Shortt ND & Matt Baldwin LMFT

Date: Wednesday, December 6, 2023

The District216 "Change Your Lens Series" is filmed during evenings at The District House in Santa Barbara, CA. Members and guests comprise the audience. 

Speaker Bio: Mark Shortt ND & Matt Baldwin LMFT

Matt Baldwin LMFT and Dr Mark Shortt are musicians and the creators of Music Centered Psychedelic Integration. They are both graduates of The Center For Psychedelic Therapies & Research certificate program at CIIS and together they run Ketamine Providers Network, a full service ketamine clinic based in South Pasadena.



ABOUT DISTRICT216
District216 is a members only psychedelic social club based in Santa Barbara, CA for thinkers, creators & trailblazers. Our mission is to cultivate lively communities of psychedelics pioneers that exchange ideas, explore health innovations, author new policies, and grow the ecosystem into a thriving industry. Our longterm vision is to advance the full legalization and normalization of psychedelics use in our daily lives, worldwide.

Become A Member Today: https://www.district216.com/member-application


00:00 Welcome to The District House
01:07 Mark & Matt Interview
52:24 "Using Music to Support Psychedelic Experiences" Presentation
1:35:30 Audience Q&A', 'https://www.youtube.com/watch?v=ufApywOG7VU', 'https://i.ytimg.com/vi/ufApywOG7VU/maxresdefault.jpg', 124, 429, '2023-12-18')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 Promo Video (July 2023)', 'District216 is a Membership Driven Psychedelic Social Club for Thinkers, Creators & Trailblazers. Centered around community, healing, and consciousness expansion through art, music, cannabis, and psychedelics.

Enjoy an overview of our Marquee Events as well as evenings at The District House.

ABOUT DISTRICT216
District216 is a membership driven psychedelic social club based in Santa Barbara, CA for thinkers, creators & trailblazers. Our mission is to cultivate lively communities of psychedelics pioneers that exchange ideas, explore health innovations, author new policies, and grow the ecosystem into a thriving industry. Our longterm vision is to advance the full legalization and normalization of healthy psychedelics use in our daily lives, worldwide.

Become A Member Today: https://app.district216.com', 'https://www.youtube.com/watch?v=6Th-qQpJWOQ', 'https://i.ytimg.com/vi/6Th-qQpJWOQ/hqdefault.jpg', 2, 224, '2023-12-04')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 Interview with Jacob Tell by Joe Parker of Support Santa Barbara Biz', 'Special thanks to Joe Parker of "Support Santa Barbara Biz" for taking the time to interview Jacob Tell, the District216 Chief Dreamer.

What is District216? What is it all about? What should I expect when attending an evening at The District House vs a Marquee Event? What is the psychedelic landscape all about? Learn about us here!', 'https://www.youtube.com/watch?v=B51obcX9RjY', 'https://i.ytimg.com/vi/B51obcX9RjY/maxresdefault.jpg', 12, 242, '2023-11-06')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 "Sex & Psychedelics" Marquee Event Recap (Short)', 'District216 "Sex & Psychedelics" Marquee Event
LoDo Studios, Santa Barbara, CA 
Saturday, September 23, 2023

This is an event recap video of our 4th Marquee Event since launching January 2023.

Become A Member Today: https://www.district216.com/membership-plans', 'https://www.youtube.com/watch?v=DsJqVAGX9tM', 'https://i.ytimg.com/vi/DsJqVAGX9tM/maxresdefault.jpg', 1, 31, '2023-10-12')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 "Sex & Psychedelics" Marquee Event Recap (Long)', 'District216 "Sex & Psychedelics" Marquee Event
LoDo Studios, Santa Barbara, CA 
Saturday, September 23, 2023

This is an event recap video of our 4th Marquee Event since launching January 2023.

Become A Member Today: https://www.district216.com/membership-plans', 'https://www.youtube.com/watch?v=IJboepKrLYI', 'https://i.ytimg.com/vi/IJboepKrLYI/hqdefault.jpg', 2, 43, '2023-10-09')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 "Testimonials Promo" (August 2023)', 'Hear what District216 members and guests have to say about our Marquee Events and evenings at The District House.

ABOUT DISTRICT216
District216 is a members only psychedelic social club based in Santa Barbara, CA for thinkers, creators & trailblazers. Our mission is to cultivate lively communities of psychedelics pioneers that exchange ideas, explore health innovations, author new policies, and grow the ecosystem into a thriving industry. Our longterm vision is to advance the full legalization and normalization of psychedelics use in our daily lives, worldwide.

Become A Member Today: https://www.district216.com/membership-plans', 'https://www.youtube.com/watch?v=9yUw59g8hD8', 'https://i.ytimg.com/vi/9yUw59g8hD8/maxresdefault.jpg', 3, 201, '2023-08-29')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 - "Are We Living in A Simulation" The District House Promo', 'A promotional video for District216 evenings at The District House where we interview a myriad of people who are asked the same Change Your Lens Series questions. So... are we living in a simulation? 

ABOUT DISTRICT216
District216 is a members only psychedelic social club based in Santa Barbara, CA for thinkers, creators & trailblazers. Our mission is to cultivate lively communities of psychedelics pioneers that exchange ideas, explore health innovations, author new policies, and grow the ecosystem into a thriving industry. Our longterm vision is to advance the full legalization and normalization of psychedelics use in our daily lives, worldwide.

Become A Member Today: https://www.district216.com/membership-plans', 'https://www.youtube.com/watch?v=NeWYgvP2ciw', 'https://i.ytimg.com/vi/NeWYgvP2ciw/maxresdefault.jpg', 1, 23, '2023-08-25')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 - "Ketamine Therapy 101: Who it''s for, How it helps, What to expect" with Dr. Remi Drozd', 'Topic: "KETAMINE 101: WHO IT''S FOR, HOW IT HELPS & WHAT TO EXPECT (Hint: It will change your life)"

Speaker: Dr. Remi Drozd, DO FAWM of Santa Barbara Ketamine Therapy

Date: Saturday, May 14, 2022

The District216 "Change Your Lens Series" is filmed during evenings at The District House in Santa Barbara, CA. Members and guests comprise the audience. 

RUN OF SHOW
1. Intro by Jacob Tell, District216
2. Dr. Remi Drozd, Ketamine 101
3. Kerri Zupp, Ketamine Testimonial
4. Audience Q&A

WHO IS IT FOR
• Everyone ready to deepen their awakening

WHAT TO EXPECT
• An overview of the current approaches medical professional use to treat mental health
• Discussion of shortcomings of the existing model
• Information about the possibility of an alternative approach to mental health - an active coping mechanism facilitated by psychedelics

HOW IT HELPS
Psychotherapy and medication alone are not enough to make the changes many people need to improve their lives. Ketamine has been proven to provide dramatic improvements to your health by disrupting the narrative of harmful thinking and negativity. The treatment could be right for you…

• If you’re feeling stuck, but know you’re capable of much more happiness in your life;
• If you’re feeling depressed, and want the weight lifted finally;
• If you’re can’t move forward in your life because of things you’re holding onto from the past;
• If you’re feeling anxious and want more peace of mind;

Coupled with intensional integration this agent could help us realize that the only path to lasting healing available to us is the awakening of our true nature. (Something daily medications can not do)

SPEAKER BIOGRAPHY
Dr. Drozd is the founder of Santa Barbara Ketamine Therapy. He is a board-certified emergency medicine physician with 15 years of experience and is a fellow of wilderness medicine. He has used ketamine to treat patients in a variety of clinical settings since 2011 and has an unblemished safety record.

He has observed the benefi', 'https://www.youtube.com/watch?v=qRPKCAeuJ4s', 'https://i.ytimg.com/vi/qRPKCAeuJ4s/maxresdefault.jpg', 65, 114, '2023-08-17')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 Promo Video (July 2023)', 'District216 is a Members Only Psychedelic Social Club for Thinkers, Creators & Trailblazers. A Community where Education meets Entertainment in Art, Music, Cannabis & Psychedelics. 

Enjoy an overview of our Marquee Events as well as evenings at The District House.

ABOUT DISTRICT216
District216 is a members only psychedelic social club based in Santa Barbara, CA for thinkers, creators & trailblazers. Our mission is to cultivate lively communities of psychedelics pioneers that exchange ideas, explore health innovations, author new policies, and grow the ecosystem into a thriving industry. Our longterm vision is to advance the full legalization and normalization of psychedelics use in our daily lives, worldwide.

Become A Member Today: https://www.district216.com/membership-plans', 'https://www.youtube.com/watch?v=vlDY7Pnq-YQ', 'https://i.ytimg.com/vi/vlDY7Pnq-YQ/maxresdefault.jpg', 2, 194, '2023-07-29')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 - "Taking Back My Mind: Out of Depression w/ Psilocybin Mushrooms" with Gerardo Urias', 'Topic: "Taking Back My Mind: Gerardo''s journey out of depression with psilocybin mushrooms"

Speaker: Gerardo Urias, Personal & Spiritual Development Coach, Author, Public Speaker

Date: Wednesday, May 31, 2023

The District216 "Change Your Lens Series" is filmed during evenings at The District House in Santa Barbara, CA. Members and guests comprise the audience. 

Speaker Bio: Gerardo Urias is an author, breath-work facilitator, psychedelic therapy facilitator, public speaker, and an avid lifelong traveler and adventurer, spending most of his adult life since he turned 19 in places like Europe, southeast Asia, Mexico, Central America, Cuba, and Colombia. Gerardo''s recently published book, Taking Back My Mind: My Journey Out of Depression with Psilocybin Mushrooms, details his miraculous healing from severe depression with psychedelics, breath-work, cold exposure, yoga, meditation, time in nature, accessing "flow state," travel, and philosophy. In what had become an extremely debilitating downward spiral of depression after divorce, his dad''s death, and major health issues, Gerardo was jolted out of this trajectory during a psilocybin infused beach walk with his brother on December 22, 2017. Ever since that day 5 years ago, Gerardo has devoted his life to helping others overcome the challenges that once almost killed him. Gerardo now works to raise awareness for "alternative" medicines" (the O.G. medicines) and therapies for overall health through writing books, filming documentaries, recording podcasts, and holding workshops, classes, and retreats. Gerardo''s current projects include a documentary about his lifelong journey with plant medicine, a second book which starts off where Taking Back My Mind leaves off, including his recent 5MeO-DMT journey in Mexico, and continuing to build his "Ascension Workshops & Retreats" in California and Mexico. Learn more about Gerardo''s projects on his website: https://takingbackmymind.com/

About District216:
District216 is ', 'https://www.youtube.com/watch?v=B5A5jkpk8Y8', 'https://i.ytimg.com/vi/B5A5jkpk8Y8/maxresdefault.jpg', 70, 147, '2023-07-18')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 "The District House Music" with Me.Kai', 'District216 "The District House Music" with Me.Kai

Date: Wednesday, March 25, 2023

ABOUT THE ARTIST
Me.Kai is a soulful vocal singer/songwriter and guitarist. Me.Kai''s genre-blending style encapsulates love for indie soul, heavy bass, and electro-pop.

Instagram: @me.kai.music
Tiktok: me.kai.sings 
Facebook: Me.Kai Music 
Website: http://Mekaimusic.com

ABOUT DISTRICT216:
District216 is a members only psychedelic social club based in Santa Barbara, CA for thinkers, creators & trailblazers. Our mission is to cultivate lively communities of psychedelics pioneers that exchange ideas, explore health innovations, author new policies, and grow the ecosystem into a thriving industry. Our longterm vision is to advance the full legalization and normalization of psychedelics use in our daily lives, worldwide.

Become A Member Today: https://www.district216.com/member-application', 'https://www.youtube.com/watch?v=8T2SkWbQYo0', 'https://i.ytimg.com/vi/8T2SkWbQYo0/maxresdefault.jpg', 54, 65, '2023-04-01')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 "Launch Party" Marquee Event Promo (Jan 28, 2023)', 'Enjoy some footage from our Marquee Event launch party on January 28, 2023 here at LoDo Studios in Santa Barbara.

ABOUT DISTRICT216
District216 is a members only psychedelic social club based in Santa Barbara, CA for thinkers, creators & trailblazers. Our mission is to cultivate lively communities of psychedelics pioneers that exchange ideas, explore health innovations, author new policies, and grow the ecosystem into a thriving industry. Our longterm vision is to advance the full legalization and normalization of psychedelics use in our daily lives, worldwide.

Become A Member Today: https://www.district216.com/membership-plans', 'https://www.youtube.com/watch?v=4_ITYZ87I7I', 'https://i.ytimg.com/vi/4_ITYZ87I7I/maxresdefault.jpg', 1, 344, '2023-03-02')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 Launch Party - Psychedelic Recap (by Kerri Zupp)', 'District216 Launch Event January 28, 2023 at LoDo Studios (http://lodostudios.com) in Santa Barbara, CA.

A special thank you to everyone who helped make District216’s Launch Party a huge success! And a double thank you to everyone in attendance who took a chance to try something new and unknown. Here''s to the next Marquee Event.

BECOME A MEMBER TODAY AT HTTP://DISTRICT216.COM

Video concept, filming and editing by Kerri Zupp.

THANK YOU TO OUR PARTNERS

Stand by Comedy by Noah Copfer
Keynote by Ashley Walsh & Sonny Mattek of Inner State
Live Music by Jackson Gilles
Food & Libations by Culinary Confidential 
Art Installations by BrettSkoonz
Lighting & Projections by The Environment Makers
Projection Art by UDOTAI
Virtual Reality by Inner State 
Stress Management Chairs by Shiftwave
Mushrooms by MK
Cannabis by Grassfed
Mushrooms by Neau Tropics

SPECIAL THANKS TO

Kerri Zupp • David Harvey • Mike Wald • EmmaClaire Brock • Olivia Gutkin • Christian Gray • Kyle Daley • Ben Tauber • Jodi Green • Sean Yoder • Nicole Wald • BrettSkoonz • Matthew McAvene • Oniracom • LoDo Studios • Vesper Post • Comfort Food • Danny Welch Video • Stephen Lewis Photography', 'https://www.youtube.com/watch?v=oEG-VYEHkeY', 'https://i.ytimg.com/vi/oEG-VYEHkeY/maxresdefault.jpg', 2, 109, '2023-02-01')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216: Members & Founders Promo', 'Promo to become a member & founder.

ABOUT DISTRICT216
District216 is a members only psychedelic social club based in Santa Barbara, CA for thinkers, creators & trailblazers. Our mission is to cultivate lively communities of psychedelics pioneers that exchange ideas, explore health innovations, author new policies, and grow the ecosystem into a thriving industry. Our longterm vision is to advance the full legalization and normalization of psychedelics use in our daily lives, worldwide.

Become A Member Today: https://www.district216.com/membership-plans', 'https://www.youtube.com/watch?v=U-oHfAshMrE', 'https://i.ytimg.com/vi/U-oHfAshMrE/maxresdefault.jpg', 1, 69, '2022-10-17')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 - D216 Intro Vision with Jacob Tell + "Ketamine Therapy 101" with Dr. Remi Drozd', 'Topic: "KETAMINE 101: WHO IT''S FOR, HOW IT HELPS & WHAT TO EXPECT (Hint: It will change your life)"

Speaker: Dr. Remi Drozd, DO FAWM of Santa Barbara Ketamine Therapy

Date: Saturday, May 14, 2022

The Distirct216 "Change Your Lens Series" is filmed during evenings at The District House in Santa Barbara, CA. Members and guests comprise the audience. 

RUN OF SHOW
1. Jacob Tell, District216
2. Dr. Remi Drozd, Ketamine 101
3. Kerri Zupp, Ketamine Testimonial
4. Audience Q&A

WHO IS IT FOR
• Everyone ready to deepen their awakening

WHAT TO EXPECT
• An overview of the current approaches medical professional use to treat mental health
• Discussion of shortcomings of the existing model
• Information about the possibility of an alternative approach to mental health - an active coping mechanism facilitated by psychedelics

HOW IT HELPS
Psychotherapy and medication alone are not enough to make the changes many people need to improve their lives. Ketamine has been proven to provide dramatic improvements to your health by disrupting the narrative of harmful thinking and negativity. The treatment could be right for you…

• If you’re feeling stuck, but know you’re capable of much more happiness in your life;
• If you’re feeling depressed, and want the weight lifted finally;
• If you’re can’t move forward in your life because of things you’re holding onto from the past;
• If you’re feeling anxious and want more peace of mind;

Coupled with intensional integration this agent could help us realize that the only path to lasting healing available to us is the awakening of our true nature. (Something daily medications can not do)

SPEAKER BIOGRAPHY
Dr. Drozd is the founder of Santa Barbara Ketamine Therapy. He is a board-certified emergency medicine physician with 15 years of experience and is a fellow of wilderness medicine. He has used ketamine to treat patients in a variety of clinical settings since 2011 and has an unblemished safety record.

He has observed the benefits of psy', 'https://www.youtube.com/watch?v=NlTpzrhKrU0', 'https://i.ytimg.com/vi/NlTpzrhKrU0/maxresdefault.jpg', 70, 253, '2022-07-11')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 explained by Jacob Tell on "The Customer Experience Advantage Podcast" with David Avrin', 'District216 Founder Jacob Tell explains what this social club is all about, and why it is here to make a difference in our evolving world.  Thank you to David Avrin for featuring Jacob Tell on his "The Customer Experience Advantage Podcast."

Watch the full episode here: https://www.youtube.com/watch?v=5bfJypCNVJQ

ABOUT DISTRICT216
District216 is a members only psychedelic social club based in Santa Barbara, CA for thinkers, creators & trailblazers. Our mission is to cultivate lively communities of psychedelics pioneers that exchange ideas, explore health innovations, author new policies, and grow the ecosystem into a thriving industry. Our longterm vision is to advance the full legalization and normalization of psychedelics use in our daily lives, worldwide.

Become A Member Today: https://www.district216.com/membership-plans', 'https://www.youtube.com/watch?v=5t_eVFzCd4g', 'https://i.ytimg.com/vi/5t_eVFzCd4g/maxresdefault.jpg', 4, 85, '2022-07-07')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 - "KETAMINE 101: My Ketamine Experience" with Kerri Zupp', 'Kerri Zupp recounts her personal experience with Ketamine therapy sessions administered by Dr. Remi Drozd. 

Excerpt from Full Talk: https://www.youtube.com/watch?v=NlTpzrhKrU0

-------------
May 14, 2022

KETAMINE 101: WHO IT''S FOR, HOW IT HELPS & WHAT TO EXPECT
(Hint: It will change your life)

Featuring Dr. Remi Drozd DO FAWM of Santa Barbara Ketamine Therapy
+ Audience Q&A!

WHO IS IT FOR
• Everyone ready to deepen their awakening

WHAT TO EXPECT
• An overview of the current approaches medical professional use to treat mental health
• Discussion of shortcomings of the existing model
• Information about the possibility of an alternative approach to mental health - an active coping mechanism facilitated by psychedelics

HOW IT HELPS
Psychotherapy and medication alone are not enough to make the changes many people need to improve their lives. Ketamine has been proven to provide dramatic improvements to your health by disrupting the narrative of harmful thinking and negativity. The treatment could be right for you…

• If you’re feeling stuck, but know you’re capable of much more happiness in your life;
• If you’re feeling depressed, and want the weight lifted finally;
• If you’re can’t move forward in your life because of things you’re holding onto from the past;
• If you’re feeling anxious and want more peace of mind;

Coupled with intensional integration this agent could help us realize that the only path to lasting healing available to us is the awakening of our true nature. (Something daily medications can not do)', 'https://www.youtube.com/watch?v=Mr3sH_ZFqCo', 'https://i.ytimg.com/vi/Mr3sH_ZFqCo/maxresdefault.jpg', 8, 86, '2022-06-13')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;

INSERT INTO public.videos (title, description, video_url, thumbnail_url, duration_minutes, views, event_date)
VALUES ('District216 "KETAMINE 101" - "Change Your Lens Series" Promo', 'District216''s inaugural event took place Saturday, May 14th at LoDo Studios. The event featured Dr. Remi Drozd of Santa Barbara Ketamine Therapy with a presentation, audience Q&A, live music, raffle, and gathering as a community. The event also provided information to guests on how to become an early member and gain access to future music, art, and cannabis events (including a collaborative live music event in June). Want to learn more and gain access to exclusive upcoming events? Sign up at: http://eepurl.com/h1uQbj

ABOUT DISTRICT216
District216 is a members only psychedelic social club based in Santa Barbara, CA for thinkers, creators & trailblazers. Our mission is to cultivate lively communities of psychedelics pioneers that exchange ideas, explore health innovations, author new policies, and grow the ecosystem into a thriving industry. Our longterm vision is to advance the full legalization and normalization of psychedelics use in our daily lives, worldwide.

Become A Member Today: https://www.district216.com/membership-plans', 'https://www.youtube.com/watch?v=NSk5aolXlyk', 'https://i.ytimg.com/vi/NSk5aolXlyk/maxresdefault.jpg', 1, 44, '2022-05-26')
ON CONFLICT (video_url) DO UPDATE SET
  title = EXCLUDED.title,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_minutes = EXCLUDED.duration_minutes,
  views = EXCLUDED.views;