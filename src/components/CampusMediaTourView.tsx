import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Film, Youtube, Image as ImageIcon, ExternalLink, Sparkles, Box } from 'lucide-react';
import type { DashboardSnapshot } from '../types';
import { SpotlightCard } from './MotionPrimitives';
import { Models3DStudio } from './Models3DStudio';

interface Props {
  data: DashboardSnapshot;
}

const GALLERY = [
  {
    src: '/media/hostel-maple.jpg',
    title: 'Maple Boys Hostel',
    subtitle: 'North Campus · 3 Floors · 8 Rooms',
    hostelId: 1,
  },
  {
    src: '/media/hostel-cedar.jpg',
    title: 'Cedar Girls Hostel',
    subtitle: 'East Campus · 3 Floors · 7 Rooms',
    hostelId: 2,
  },
  {
    src: '/media/hostel-pine.jpg',
    title: 'Pine Boys Hostel',
    subtitle: 'South Campus · 2 Floors · 5 Rooms',
    hostelId: 3,
  },
  {
    src: '/media/room-interior.jpg',
    title: 'Executive Student Suite',
    subtitle: 'Single & Double Ergonomic Study Living',
    hostelId: null,
  },
  {
    src: '/media/mess-dining.jpg',
    title: 'Campus Dining Commons',
    subtitle: 'Breakfast · Lunch · Dinner · 3 Mess Plans',
    hostelId: null,
  },
];

const YOUTUBE_VIDEOS = [
  {
    id: 'NeWlJtpXhTg',
    title: 'Energy Efficient Hostel Block Architecture Walkthrough',
    channel: 'Buildofy',
    duration: '18:40',
  },
  {
    id: 'AppD9JFzjxg',
    title: 'University Campus Hostel Tour Reel',
    channel: 'Thapar Movie Club',
    duration: '1:33',
  },
  {
    id: 'kgN9jd3XOVg',
    title: 'Modern University Campus Buildings & Student Facilities',
    channel: 'Devansh Sharma Vlogs',
    duration: '15:49',
  },
];

export function CampusMediaTourView({ data }: Props) {
  const [selectedPhoto, setSelectedPhoto] = useState(0);
  const [activeYt, setActiveYt] = useState<string>(YOUTUBE_VIDEOS[0].id);
  const [playYtEmbed, setPlayYtEmbed] = useState(false);
  const [studioRoomId, setStudioRoomId] = useState<number | null>(data.rooms[0]?.room_id || 1);

  const photo = GALLERY[selectedPhoto];
  const matchedHostel = photo.hostelId ? data.hostels.find((h) => h.hostel_id === photo.hostelId) : null;
  const activeYtMeta = YOUTUBE_VIDEOS.find((v) => v.id === activeYt) || YOUTUBE_VIDEOS[0];

  return (
    <div className="space-y-6">
      {/* Interactive 3D Architectural Room & Dining Models */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 px-1">
          <Box className="h-4.5 w-4.5 text-[#B45309]" />
          <h3 className="font-display text-base font-bold text-[#18181B]">Interactive 3D Room &amp; Mess Models (WebGL)</h3>
        </div>
        <Models3DStudio
          rooms={data.rooms}
          complaints={data.complaints}
          messPlans={data.messPlans}
          activeMessCount={data.kpis.activeMessCount}
          selectedRoomId={studioRoomId}
          onSelectRoom={(r) => setStudioRoomId(r.room_id)}
        />
      </div>

      {/* Local Bespoke 60fps Showcase Film + YouTube Architectural Walkthrough */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="glass-panel rounded-2xl p-5 lg:col-span-6">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Film className="h-4.5 w-4.5 text-[#1B4D3E]" />
              <h3 className="font-display text-base font-bold text-[#18181B]">Campus &amp; SQL Operations Reel</h3>
            </div>
            <span className="rounded-full bg-[#E8F1EE] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#1B4D3E]">
              60fps HD · Local MP4
            </span>
          </div>

          <div className="aspect-video overflow-hidden rounded-2xl border border-[#E4E2DA] bg-black">
            <video
              controls
              playsInline
              poster="/media/hostel-maple.jpg"
              className="h-full w-full object-cover"
            >
              <source src="/media/campus-tour.mp4" type="video/mp4" />
            </video>
          </div>
          <p className="mt-3 text-xs text-[#52525B]">
            Custom architectural campus walkthrough film rendered at 60fps with synchronized soundtrack.
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-5 lg:col-span-6">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Youtube className="h-4.5 w-4.5 text-[#BE123C]" />
              <h3 className="font-display text-base font-bold text-[#18181B]">YouTube Hostel &amp; Campus Architecture</h3>
            </div>
            <a
              href={`https://www.youtube.com/watch?v=${activeYt}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#B45309] hover:underline"
            >
              Open YouTube <ExternalLink className="h-3 w-3" />
            </a>
          </div>

          <div className="relative aspect-video overflow-hidden rounded-2xl border border-[#E4E2DA] bg-[#18181B]">
            {playYtEmbed ? (
              <iframe
                key={activeYt}
                src={`https://www.youtube-nocookie.com/embed/${activeYt}?autoplay=1&rel=0`}
                title="Campus Hostel Architecture Tour"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="h-full w-full border-0"
              />
            ) : (
              <button
                onClick={() => setPlayYtEmbed(true)}
                className="group relative flex h-full w-full items-center justify-center overflow-hidden text-left"
              >
                <img
                  src={`https://i.ytimg.com/vi/${activeYt}/hqdefault.jpg`}
                  alt={activeYtMeta.title}
                  className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/15" />
                <div className="relative z-10 flex flex-col items-center gap-2">
                  <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#BE123C] text-white shadow-lg transition group-hover:scale-110">
                    <svg viewBox="0 0 24 24" className="ml-0.5 h-6 w-6 fill-current"><path d="M8 5v14l11-7z" /></svg>
                  </span>
                  <span className="rounded-full bg-white/95 px-3 py-1 font-mono text-[11px] font-bold text-[#18181B]">
                    Stream YouTube Tour ({activeYtMeta.duration})
                  </span>
                </div>
                <div className="absolute right-3 bottom-3 left-3 line-clamp-1 text-xs font-semibold text-white">
                  {activeYtMeta.title}
                </div>
              </button>
            )}
          </div>

          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
            {YOUTUBE_VIDEOS.map((v) => (
              <button
                key={v.id}
                onClick={() => {
                  setActiveYt(v.id);
                  setPlayYtEmbed(false);
                }}
                className={`rounded-xl border p-2 text-left text-[11px] transition ${
                  activeYt === v.id
                    ? 'border-[#B45309] bg-[#FEF3C7] text-[#18181B]'
                    : 'border-[#E4E2DA] bg-[#F8F7F3] text-[#52525B] hover:bg-[#EFECE4]'
                }`}
              >
                <div className="flex items-center justify-between font-mono text-[10px] text-[#71717A]">
                  <span>{v.channel}</span>
                  <span>{v.duration}</span>
                </div>
                <div className="mt-0.5 line-clamp-2 font-semibold">{v.title}</div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Architectural Photo Showcase */}
      <SpotlightCard accent="indigo" className="p-5">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ImageIcon className="h-4.5 w-4.5 text-[#1E3A8A]" />
            <h3 className="font-display text-base font-bold text-[#18181B]">Campus Architectural Gallery · Live SQL Overlay</h3>
          </div>
          <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#1B4D3E]">
            <Sparkles className="h-3.5 w-3.5" /> Architectural Photography
          </span>
        </div>

        <div className="relative overflow-hidden rounded-3xl border border-[#E4E2DA]">
          <motion.img
            key={photo.src}
            src={photo.src}
            alt={photo.title}
            initial={{ opacity: 0.5, scale: 1.04 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6 }}
            className="h-[260px] w-full object-cover sm:h-[400px]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
          <div className="absolute right-5 bottom-5 left-5 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h4 className="font-display text-2xl font-bold text-white">{photo.title}</h4>
              <p className="text-xs text-slate-200">{photo.subtitle}</p>
            </div>
            {matchedHostel && (
              <div className="flex gap-4 rounded-2xl border border-[#E4E2DA] bg-white/95 px-4 py-2.5 text-xs shadow-sm">
                <div>
                  <div className="text-[#71717A]">Occupancy</div>
                  <div className="font-mono font-bold text-[#1B4D3E]">{matchedHostel.occupancy_percentage}%</div>
                </div>
                <div>
                  <div className="text-[#71717A]">Beds Free</div>
                  <div className="font-mono font-bold text-[#B45309]">{matchedHostel.available_beds}</div>
                </div>
                <div>
                  <div className="text-[#71717A]">Warden</div>
                  <div className="font-semibold text-[#18181B]">{matchedHostel.warden_name}</div>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {GALLERY.map((g, idx) => (
            <button
              key={g.src}
              onClick={() => setSelectedPhoto(idx)}
              className={`group relative overflow-hidden rounded-2xl border transition ${
                selectedPhoto === idx ? 'border-[#1B4D3E] ring-2 ring-[#1B4D3E]/40' : 'border-[#E4E2DA] opacity-80 hover:opacity-100'
              }`}
            >
              <img src={g.src} alt={g.title} className="h-20 w-full object-cover transition group-hover:scale-105" />
              <div className="truncate bg-white px-2 py-1 text-left text-[10px] font-bold text-[#18181B]">
                {g.title}
              </div>
            </button>
          ))}
        </div>
      </SpotlightCard>
    </div>
  );
}
