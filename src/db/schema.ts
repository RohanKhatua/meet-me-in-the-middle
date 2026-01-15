import { pgTable, text, real, timestamp, pgEnum } from 'drizzle-orm/pg-core';

export const sessionStatusEnum = pgEnum('session_status', ['active', 'completed', 'expired']);

export const sessions = pgTable('sessions', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  status: sessionStatusEnum('status').default('active').notNull(),
  placeTypes: text('place_types'), // JSON array of selected place types
  selectedPlace: text('selected_place'), // JSON object of final selected place
  createdAt: timestamp('created_at').notNull().defaultNow(),
  expiresAt: timestamp('expires_at').notNull(),
});

export const participants = pgTable('participants', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  sessionId: text('session_id').notNull().references(() => sessions.id, { onDelete: 'cascade' }),
  latitude: real('latitude').notNull(),
  longitude: real('longitude').notNull(),
  address: text('address'),
  joinedAt: timestamp('joined_at').notNull().defaultNow(),
});

// Type exports for use in application
export type Session = typeof sessions.$inferSelect;
export type NewSession = typeof sessions.$inferInsert;
export type Participant = typeof participants.$inferSelect;
export type NewParticipant = typeof participants.$inferInsert;
