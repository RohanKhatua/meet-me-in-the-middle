# Meet Me in the Middle

A real-time collaborative application for finding equitable meeting locations for groups. Uses a smart algorithm to find places that minimize travel time for everyone.

![Next.js](https://img.shields.io/badge/Next.js-16-black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue)
![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-green)

## Features

- 🎯 **Fair Algorithm** - Uses geometric median + min-max optimization for equitable travel times
- ⚡ **Real-time Updates** - Pusher-powered live collaboration as participants join
- 🗺️ **Google Maps Integration** - Place search, reviews, ratings, and route visualization
- 🔗 **Account-less Sessions** - Just share a URL to invite participants
- 📱 **Mobile Friendly** - Responsive design works on any device

## Getting Started

### Prerequisites

- Node.js 18+
- Supabase account (free tier)
- Google Maps API key (with Places, Routes, Geocoding, Maps JS APIs enabled)
- Pusher account (free tier)

### Setup

1. **Clone and install:**
   ```bash
   git clone <your-repo-url>
   cd meet-me-in-the-middle
   npm install
   ```

2. **Configure environment:**
   ```bash
   cp .env.example .env.local
   ```
   
   Fill in your credentials:
   - `DATABASE_URL` - Supabase connection string (Settings → Database → Connection String)
   - `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` - Google Cloud Console
   - `NEXT_PUBLIC_PUSHER_KEY`, `PUSHER_SECRET`, etc. - Pusher dashboard

3. **Push database schema:**
   ```bash
   npx drizzle-kit push
   ```

4. **Run development server:**
   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000)

## Tech Stack

- **Framework**: Next.js 16 (App Router)
- **Database**: Supabase (PostgreSQL) + Drizzle ORM
- **Real-time**: Pusher
- **Maps**: Google Maps APIs
- **Styling**: Tailwind CSS
- **Animations**: Framer Motion

## Deployment

### Vercel

1. Push to GitHub
2. Import project in Vercel
3. Add environment variables in Vercel dashboard
4. Deploy!

## License

MIT
