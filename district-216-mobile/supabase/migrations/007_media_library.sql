-- Populate media library with all District216 images from website and assets
-- Organized by category: logo, event, marketing, general, article

-- ═══════════════════════════════════════════════════════════════
-- LOGOS & BRANDING
-- ═══════════════════════════════════════════════════════════════

INSERT INTO media_files (title, description, file_url, file_type, category, tags) VALUES
(
  'D216 Logo - White on Black',
  'Primary District216 logo with D/2/1/6 grid pattern on black background',
  'https://images.squarespace-cdn.com/content/v1/6358d6a59bf5dc61aed102fb/232c04fb-9a54-4ed5-9d39-afa5f23b78e7/1358392_LogoForDistrict216_White_112222.png?format=1500w',
  'image', 'logo', '["logo", "branding", "primary", "white"]'
),
(
  'D216 Logo - White (Alt)',
  'District216 logo white variant used on about/manifesto pages',
  'https://images.squarespace-cdn.com/content/v1/6358d6a59bf5dc61aed102fb/19b1806c-a006-4988-a473-0786adc6ae6b/1358392_LogoForDistrict216_White_112222.png?format=500w',
  'image', 'logo', '["logo", "branding", "white", "small"]'
);

-- ═══════════════════════════════════════════════════════════════
-- MARQUEE EVENT POSTERS
-- ═══════════════════════════════════════════════════════════════

INSERT INTO media_files (title, description, file_url, file_type, category, tags) VALUES
(
  'Mental Wellness & Psychedelics - Marquee Event Poster (2025)',
  'Psychedelic-style poster for Mental Wellness & Psychedelics marquee event, May 17 2025 at LoDo Studios',
  'https://images.squarespace-cdn.com/content/v1/6358d6a59bf5dc61aed102fb/76e3aba1-bb80-4b91-b1eb-a217ac93eddf/Mental+Wellness+%26+Psychedelics+Marquee+Event?format=1500w',
  'image', 'event', '["marquee_event", "poster", "mental_wellness", "2025"]'
),
(
  'Sexual Healing & Psychedelics - Marquee Event Poster (2025)',
  'Poster for Sexual Healing & Psychedelics marquee event, March 1 2025 in Santa Barbara',
  'https://images.squarespace-cdn.com/content/v1/6358d6a59bf5dc61aed102fb/b5fa3742-fcbe-4726-afbe-91cc7ddad380/Sexual+Healing+%26+Psychedelics+Marquee+Event?format=1500w',
  'image', 'event', '["marquee_event", "poster", "sexual_healing", "2025"]'
);

-- ═══════════════════════════════════════════════════════════════
-- EVENT PHOTOGRAPHY - THE DISTRICT HOUSE & MARQUEE EVENTS
-- ═══════════════════════════════════════════════════════════════

INSERT INTO media_files (title, description, file_url, file_type, category, tags) VALUES
(
  'Live Music Performance at D216',
  'Musicians performing live on stage at night with colorful lights and large screen displaying abstract visuals',
  'https://images.squarespace-cdn.com/content/v1/6358d6a59bf5dc61aed102fb/8e26647e-e0a3-4e3b-84f2-d02d050ffd54/D216_DSC00020+2.jpg?format=2500w',
  'image', 'event', '["live_music", "stage", "performance", "district_house"]'
),
(
  'Speaker Presentation at D216',
  'Indoor event with speaker and seated audience, colorful abstract paintings on wall and large screen',
  'https://images.squarespace-cdn.com/content/v1/6358d6a59bf5dc61aed102fb/4703bf2f-cb5b-4219-84e1-f881c44f8aea/PXL_20240125_023650193.MP.jpg?format=2500w',
  'image', 'event', '["speaker", "presentation", "audience", "district_house"]'
),
(
  'D216 Launch Party - Crowd',
  'Indoor concert with large crowd seated and raising hands, colorful lighting and wall projections',
  'https://images.squarespace-cdn.com/content/v1/6358d6a59bf5dc61aed102fb/dfbe8ed2-b7e8-4f29-9855-5d4c7d8bfff0/D216_Launch_DSC02539.jpg?format=2500w',
  'image', 'event', '["launch_party", "crowd", "audience", "district_house"]'
),
(
  'D216 Venue Exterior - Funky',
  'Outside of venue with colorful sign, projection with quote about gravity and stars, people socializing',
  'https://images.squarespace-cdn.com/content/v1/6358d6a59bf5dc61aed102fb/5812d7ce-fd76-46a6-9e65-581440074f09/IMG_2768.jpg?format=2500w',
  'image', 'event', '["venue", "exterior", "socializing", "night"]'
),
(
  'Jacob Tell Speaking at District House',
  'Man holding microphone on purple couch with brick fireplace, decorated mushrooms, District 216 sign, purple lighting',
  'https://images.squarespace-cdn.com/content/v1/6358d6a59bf5dc61aed102fb/1706212831251-0IVNDX8IHR73D4F6E8IV/IMG_2507+2.jpeg?format=2500w',
  'image', 'event', '["jacob_tell", "speaker", "fireplace", "district_house", "purple"]'
),
(
  'Women Panel Discussion at D216',
  'Panel discussion with three women and one man seated on stage, colorful illuminated trees backdrop',
  'https://images.squarespace-cdn.com/content/v1/6358d6a59bf5dc61aed102fb/c27c9cc5-f70e-4df0-befb-37e4ca81354a/D216_Launch_DSC02528.jpg?format=2500w',
  'image', 'event', '["panel", "women", "discussion", "launch_party"]'
),
(
  'Veterans PTSD Panel Discussion',
  'Three men on stage in panel discussion about Veterans, PTSD and Psychedelics with large screen behind',
  'https://images.squarespace-cdn.com/content/v1/6358d6a59bf5dc61aed102fb/fbab9b14-11fe-4f7e-97c7-3b14b8fe843f/Ugalde-Large.jpeg.jpeg?format=2500w',
  'image', 'event', '["veterans", "ptsd", "panel", "marquee_event"]'
),
(
  'Women Panel - Art & Psychedelics',
  'Panel discussion with four women on stage, colorful mural backdrop and large screen showing event info',
  'https://images.squarespace-cdn.com/content/v1/6358d6a59bf5dc61aed102fb/163cefb3-fabd-4e66-85c2-f73fd896d778/D216_DSC09955.jpg?format=2500w',
  'image', 'event', '["panel", "women", "art", "marquee_event", "mural"]'
),
(
  'Outdoor Event Speaker',
  'Man in patterned shirt speaking at outdoor event with seated audience, small stage, trees, balloons, neon sign',
  'https://images.squarespace-cdn.com/content/v1/6358d6a59bf5dc61aed102fb/cfa7fb9e-8f50-4256-b48d-80879200123b/D216_DSC09887.jpg?format=2500w',
  'image', 'event', '["outdoor", "speaker", "audience", "district_house"]'
),
(
  'D216 Launch Party - Main Stage',
  'Launch party event photo from the main stage area',
  'https://images.squarespace-cdn.com/content/v1/6358d6a59bf5dc61aed102fb/1677825390528-0QX7IKJVTI7RQ7K33LZ0/D216_Launch_DSC02575.jpg?format=2500w',
  'image', 'event', '["launch_party", "stage", "crowd"]'
);

-- ═══════════════════════════════════════════════════════════════
-- LEADERSHIP & TEAM PHOTOS
-- ═══════════════════════════════════════════════════════════════

INSERT INTO media_files (title, description, file_url, file_type, category, tags) VALUES
(
  'Jacob Tell - On Stage Presenting',
  'Man in dark suit speaking into microphone on stage with District 216 logo on screen behind him',
  'https://images.squarespace-cdn.com/content/v1/6358d6a59bf5dc61aed102fb/6a73be42-a2d4-473e-a9ec-03753a6581f2/Donner-9305.jpg?format=2500w',
  'image', 'marketing', '["jacob_tell", "leadership", "speaking", "stage", "formal"]'
);

-- ═══════════════════════════════════════════════════════════════
-- MARKETING & PROMOTIONAL
-- ═══════════════════════════════════════════════════════════════

INSERT INTO media_files (title, description, file_url, file_type, category, tags) VALUES
(
  'D216 Homepage Hero - Community Event',
  'Hero image from Squarespace homepage showing community gathering',
  'https://images.squarespace-cdn.com/content/v1/6358d6a59bf5dc61aed102fb/8e26647e-e0a3-4e3b-84f2-d02d050ffd54/D216_DSC00020+2.jpg?format=750w',
  'image', 'marketing', '["hero", "homepage", "community"]'
),
(
  'Psychedelic Playhouse Poster - Denver 2025',
  'Promotional poster for Psychedelic Playhouse event in Denver, CO',
  'https://images.squarespace-cdn.com/content/v1/6358d6a59bf5dc61aed102fb/76e3aba1-bb80-4b91-b1eb-a217ac93eddf/Mental+Wellness+%26+Psychedelics+Marquee+Event?format=750w',
  'image', 'marketing', '["poster", "playhouse", "denver", "2025"]'
);

-- ═══════════════════════════════════════════════════════════════
-- GALLERY PHOTOS (from mobile app assets - Squarespace CDN equivalents)
-- ═══════════════════════════════════════════════════════════════

INSERT INTO media_files (title, description, file_url, file_type, category, tags) VALUES
(
  'Gallery - Enthusiastic Crowd',
  'Indoor concert with crowd raising hands, colorful lighting and projections',
  'https://images.squarespace-cdn.com/content/v1/6358d6a59bf5dc61aed102fb/dfbe8ed2-b7e8-4f29-9855-5d4c7d8bfff0/D216_Launch_DSC02539.jpg?format=750w',
  'image', 'general', '["gallery", "crowd", "energy", "colorful"]'
),
(
  'Gallery - Outdoor Socializing',
  'Members socializing outside venue during evening event with colorful lighting',
  'https://images.squarespace-cdn.com/content/v1/6358d6a59bf5dc61aed102fb/5812d7ce-fd76-46a6-9e65-581440074f09/IMG_2768.jpg?format=750w',
  'image', 'general', '["gallery", "outdoor", "socializing", "venue"]'
),
(
  'Gallery - Panel on Stage',
  'Panel discussion with illuminated tree backdrop and musical equipment',
  'https://images.squarespace-cdn.com/content/v1/6358d6a59bf5dc61aed102fb/c27c9cc5-f70e-4df0-befb-37e4ca81354a/D216_Launch_DSC02528.jpg?format=750w',
  'image', 'general', '["gallery", "panel", "stage", "trees"]'
),
(
  'Gallery - Speaker Close-up',
  'Speaker presenting at District216 event in intimate setting',
  'https://images.squarespace-cdn.com/content/v1/6358d6a59bf5dc61aed102fb/1706212831251-0IVNDX8IHR73D4F6E8IV/IMG_2507+2.jpeg?format=750w',
  'image', 'general', '["gallery", "speaker", "close_up", "intimate"]'
),
(
  'Gallery - Presentation Audience',
  'Audience at indoor D216 event watching presentation with abstract art on walls',
  'https://images.squarespace-cdn.com/content/v1/6358d6a59bf5dc61aed102fb/4703bf2f-cb5b-4219-84e1-f881c44f8aea/PXL_20240125_023650193.MP.jpg?format=750w',
  'image', 'general', '["gallery", "audience", "presentation", "art"]'
),
(
  'Gallery - Veterans PTSD Panel',
  'Three speakers at Veterans, PTSD & Psychedelics marquee event',
  'https://images.squarespace-cdn.com/content/v1/6358d6a59bf5dc61aed102fb/fbab9b14-11fe-4f7e-97c7-3b14b8fe843f/Ugalde-Large.jpeg.jpeg?format=750w',
  'image', 'general', '["gallery", "veterans", "panel", "marquee"]'
),
(
  'Gallery - Women Panel Colorful',
  'Four women on stage for panel discussion with colorful mural backdrop',
  'https://images.squarespace-cdn.com/content/v1/6358d6a59bf5dc61aed102fb/163cefb3-fabd-4e66-85c2-f73fd896d778/D216_DSC09955.jpg?format=750w',
  'image', 'general', '["gallery", "women", "panel", "colorful"]'
),
(
  'Gallery - Outdoor Stage',
  'Man speaking at outdoor stage area with trees, balloons and neon decorations',
  'https://images.squarespace-cdn.com/content/v1/6358d6a59bf5dc61aed102fb/cfa7fb9e-8f50-4256-b48d-80879200123b/D216_DSC09887.jpg?format=750w',
  'image', 'general', '["gallery", "outdoor", "stage", "speaker"]'
),
(
  'Gallery - Launch Party Stage View',
  'Wide angle view of launch party from the main stage',
  'https://images.squarespace-cdn.com/content/v1/6358d6a59bf5dc61aed102fb/1677825390528-0QX7IKJVTI7RQ7K33LZ0/D216_Launch_DSC02575.jpg?format=750w',
  'image', 'general', '["gallery", "launch", "stage", "wide_angle"]'
);

-- ═══════════════════════════════════════════════════════════════
-- MEMBERSHIP TIER IMAGERY
-- ═══════════════════════════════════════════════════════════════

INSERT INTO media_files (title, description, file_url, file_type, category, tags) VALUES
(
  'Membership Tier - Online Members',
  'Cover image for online membership tier card',
  'https://images.squarespace-cdn.com/content/v1/6358d6a59bf5dc61aed102fb/dfbe8ed2-b7e8-4f29-9855-5d4c7d8bfff0/D216_Launch_DSC02539.jpg?format=500w',
  'image', 'marketing', '["membership", "tier", "online", "card"]'
),
(
  'Membership Tier - TDH Members',
  'Cover image for The District House membership tier card',
  'https://images.squarespace-cdn.com/content/v1/6358d6a59bf5dc61aed102fb/1706212831251-0IVNDX8IHR73D4F6E8IV/IMG_2507+2.jpeg?format=500w',
  'image', 'marketing', '["membership", "tier", "tdh", "card"]'
),
(
  'Membership Tier - Marquee Members',
  'Cover image for the Marquee membership tier card',
  'https://images.squarespace-cdn.com/content/v1/6358d6a59bf5dc61aed102fb/163cefb3-fabd-4e66-85c2-f73fd896d778/D216_DSC09955.jpg?format=500w',
  'image', 'marketing', '["membership", "tier", "marquee", "card"]'
),
(
  'Membership Tier - Business Members',
  'Cover image for the Business membership tier card',
  'https://images.squarespace-cdn.com/content/v1/6358d6a59bf5dc61aed102fb/6a73be42-a2d4-473e-a9ec-03753a6581f2/Donner-9305.jpg?format=500w',
  'image', 'marketing', '["membership", "tier", "business", "card"]'
);
