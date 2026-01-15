'use client';

import { motion } from 'framer-motion';
import Link from 'next/link';
import { MapPin, Users, Navigation, Clock, ArrowRight, Sparkles } from 'lucide-react';

export default function HomePage() {
  return (
    <div className="min-h-screen">
      {/* Hero Section */}
      <section className="relative overflow-hidden">
        {/* Background gradient */}
        <div className="absolute inset-0 bg-gradient-to-br from-indigo-600/20 via-transparent to-cyan-600/20 pointer-events-none" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-indigo-500/30 rounded-full blur-[100px] pointer-events-none" />
        
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-20 sm:py-32">
          <div className="text-center max-w-4xl mx-auto">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
            >
              <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-indigo-500/20 border border-indigo-500/30 text-indigo-400 text-sm font-medium mb-6">
                <Sparkles className="w-4 h-4" />
                No login required • Free to use
              </span>
            </motion.div>
            
            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="text-4xl sm:text-6xl lg:text-7xl font-bold mb-6"
            >
              Find the{' '}
              <span className="gradient-text">Perfect Spot</span>
              {' '}to Meet
            </motion.h1>
            
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.2 }}
              className="text-lg sm:text-xl text-gray-400 mb-10 max-w-2xl mx-auto"
            >
              Discover meeting locations that are fair for everyone in your group.
              Our algorithm finds places equidistant for all, considering both
              distance and travel time.
            </motion.p>
            
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.3 }}
              className="flex flex-col sm:flex-row gap-4 justify-center"
            >
              <Link href="/session/new" className="btn-primary text-lg px-8 py-4">
                Create a Session
                <ArrowRight className="w-5 h-5" />
              </Link>
              <Link href="/quick" className="btn-secondary text-lg px-8 py-4">
                Quick Mode
                <Sparkles className="w-5 h-5" />
              </Link>
            </motion.div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-20 sm:py-32 relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="text-3xl sm:text-4xl font-bold mb-4">
              How It Works
            </h2>
            <p className="text-gray-400 max-w-xl mx-auto">
              Three simple steps to find your ideal meeting spot
            </p>
          </motion.div>

          <div className="grid sm:grid-cols-3 gap-8">
            {[
              {
                icon: Users,
                title: 'Share the Link',
                description: 'Create a session and share the unique link with your group. No accounts needed.',
                color: 'from-indigo-500 to-indigo-600',
              },
              {
                icon: MapPin,
                title: 'Add Locations',
                description: 'Each person enters their location using GPS or by typing an address.',
                color: 'from-cyan-500 to-cyan-600',
              },
              {
                icon: Navigation,
                title: 'Pick a Place',
                description: 'Browse suggestions and see travel times for everyone. Vote and decide together!',
                color: 'from-purple-500 to-purple-600',
              },
            ].map((step, index) => (
              <motion.div
                key={step.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.1 }}
                className="glass-card p-8 text-center group hover:border-white/20 transition-all"
              >
                <div
                  className={`
                    w-16 h-16 rounded-2xl bg-gradient-to-br ${step.color}
                    flex items-center justify-center mx-auto mb-6
                    group-hover:scale-110 transition-transform
                  `}
                >
                  <step.icon className="w-8 h-8 text-white" />
                </div>
                <h3 className="text-xl font-semibold mb-3">{step.title}</h3>
                <p className="text-gray-400">{step.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-20 sm:py-32 bg-gradient-to-b from-transparent to-indigo-950/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="text-3xl sm:text-4xl font-bold mb-4">
              Features
            </h2>
            <p className="text-gray-400 max-w-xl mx-auto">
              Everything you need to coordinate group meetups
            </p>
          </motion.div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                icon: '🎯',
                title: 'Fair Algorithm',
                description: 'Finds places that minimize travel time for everyone',
              },
              {
                icon: '⚡',
                title: 'Real-time Updates',
                description: 'See changes instantly as people join or leave',
              },
              {
                icon: '🗺️',
                title: 'Interactive Maps',
                description: 'Visualize locations and routes on the map',
              },
              {
                icon: '⭐',
                title: 'Place Reviews',
                description: 'See ratings and reviews from Google',
              },
              {
                icon: '🍽️',
                title: 'Multiple Categories',
                description: 'Restaurants, cafes, bars, parks and more',
              },
              {
                icon: '📱',
                title: 'Mobile Friendly',
                description: 'Works great on any device',
              },
              {
                icon: '🔗',
                title: 'Easy Sharing',
                description: 'One link to invite your whole group',
              },
              {
                icon: '🆓',
                title: 'Always Free',
                description: 'No hidden costs or premium features',
              },
            ].map((feature, index) => (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, scale: 0.95 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.05 }}
                className="p-6 rounded-xl bg-white/5 border border-white/10 hover:border-white/20 transition-all"
              >
                <span className="text-3xl mb-3 block">{feature.icon}</span>
                <h3 className="font-semibold mb-2">{feature.title}</h3>
                <p className="text-sm text-gray-400">{feature.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 sm:py-32">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            className="glass-card p-12 relative overflow-hidden"
          >
            <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/10 to-cyan-500/10 pointer-events-none" />
            
            <h2 className="text-3xl sm:text-4xl font-bold mb-4 relative">
              Ready to Meet in the Middle?
            </h2>
            <p className="text-gray-400 mb-8 relative">
              Create your first session and invite your friends
            </p>
            <Link href="/session/new" className="btn-primary text-lg px-8 py-4 relative">
              Get Started
              <ArrowRight className="w-5 h-5" />
            </Link>
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-cyan-400 flex items-center justify-center">
                <MapPin className="w-4 h-4 text-white" />
              </div>
              <span className="font-semibold">MeetMiddle</span>
            </div>
            <p className="text-sm text-gray-500">
              © {new Date().getFullYear()} MeetMiddle. Find your perfect meeting spot.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
